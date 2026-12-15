// MCP server (stdio) that lets Claude Code hand work to Google Antigravity.
// It runs the official Antigravity CLI in headless mode (`agy -p`), using the
// CLI's own sign-in and permission settings. No dependencies beyond Node.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

// Antigravity works in the folder that contains antigravity-bridge/.
const WORKSPACE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_PROMPT = 24_000; // Windows caps a whole command line at ~32k characters.
const running = new Map(); // request id -> child process

const TOOLS = [
  {
    name: 'ask_antigravity',
    description:
      'Give a task or question to the Google Antigravity agent and wait for its answer. ' +
      'It works in this project folder and may read and edit files there. It cannot see this chat, ' +
      'so include all needed context. Returns its reply and a conversation_id; pass that id back to continue ' +
      'the same conversation. Do not edit the same files while it is running.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'The task or question, with full context.' },
        conversation_id: { type: 'string', description: 'Continue an earlier conversation.' },
        model: { type: 'string', description: 'Model slug from list_antigravity_models. Omit for the default.' },
        timeout_minutes: { type: 'number', minimum: 1, maximum: 60, description: 'Default 15.' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'list_antigravity_models',
    description: 'List the models available to the signed-in Antigravity account.',
    inputSchema: { type: 'object', properties: {} },
  },
];

function findCli() {
  const custom = process.env.ANTIGRAVITY_CLI;
  if (custom) return custom;
  const installed = path.join(process.env.LOCALAPPDATA ?? '', 'agy', 'bin', 'agy.exe');
  return existsSync(installed) ? installed : 'agy';
}

function stop(child) {
  if (child.exitCode !== null || !child.pid) return;
  if (process.platform === 'win32') {
    // Also ends anything agy started, which child.kill() would leave behind.
    spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  } else child.kill();
}

function runCli(id, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    let cli = findCli();
    if (/\.m?js$/.test(cli)) { // lets the test use a stand-in script
      args = [cli, ...args];
      cli = process.execPath;
    }
    const child = spawn(cli, args, { cwd: WORKSPACE, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    running.set(id, child);
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; stop(child); }, timeoutMs);
    child.stdout.setEncoding('utf8').on('data', (d) => (stdout += d));
    child.stderr.setEncoding('utf8').on('data', (d) => (stderr += d));
    const finish = () => { clearTimeout(timer); running.delete(id); };
    child.on('error', (err) => {
      finish();
      reject(err.code === 'ENOENT'
        ? new Error('The Antigravity CLI (agy) is not installed. In PowerShell run: irm https://antigravity.google/cli/install.ps1 | iex  Then run `agy` once to sign in.')
        : err);
    });
    child.on('close', (code) => {
      finish();
      if (timedOut) reject(new Error(`Antigravity did not finish within ${timeoutMs / 60_000} minutes and was stopped. Files may be partly changed.`));
      else resolve({ code, stdout: stdout.trim(), stderr: stderr.trim() });
    });
  });
}

async function ask(id, { prompt, conversation_id, model, timeout_minutes = 15 }) {
  if (typeof prompt !== 'string' || !prompt.trim()) throw new Error('prompt is required.');
  if (prompt.length > MAX_PROMPT) throw new Error(`prompt is over ${MAX_PROMPT} characters. Put long material in a project file and refer to it.`);
  for (const value of [conversation_id, model]) {
    if (value !== undefined && !/^[\w][\w.:/-]*$/.test(value)) throw new Error(`Invalid value: ${value}`);
  }
  const minutes = Math.min(60, Math.max(1, Number(timeout_minutes) || 15));
  const args = ['-p', prompt, '--output-format', 'json'];
  if (conversation_id) args.push('--conversation', conversation_id);
  if (model) args.push('--model', model);

  const { code, stdout, stderr } = await runCli(id, args, minutes * 60_000);
  let result;
  try { result = JSON.parse(stdout.split(/\r?\n/).pop()); } catch { /* handled below */ }
  if (!result || typeof result !== 'object') {
    throw new Error(`Antigravity returned no readable result (exit ${code}).\n${stderr || stdout || 'No output. Run `agy` in a terminal to check sign-in.'}`);
  }
  if (code !== 0 || result.status !== 'SUCCESS') {
    throw new Error(`Antigravity status ${result.status} (exit ${code}): ${result.error ?? stderr}\nconversation_id: ${result.conversation_id ?? 'none'}\n${result.response ?? ''}`);
  }
  // stderr carries notices such as actions skipped for lack of permission.
  return [result.response?.trim() || '(empty reply)', `conversation_id: ${result.conversation_id}`, stderr && `Notices from Antigravity:\n${stderr}`]
    .filter(Boolean).join('\n\n');
}

async function listModels(id) {
  const { code, stdout, stderr } = await runCli(id, ['models'], 60_000);
  if (code !== 0) throw new Error(stderr || stdout || `agy models failed (exit ${code}).`);
  return stdout || stderr;
}

const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');

async function handle({ id, method, params = {} }) {
  if (method === 'notifications/cancelled') {
    const child = running.get(params.requestId);
    if (child) stop(child);
    return;
  }
  if (id === undefined) return; // other notifications need no reply
  switch (method) {
    case 'initialize':
      return send({ id, result: {
        protocolVersion: params.protocolVersion ?? '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'antigravity', version: '1.0.0' },
      } });
    case 'ping':
      return send({ id, result: {} });
    case 'tools/list':
      return send({ id, result: { tools: TOOLS } });
    case 'tools/call': {
      const tool = { ask_antigravity: ask, list_antigravity_models: listModels }[params.name];
      if (!tool) return send({ id, error: { code: -32602, message: `Unknown tool: ${params.name}` } });
      try {
        const text = await tool(id, params.arguments ?? {});
        return send({ id, result: { content: [{ type: 'text', text }] } });
      } catch (err) {
        return send({ id, result: { content: [{ type: 'text', text: err.message }], isError: true } });
      }
    }
    default:
      return send({ id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

readline.createInterface({ input: process.stdin })
  .on('line', (line) => {
    if (!line.trim()) return;
    let message;
    try { message = JSON.parse(line); } catch {
      return send({ id: null, error: { code: -32700, message: 'Parse error' } });
    }
    handle(message);
  })
  .on('close', () => running.forEach(stop));
