#!/usr/bin/env node
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { XhsError, failure, loadNote, outcome } from './contract.mjs';
import { dataPath } from './local-state.mjs';

const HELP = [
  'xiaohongshu-publish-skill',
  '',
  '  node scripts/xhs.mjs login [--wait-seconds 300] [--data-dir PATH]',
  '  node scripts/xhs.mjs prepare --input NOTE.json [--dry-run | --review] [--data-dir PATH]',
  '',
  'prepare attempts a private draft by default. --review only fills the editor.',
  'Each execution prints one JSON result to stdout. See references/cli.md for the contract.',
].join('\n');

function usage(message) {
  return new XhsError('INVALID_ARGUMENTS', message);
}

function parse(argv) {
  const command = argv[0];
  if (argv.length === 0 || (argv.length === 1 && ['-h', '--help'].includes(command))) return null;
  if (command !== 'login' && command !== 'prepare') throw usage('Use login or prepare. Run --help for syntax.');
  const options = {
    help: { type: 'boolean', short: 'h' },
    'data-dir': { type: 'string' },
    ...(command === 'login'
      ? { 'wait-seconds': { type: 'string', default: '300' } }
      : { input: { type: 'string' }, 'dry-run': { type: 'boolean' }, review: { type: 'boolean' } }),
  };
  let values;
  try {
    ({ values } = parseArgs({ args: argv.slice(1), options, strict: true, allowPositionals: false }));
  } catch {
    throw usage('An option is missing a value or is not supported by this command.');
  }
  if (values.help) return null;
  if (values['data-dir'] !== undefined && !values['data-dir'].trim()) throw usage('Provide a data directory path.');
  if (command === 'prepare') {
    if (!values.input?.trim() || (values.review && values['dry-run'])) {
      throw usage('Provide --input and select at most one of --dry-run and --review.');
    }
    return {
      command, input: values.input, dataDir: dataPath(values['data-dir']),
      dryRun: values['dry-run'] === true, review: values.review === true,
    };
  }
  const seconds = Number(values['wait-seconds']);
  if (!/^\d+$/u.test(values['wait-seconds']) || !Number.isInteger(seconds) || seconds < 1 || seconds > 900) {
    throw usage('--wait-seconds must be an integer from 1 to 900.');
  }
  return { command, waitMs: seconds * 1000, dataDir: dataPath(values['data-dir']) };
}

function startWorker(task) {
  return new Promise((resolve, reject) => {
    const child = fork(fileURLToPath(new URL('./browser-worker.mjs', import.meta.url)), [], {
      detached: true, windowsHide: true, execArgv: [], stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
    const limit = task.command === 'login' ? task.waitMs + 90_000 : 30 * 60_000;
    const timer = setTimeout(() => stop('WORKER_TIMEOUT', 'Timed out waiting for the browser. Check the editor and drafts before retrying.'), limit);
    const onInterrupt = () => stop('CANCELED', 'Canceled. Check the editor and drafts if any upload had begun.');
    let finished = false;
    function finish(error, result) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      process.off('SIGINT', onInterrupt);
      process.off('SIGTERM', onInterrupt);
      child.unref();
      if (error) {
        if (child.connected) child.disconnect();
        reject(error);
      } else {
        resolve(result);
      }
    }
    function stop(code, message) {
      child.kill('SIGTERM');
      finish(new XhsError(code, message));
    }
    process.once('SIGINT', onInterrupt);
    process.once('SIGTERM', onInterrupt);
    child.on('message', (message) => {
      if (message.qr) process.stderr.write('Scan the QR code with Xiaohongshu in the dedicated browser window.\n');
      if (message.result) finish(null, message.result);
    });
    const exited = () => finish(new XhsError('WORKER_EXITED', 'The browser process ended before returning a result.'));
    child.once('exit', exited);
    child.once('error', exited);
    child.once('disconnect', exited);
    child.send(task, (error) => { if (error) exited(); });
  });
}

async function main() {
  const task = parse(process.argv.slice(2));
  if (!task) {
    process.stdout.write(HELP + '\n');
    return null;
  }
  if (!task.dryRun) return startWorker(task);
  const { fingerprint, summary } = await loadNote(task.input);
  return outcome('dry_run', { fingerprint, summary });
}

try {
  const result = await main();
  if (result) {
    process.stdout.write(JSON.stringify(result) + '\n');
    process.exitCode = result.ok ? 0 : result.error.code === 'INVALID_INPUT' ? 2 : 1;
  }
} catch (error) {
  process.stdout.write(JSON.stringify(failure(error)) + '\n');
  process.exitCode = ['INVALID_ARGUMENTS', 'INVALID_INPUT'].includes(error.code) ? 2 : 1;
}
