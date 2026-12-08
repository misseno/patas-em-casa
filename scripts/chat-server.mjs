import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execAsync = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3333;
const HTML_PATH = path.join(__dirname, 'chat-ui.html');
const LM_STUDIO_URL = process.env.LM_STUDIO_URL || 'http://127.0.0.1:1234';
const PROJECT_ROOT = path.resolve(__dirname, '..');

// Ferramentas disponíveis para o Agente
const AGENT_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'list_directory',
      description: 'Lista arquivos e pastas de um diretório no disco rígido.',
      parameters: {
        type: 'object',
        properties: {
          directory_path: {
            type: 'string',
            description: 'Caminho da pasta (ex: "." ou caminho absoluto)',
          },
        },
        required: ['directory_path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Lê o conteúdo de um arquivo do projeto.',
      parameters: {
        type: 'object',
        properties: {
          file_path: {
            type: 'string',
            description: 'Caminho do arquivo (ex: "src/App.tsx" ou "package.json")',
          },
          start_line: { type: 'number' },
          end_line: { type: 'number' },
        },
        required: ['file_path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: 'Cria ou sobrescreve um arquivo no disco.',
      parameters: {
        type: 'object',
        properties: {
          file_path: { type: 'string', description: 'Caminho do arquivo' },
          content: { type: 'string', description: 'Conteúdo completo do arquivo' },
        },
        required: ['file_path', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_files',
      description: 'Pesquisa texto ou funções dentro dos arquivos do projeto.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Termo a buscar' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_command',
      description: 'Executa um comando no terminal do projeto (PowerShell).',
      parameters: {
        type: 'object',
        properties: {
          command: { type: 'string', description: 'Comando a rodar (ex: "npm test", "git status")' },
        },
        required: ['command'],
      },
    },
  },
];

async function executeTool(name, args) {
  try {
    if (name === 'list_directory') {
      const targetDir = path.resolve(PROJECT_ROOT, args.directory_path || '.');
      if (!fs.existsSync(targetDir)) return `Erro: Diretório '${targetDir}' não existe.`;
      const entries = fs.readdirSync(targetDir, { withFileTypes: true });
      const list = entries
        .filter((e) => !['node_modules', '.git', 'dist', '.netlify'].includes(e.name))
        .map((e) => `${e.isDirectory() ? '[DIR]' : '[FILE]'} ${e.name}`);
      return `Conteúdo de ${targetDir}:\n${list.join('\n')}`;
    }

    if (name === 'read_file') {
      const targetFile = path.resolve(PROJECT_ROOT, args.file_path);
      if (!fs.existsSync(targetFile)) return `Erro: Arquivo '${targetFile}' não existe.`;
      const raw = fs.readFileSync(targetFile, 'utf-8');
      const lines = raw.split('\n');
      let start = Math.max(1, args.start_line || 1);
      let end = Math.min(lines.length, args.end_line || lines.length);
      if (!args.end_line && lines.length > 250) end = 250;
      const selected = lines.slice(start - 1, end).map((l, i) => `${start + i}: ${l}`).join('\n');
      return `Arquivo '${args.file_path}' (linhas ${start}-${end} de ${lines.length}):\n${selected}`;
    }

    if (name === 'write_file') {
      const targetFile = path.resolve(PROJECT_ROOT, args.file_path);
      const dir = path.dirname(targetFile);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(targetFile, args.content, 'utf-8');
      return `✓ Arquivo '${args.file_path}' gravado com sucesso.`;
    }

    if (name === 'search_files') {
      const query = args.query.toLowerCase();
      const results = [];
      function walk(dir) {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const e of entries) {
          if (['node_modules', '.git', 'dist', '.netlify'].includes(e.name)) continue;
          const full = path.join(dir, e.name);
          if (e.isDirectory()) walk(full);
          else if (e.isFile()) {
            try {
              const content = fs.readFileSync(full, 'utf-8');
              if (content.toLowerCase().includes(query)) results.push(path.relative(PROJECT_ROOT, full));
            } catch {}
          }
        }
      }
      walk(PROJECT_ROOT);
      return results.length > 0 ? `Arquivos contendo '${args.query}':\n${results.slice(0, 15).join('\n')}` : `Nenhum arquivo encontrado com '${args.query}'.`;
    }

    if (name === 'run_command') {
      const { stdout, stderr } = await execAsync(args.command, {
        cwd: PROJECT_ROOT,
        timeout: 25000,
        windowsHide: true,
      });
      return (stdout || '') + (stderr ? `\n[STDERR]:\n${stderr}` : '');
    }

    return `Ferramenta desconhecida: ${name}`;
  } catch (err) {
    return `Erro ao executar ${name}: ${err.message}`;
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Endpoint do Agente Inteligente com ferramentas locais
  if (req.url === '/api/agent-chat' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const { model, messages } = JSON.parse(body);

        // System prompt de Agente Local
        const systemPrompt = {
          role: 'system',
          content: `Você é o Agente e Programador Sênior do projeto "Patas em Casa" localizado no diretório "${PROJECT_ROOT}".
Você TEM ACESSO DIRETO ao computador e aos arquivos do projeto através das seguintes ferramentas integradas:
- list_directory: lista pastas e arquivos reais no disco.
- read_file: lê o conteúdo exato de qualquer arquivo de código.
- write_file: cria ou atualiza código no projeto.
- search_files: busca termos no código.
- run_command: roda testes e comandos de terminal.

NUNCA diga que não tem acesso aos arquivos locais. Quando o usuário pedir para analisar o projeto ou um arquivo, USE AS FERRAMENTAS para ler e inspecionar os arquivos reais antes de responder! Seja direto, amigável e forneça respostas completas em português.`,
        };

        const conversation = [systemPrompt, ...messages.filter((m) => m.role !== 'system')];

        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });

        const sendSse = (event, data) => {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        let iterations = 0;
        const maxIterations = 8;

        while (iterations < maxIterations) {
          iterations++;

          const lmRes = await fetch(`${LM_STUDIO_URL}/v1/chat/completions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: model || 'gemma-4-e4b-it',
              messages: conversation,
              tools: AGENT_TOOLS,
              tool_choice: 'auto',
              temperature: 0.2,
            }),
          });

          if (!lmRes.ok) {
            const errText = await lmRes.text();
            sendSse('error', { message: `Erro no LM Studio: ${errText}` });
            break;
          }

          const data = await lmRes.json();
          const choice = data.choices?.[0];
          if (!choice) break;

          const assistantMsg = choice.message;
          conversation.push(assistantMsg);

          if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
            for (const toolCall of assistantMsg.tool_calls) {
              const fnName = toolCall.function.name;
              let fnArgs = {};
              try { fnArgs = JSON.parse(toolCall.function.arguments); } catch { fnArgs = {}; }

              sendSse('tool_call', { name: fnName, args: fnArgs });
              const result = await executeTool(fnName, fnArgs);
              sendSse('tool_result', { name: fnName, result: result.slice(0, 300) });

              conversation.push({
                role: 'tool',
                tool_call_id: toolCall.id,
                content: result,
              });
            }
            continue;
          }

          if (assistantMsg.content) {
            sendSse('message', { content: assistantMsg.content });
          }
          break;
        }

        sendSse('done', {});
        res.end();
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // Proxy direto para o LM Studio (ex: /v1/models)
  if (req.url.startsWith('/v1/')) {
    const targetUrl = new URL(req.url, LM_STUDIO_URL);
    const proxyReq = http.request(
      targetUrl,
      {
        method: req.method,
        headers: {
          ...req.headers,
          host: targetUrl.host,
        },
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 200, {
          ...proxyRes.headers,
          'Access-Control-Allow-Origin': '*',
        });
        proxyRes.pipe(res);
      }
    );

    proxyReq.on('error', (err) => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: `Erro ao conectar com LM Studio (127.0.0.1:1234): ${err.message}` } }));
    });

    req.pipe(proxyReq);
    return;
  }

  if (req.url === '/' || req.url === '/index.html') {
    fs.readFile(HTML_PATH, (err, data) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Erro ao carregar o chat UI: ' + err.message);
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    });
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 Not Found');
  }
});

server.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log(`\n⚡ LM Studio Agent Chat Web UI iniciado em: ${url}`);
  console.log(`👉 Abrindo no seu navegador padrão...\n`);
  exec(`start ${url}`);
});


