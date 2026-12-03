import { runBrowserTask } from './browser-task.mjs';
import { failure } from './contract.mjs';

if (!process.send) process.exit(1);
process.umask(0o077);
const stop = new AbortController();
let answered = false;

process.once('SIGINT', () => stop.abort());
process.once('SIGTERM', () => stop.abort());
process.once('disconnect', () => { if (!answered) stop.abort(); });

function send(message) {
  return new Promise((resolve) => {
    if (process.connected) process.send(message, () => resolve());
    else resolve();
  });
}

async function answer(result) {
  answered = true;
  await send({ result });
  if (process.connected) process.disconnect();
}

process.once('message', async (task) => {
  try {
    await runBrowserTask(task, { signal: stop.signal, sendResult: answer, onPrompt: () => { void send({ qr: true }); } });
  } catch (error) {
    if (!answered) await answer(failure(error));
  }
});
