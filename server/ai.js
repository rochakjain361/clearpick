// The only file that talks to a model. The key stays in this process.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JOBS, parseReply } from '../shared/engine.js';

export const settings = JSON.parse(readFileSync(new URL('../settings.json', import.meta.url)));

/** 'api' needs ANTHROPIC_API_KEY. 'cli' uses a signed-in Claude Code CLI and must be asked for. */
export const provider = process.env.CLEARPICK_PROVIDER === 'cli' ? 'cli' : process.env.ANTHROPIC_API_KEY ? 'api' : null;

let client, Anthropic;
async function viaApi(job, content, model) {
  if (!client) { ({ default: Anthropic } = await import('@anthropic-ai/sdk')); client = new Anthropic({ timeout: settings.timeoutMs, maxRetries: 4 }); } // the SDK backs off on 429 and 5xx
  const r = await client.messages.create({
    model, max_tokens: settings.maxTokens, system: JOBS[job].system,
    messages: [{ role: 'user', content }],
    output_config: { effort: settings.effort, format: { type: 'json_schema', schema: JOBS[job].schema } },
  });
  if (r.stop_reason !== 'end_turn') throw new Error(`The model stopped early (${r.stop_reason})`);
  return r.content.filter(b => b.type === 'text').map(b => b.text).join('');
}

let cwd;
function viaCli(job, content, model) {
  cwd ??= mkdtempSync(join(tmpdir(), 'shop-')); // empty folder, so no project files are visible
  const args = ['-p', '--model', model, '--effort', settings.effort, '--system-prompt', JOBS[job].system, '--tools', '', '--safe-mode',
    '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence', '--output-format', 'json'];
  return new Promise((ok, fail) => {
    const p = spawn('claude', args, { cwd, stdio: ['pipe', 'pipe', 'ignore'], timeout: settings.timeoutMs });
    let out = '';
    p.stdout.on('data', d => { out += d; });
    p.on('error', fail);
    p.on('close', () => {
      try { const r = JSON.parse(out); if (r.is_error) throw new Error(r.result); ok(r.result); } catch (e) { fail(new Error(`AI call failed: ${String(e.message).slice(0, 160)}`)); }
    });
    p.stdin.end(content);
  });
}

/** One job, one new conversation. An invalid reply is retried once, then reported. */
export async function ask(job, input, model = settings.model) {
  if (!provider) throw new Error('No AI model is connected. Set ANTHROPIC_API_KEY, or use the saved run.');
  const content = JOBS[job].input(input);
  let last;
  for (let i = 0; i < 2; i++) {
    try { return parseReply(job, await (provider === 'cli' ? viaCli : viaApi)(job, content, model)); } catch (e) { last = e; }
  }
  throw new Error(last?.message || 'The AI call failed');
}
