import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serverPath = path.resolve(__dirname, 'scripts', 'adms-server', 'server.js');
const out = fs.openSync(path.resolve(__dirname, 'server_startup.log'), 'a');
const err = fs.openSync(path.resolve(__dirname, 'server_startup_err.log'), 'a');

console.log('Starting server at:', serverPath);

const child = spawn('node', [serverPath], {
  detached: true,
  stdio: ['ignore', out, err],
  env: process.env // pass all env vars, Vite will be running, but this shouldn't conflict
});

child.unref();
console.log('Backend spawned in background. Check server_startup.log and server_startup_err.log');
