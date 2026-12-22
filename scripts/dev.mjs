import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const services = [
  { name: 'API', color: '\x1b[35m', cwd: resolve(root, 'backend'), args: ['run', 'start:dev'] },
  { name: 'WEB', color: '\x1b[36m', cwd: resolve(root, 'frontend'), args: ['start'] },
];

const reset = '\x1b[0m';
const children = [];

function prefixLines(stream, label, color) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.length > 0) {
        process.stdout.write(`${color}[${label}]${reset} ${line}\n`);
      }
    }
  });
}

for (const svc of services) {
  const child = spawn(npmCmd, svc.args, {
    cwd: svc.cwd,
    shell: isWin,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  prefixLines(child.stdout, svc.name, svc.color);
  prefixLines(child.stderr, svc.name, svc.color);
  child.on('exit', (code) => {
    process.stdout.write(`${svc.color}[${svc.name}]${reset} detenido (código ${code ?? 0})\n`);
  });
  children.push(child);
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
