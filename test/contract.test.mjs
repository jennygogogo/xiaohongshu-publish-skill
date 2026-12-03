import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { copyFile, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { loadNote } from '../scripts/contract.mjs';
import { ensureNewAttempt, openLocalState, reserveAttempt, storeAttempt } from '../scripts/local-state.mjs';

const exec = promisify(execFile);
const cli = fileURLToPath(new URL('../scripts/xhs.mjs', import.meta.url));
const example = new URL('../examples/note.json', import.meta.url);
const exampleNote = JSON.parse(await readFile(example, 'utf8'));

async function workspace(t) {
  const path = await mkdtemp(join(tmpdir(), 'xhs-unit-'));
  t.after(() => rm(path, { recursive: true, force: true }));
  for (const image of exampleNote.images) await copyFile(new URL(image, example), join(path, image));
  return path;
}

test('reads relative image and UTF-8 body paths with normalized tags', async (t) => {
  const dir = await workspace(t);
  const request = join(dir, 'note.json');
  await writeFile(join(dir, 'body.txt'), '\ufeff第一段\r\n\r\n第二段\r\n');
  const data = { title: ' 草稿 ', bodyFile: 'body.txt', images: exampleNote.images, tags: ['#阅读笔记', '阅读笔记', ' 学习方法 '] };
  await writeFile(request, JSON.stringify(data));
  const note = await loadNote(request);
  assert.equal(note.title, '草稿');
  assert.equal(note.body, '第一段\n\n第二段');
  assert.deepEqual(note.tags, ['阅读笔记', '学习方法']);
  data.images.reverse();
  await writeFile(request, JSON.stringify(data));
  assert.notEqual(note.fingerprint, (await loadNote(request)).fingerprint);
});

test('fingerprints actual image bytes and ignores filenames', async (t) => {
  const dir = await workspace(t);
  const request = join(dir, 'note.json');
  const [first, second] = exampleNote.images;
  await writeFile(request, JSON.stringify(exampleNote));
  const note = await loadNote(request);
  await copyFile(join(dir, first), join(dir, 'moved.png'));
  await writeFile(request, JSON.stringify({ ...exampleNote, images: ['moved.png', second] }));
  assert.equal(note.fingerprint, (await loadNote(request)).fingerprint);
  await copyFile(join(dir, second), join(dir, 'moved.png'));
  assert.notEqual(note.fingerprint, (await loadNote(request)).fingerprint);
});

test('rejects URL images, format mismatches and conflicting body inputs', async (t) => {
  const dir = await workspace(t);
  const request = join(dir, 'note.json');
  await writeFile(join(dir, 'fake.png'), 'not a PNG');
  for (const changes of [
    { images: ['https://example.com/image.png'] },
    { images: ['fake.png'] },
    { tags: null },
    { bodyFile: 'body.txt' },
    { title: 'first\nsecond' },
    { title: '超'.repeat(21) },
  ]) {
    await writeFile(request, JSON.stringify({ ...exampleNote, ...changes }));
    await assert.rejects(loadNote(request), { code: 'INVALID_INPUT' });
  }
});

test('CLI dry-run is one JSON line and leaves the requested state path untouched', async (t) => {
  const dir = await workspace(t);
  const state = join(dir, 'unused-state');
  const { stdout, stderr } = await exec(process.execPath, [
    cli, 'prepare', '--input', fileURLToPath(example), '--dry-run', '--data-dir', state,
  ], { cwd: dir });
  assert.equal(stderr, '');
  assert.equal(JSON.parse(stdout).status, 'dry_run');
  assert.equal(JSON.parse(stdout).summary.imageCount, 2);
  await assert.rejects(stat(state), { code: 'ENOENT' });
});

test('CLI reports invalid input, and rejects a publish command and flag', async (t) => {
  const dir = await workspace(t);
  for (const args of [['publish'], ['prepare', '--input', 'fake', '--publish'], ['prepare', '--input', 'missing', '--dry-run']]) {
    await assert.rejects(exec(process.execPath, [cli, ...args], { cwd: dir }), (error) => {
      assert.equal(error.code, 2);
      assert.equal(JSON.parse(error.stdout).ok, false);
      return true;
    });
  }
});

test('a concurrent or interrupted attempt stays reserved', async (t) => {
  const dir = await workspace(t);
  const state = await openLocalState(join(dir, 'state'));
  const id = (await loadNote(fileURLToPath(example))).fingerprint;
  const attempts = await Promise.allSettled([reserveAttempt(state, id), reserveAttempt(state, id)]);
  assert.equal(attempts.filter((item) => item.status === 'fulfilled').length, 1);
  assert.equal(attempts.find((item) => item.status === 'rejected').reason.code, 'DUPLICATE_ATTEMPT');
  await assert.rejects(ensureNewAttempt(state, id), { code: 'DUPLICATE_ATTEMPT' });
  await storeAttempt(state, id, { status: 'failed', draft: { state: 'unverified' }, error: { code: 'BROWSER_CLOSED' } });
  await assert.rejects(ensureNewAttempt(state, id), (error) => {
    assert.deepEqual(error.details.prior, { status: 'failed', draftState: 'unverified' });
    return true;
  });
});
