import { spawn } from 'node:child_process';

const args = process.argv.slice(2);

console.log(`\n🚀 Iniciando Aider com LM Studio local...\n`);

const child = spawn('aider', args, {
  stdio: 'inherit',
  shell: true,
  env: process.env,
});

child.on('exit', (code) => {
  process.exit(code || 0);
});

