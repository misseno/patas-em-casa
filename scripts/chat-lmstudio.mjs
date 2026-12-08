#!/usr/bin/env node
import readline from 'node:readline';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);
const LM_STUDIO_URL = process.env.LM_STUDIO_URL || 'http://127.0.0.1:1234';

// Cores ANSI para o Terminal
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  red: '\x1b[31m',
  gray: '\x1b[90m',
};

// Definição das Ferramentas (Tools) do Agente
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
            description: 'Caminho da pasta (ex: "D:\\Projetos\\patas-em-casa" ou "." para pasta atual)',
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
      description: 'Lê o conteúdo completo ou parcial de um arquivo.',
      parameters: {
        type: 'object',
        properties: {
          file_path: {
            type: 'string',
            description: 'Caminho do arquivo a ser lido (ex: "src/App.tsx")',
          },
          start_line: {
            type: 'number',
            description: 'Linha inicial opcional',
          },
          end_line: {
            type: 'number',
            description: 'Linha final opcional',
          },
        },
        required: ['file_path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: 'Cria ou substitui completamente um arquivo com novo código.',
      parameters: {
        type: 'object',
        properties: {
          file_path: {
            type: 'string',
            description: 'Caminho do arquivo a criar ou sobrescrever',
          },
          content: {
            type: 'string',
            description: 'Código ou conteúdo completo do arquivo',
          },
        },
        required: ['file_path', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'patch_file',
      description: 'Substitui um trecho específico de texto dentro de um arquivo existente.',
      parameters: {
        type: 'object',
        properties: {
          file_path: {
            type: 'string',
            description: 'Caminho do arquivo a ser modificado',
          },
          search_text: {
            type: 'string',
            description: 'O trecho exato de código antigo a ser substituído',
          },
          replace_text: {
            type: 'string',
            description: 'O novo código que substituirá o trecho antigo',
          },
        },
        required: ['file_path', 'search_text', 'replace_text'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_files',
      description: 'Pesquisa por uma palavra-chave, função ou texto nos arquivos do projeto.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Termo a pesquisar',
          },
          directory_path: {
            type: 'string',
            description: 'Pasta onde buscar (padrão: raiz do projeto)',
          },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_status_diff',
      description: 'Exibe o status do Git e as diferenças (diffs) de arquivos modificados.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_commit',
      description: 'Faz git add e git commit com uma mensagem descritiva das alterações.',
      parameters: {
        type: 'object',
        properties: {
          message: {
            type: 'string',
            description: 'Mensagem do commit (ex: "feat: adiciona componente de mapa")',
          },
        },
        required: ['message'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_command',
      description: 'Executa um comando no terminal (PowerShell) e retorna a saída.',
      parameters: {
        type: 'object',
        properties: {
          command: {
            type: 'string',
            description: 'Comando a executar (ex: "npm test", "npm run build")',
          },
        },
        required: ['command'],
      },
    },
  },
];

// Implementação das Ferramentas
async function executeTool(name, args) {
  try {
    if (name === 'list_directory') {
      const targetDir = path.resolve(process.cwd(), args.directory_path || '.');
      if (!fs.existsSync(targetDir)) return `Erro: Diretório '${targetDir}' não existe.`;
      const entries = fs.readdirSync(targetDir, { withFileTypes: true });
      const list = entries
        .filter((e) => !['node_modules', '.git', 'dist', '.netlify'].includes(e.name))
        .map((e) => `${e.isDirectory() ? '[DIR]' : '[FILE]'} ${e.name}`);
      return `Conteúdo de ${targetDir}:\n${list.join('\n')}`;
    }

    if (name === 'read_file') {
      const targetFile = path.resolve(process.cwd(), args.file_path);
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
      const targetFile = path.resolve(process.cwd(), args.file_path);
      const dir = path.dirname(targetFile);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(targetFile, args.content, 'utf-8');
      return `✓ Arquivo '${args.file_path}' gravado com sucesso (${args.content.length} caracteres).`;
    }

    if (name === 'patch_file') {
      const targetFile = path.resolve(process.cwd(), args.file_path);
      if (!fs.existsSync(targetFile)) return `Erro: Arquivo '${targetFile}' não existe.`;
      let raw = fs.readFileSync(targetFile, 'utf-8');
      if (!raw.includes(args.search_text)) {
        return `Erro: Trecho de busca não encontrado exatamente dentro de '${args.file_path}'.`;
      }
      raw = raw.replace(args.search_text, args.replace_text);
      fs.writeFileSync(targetFile, raw, 'utf-8');
      return `✓ Arquivo '${args.file_path}' atualizado com sucesso via patch.`;
    }

    if (name === 'search_files') {
      const targetDir = path.resolve(process.cwd(), args.directory_path || '.');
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
              if (content.toLowerCase().includes(query)) results.push(path.relative(process.cwd(), full));
            } catch {}
          }
        }
      }
      walk(targetDir);
      return results.length > 0
        ? `Arquivos contendo '${args.query}':\n${results.slice(0, 15).join('\n')}`
        : `Nenhum arquivo contendo '${args.query}' encontrado.`;
    }

    if (name === 'git_status_diff') {
      const { stdout: status } = await execAsync('git status -s', { cwd: process.cwd() });
      const { stdout: diff } = await execAsync('git diff', { cwd: process.cwd() });
      return `Git Status:\n${status || '(Nenhuma modificação pendente)'}\n\nGit Diff:\n${diff ? diff.slice(0, 2000) : '(Sem diffs)'}`;
    }

    if (name === 'git_commit') {
      await execAsync('git add .', { cwd: process.cwd() });
      const { stdout } = await execAsync(`git commit -m "${args.message.replace(/"/g, '\\"')}"`, { cwd: process.cwd() });
      return `✓ Git Commit realizado com sucesso:\n${stdout}`;
    }

    if (name === 'run_command') {
      const { stdout, stderr } = await execAsync(args.command, {
        cwd: process.cwd(),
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

async function getAvailableModels() {
  try {
    const res = await fetch(`${LM_STUDIO_URL}/v1/models`);
    if (!res.ok) throw new Error();
    const data = await res.json();
    const allModels = data.data || [];
    // Filtra modelos de embedding para garantir que usamos modelos de Chat / LLM
    const chatModels = allModels.filter(
      (m) => !m.id.toLowerCase().includes('embed') && !m.id.toLowerCase().includes('embedding')
    );
    return chatModels.length > 0 ? chatModels : allModels;
  } catch {
    return null;
  }
}

// Loop Autônomo com Execução de Ferramentas
async function runAgentTurn(model, messages) {
  let iterations = 0;
  const maxIterations = 8;

  while (iterations < maxIterations) {
    iterations++;

    const response = await fetch(`${LM_STUDIO_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model,
        messages: messages,
        tools: AGENT_TOOLS,
        tool_choice: 'auto',
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Erro na API (${response.status}): ${err}`);
    }

    const data = await response.json();
    const choice = data.choices?.[0];
    if (!choice) throw new Error('Nenhuma resposta do LM Studio.');

    const assistantMsg = choice.message;
    messages.push(assistantMsg);

    if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
      for (const toolCall of assistantMsg.tool_calls) {
        const fnName = toolCall.function.name;
        let fnArgs = {};
        try {
          fnArgs = JSON.parse(toolCall.function.arguments);
        } catch {
          fnArgs = {};
        }

        console.log(`\n${colors.yellow}⚙️  [Agente]: ${colors.bright}${fnName}${colors.reset}${colors.yellow}(${JSON.stringify(fnArgs)})${colors.reset}`);
        const result = await executeTool(fnName, fnArgs);
        console.log(`${colors.gray}↳ Resultado: ${result.slice(0, 100).replace(/\n/g, ' ')}...${colors.reset}`);

        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: result,
        });
      }
      continue;
    }

    if (assistantMsg.content) {
      return assistantMsg.content;
    }
    break;
  }
  return 'Operação concluída.';
}

async function main() {
  console.log(`\n${colors.bright}${colors.cyan}═══════════════════════════════════════════════════════════════${colors.reset}`);
  console.log(`${colors.bright}${colors.green}  🤖 LM Studio AI Pair Programmer & Code Agent${colors.reset}`);
  console.log(`${colors.dim}  Conectado a: ${LM_STUDIO_URL} | 100% Gratuito, Local & Ilimitado${colors.reset}`);
  console.log(`${colors.bright}${colors.cyan}═══════════════════════════════════════════════════════════════${colors.reset}\n`);

  const models = await getAvailableModels();
  if (!models || models.length === 0) {
    console.error(`${colors.red}❌ Não foi possível conectar ao LM Studio em ${LM_STUDIO_URL}.${colors.reset}`);
    console.error(`${colors.yellow}👉 Abra o LM Studio e ative o 'Local Server' (porta 1234).${colors.reset}\n`);
    process.exit(1);
  }

  const activeModel = process.env.LM_MODEL || models[0].id;
  console.log(`${colors.green}✓ Conectado ao LM Studio!${colors.reset}`);
  console.log(`${colors.cyan}Modelo ativo:${colors.reset} ${colors.bright}${activeModel}${colors.reset}`);
  console.log(`${colors.gray}Recursos ativos: Leitura/Edição de código, Diff/Commit Git, Terminal, Análise de Projeto.${colors.reset}\n`);

  const systemPrompt = {
    role: 'system',
    content: `Você é um Agente Programador Sênior e Especialista de Software.
Você TEM ACESSO DIRETO ao computador e ao projeto em "${process.cwd()}" através de ferramentas:
- list_directory: lista pastas e arquivos reais.
- read_file: lê o conteúdo real de arquivos.
- write_file & patch_file: cria ou atualiza código no projeto.
- search_files: busca termos no código.
- git_status_diff & git_commit: inspeciona diffs e faz commits.
- run_command: roda comandos de terminal.

Sempre que o usuário solicitar leitura, refatoração, análise ou alteração de código, use as ferramentas para inspecionar os arquivos antes de responder. Seja direto, prático e produza código limpo.`,
  };

  const cliArgs = process.argv.slice(2).join(' ').trim();
  if (cliArgs) {
    console.log(`${colors.bright}${colors.magenta}Você:${colors.reset} ${cliArgs}\n`);
    try {
      const reply = await runAgentTurn(activeModel, [systemPrompt, { role: 'user', content: cliArgs }]);
      console.log(`\n${colors.bright}${colors.green}Agente LM:${colors.reset}\n${reply}\n`);
    } catch (err) {
      console.error(`\n${colors.red}Erro: ${err.message}${colors.reset}\n`);
    }
    return;
  }

  const conversation = [systemPrompt];

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: `${colors.bright}${colors.magenta}Você > ${colors.reset}`,
  });

  rl.prompt();

  rl.on('line', async (line) => {
    const input = line.trim();
    if (!input) {
      rl.prompt();
      return;
    }

    if (input.toLowerCase() === '/sair' || input.toLowerCase() === '/exit') {
      console.log(`\n${colors.cyan}Até mais! Encerrando Agente Local.${colors.reset}\n`);
      rl.close();
      return;
    }

    if (input.toLowerCase() === '/clear' || input.toLowerCase() === '/reset') {
      conversation.length = 1;
      console.log(`${colors.green}✓ Memória da conversa reiniciada!${colors.reset}\n`);
      rl.prompt();
      return;
    }

    conversation.push({ role: 'user', content: input });

    try {
      const reply = await runAgentTurn(activeModel, conversation);
      console.log(`\n${colors.bright}${colors.green}Agente LM:${colors.reset}\n${reply}\n`);
    } catch (err) {
      console.error(`\n${colors.red}❌ Erro: ${err.message}${colors.reset}\n`);
    }

    rl.prompt();
  });

  rl.on('close', () => {
    process.exit(0);
  });
}

main();
