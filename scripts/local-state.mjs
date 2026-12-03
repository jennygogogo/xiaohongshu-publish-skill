import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { XhsError } from './contract.mjs';

const SKILL = 'xiaohongshu-publish-skill';

export function dataPath(override) {
  if (override) return resolve(override);
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support', SKILL);
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
    return join(localAppData, SKILL);
  }
  const xdg = process.env.XDG_STATE_HOME;
  return join(xdg && isAbsolute(xdg) ? xdg : join(homedir(), '.local', 'state'), SKILL);
}

export async function openLocalState(dir) {
  try {
    await mkdir(dir, { recursive: true, mode: 0o700 });
    if (process.platform !== 'win32' && ((await stat(dir)).mode & 0o077)) {
      throw new XhsError('DATA_DIR_NOT_PRIVATE', 'Use a data directory accessible only to your OS user.');
    }
    const attempts = join(dir, 'attempts');
    await mkdir(attempts, { recursive: true, mode: 0o700 });
    return { profile: join(dir, 'chromium'), attempts };
  } catch (error) {
    if (error instanceof XhsError) throw error;
    throw new XhsError('LOCAL_STATE_ERROR', 'The local state directory could not be prepared.');
  }
}

function recordPath(state, id) {
  return join(state.attempts, id + '.json');
}

export async function ensureNewAttempt(state, id) {
  let prior;
  try {
    const record = await readFile(recordPath(state, id), 'utf8');
    try {
      const value = JSON.parse(record);
      prior = { status: value.status ?? 'unknown', draftState: value.draftState ?? 'unknown' };
    } catch {
      prior = { status: 'unknown', draftState: 'unknown' };
    }
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw new XhsError('LOCAL_STATE_ERROR', 'The local attempt record could not be read.');
  }
  throw new XhsError('DUPLICATE_ATTEMPT', 'Same note already attempted. Check the existing editor, drafts and published notes.', { prior });
}

export async function reserveAttempt(state, id) {
  let handle;
  try {
    handle = await open(recordPath(state, id), 'wx', 0o600);
    await handle.writeFile(JSON.stringify({ status: 'started', updatedAt: new Date().toISOString() }) + '\n');
    await handle.sync();
  } catch (error) {
    if (error.code === 'EEXIST') await ensureNewAttempt(state, id);
    throw new XhsError('LOCAL_STATE_ERROR', 'The attempt could not be reserved.');
  } finally {
    await handle?.close();
  }
}

export async function storeAttempt(state, id, result) {
  const path = recordPath(state, id);
  const temp = path + '.' + randomUUID() + '.pending';
  try {
    await writeFile(temp, JSON.stringify({
      status: result.status,
      draftState: result.draft.state,
      errorCode: result.error?.code ?? null,
      updatedAt: new Date().toISOString(),
    }) + '\n', { flag: 'wx', mode: 0o600 });
    await rename(temp, path);
  } catch {
    // The exclusive reservation stays in place even if the final state cannot be written.
    await rm(temp, { force: true }).catch(() => {});
    throw new XhsError('LOCAL_STATE_ERROR', 'The attempt is reserved, but its final result could not be recorded.');
  }
}
