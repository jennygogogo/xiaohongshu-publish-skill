import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runBrowserTask } from '../scripts/browser-task.mjs';
import { TIMEOUTS } from '../scripts/creator.mjs';
import { fixtureBrowser } from './fixtures/browser.mjs';

const input = fileURLToPath(new URL('../examples/note.json', import.meta.url));
const timing = { ...TIMEOUTS, topic: 700, draft: 350, tick: 35 };

async function run(t, config, { review = false } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'xhs-browser-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const task = { command: 'prepare', dataDir: join(root, 'state'), input, review };
  let result, seen, browser;
  await runBrowserTask(task, {
    timing,
    launch: async (profile) => {
      browser = await fixtureBrowser(profile, config);
      const page = browser.pages()[0];
      // Capture the last safe observation immediately before the task closes this fixture.
      const close = browser.close.bind(browser);
      browser.close = async () => {
        if (!page.isClosed()) {
          seen = await page.evaluate(() => ({
            ...window.fixture,
            title: document.querySelector('.title-container input')?.value,
            body: document.querySelector('.tiptap')?.innerText,
          })).catch(() => seen);
        }
        await close();
      };
      return browser;
    },
    sendResult: async (value) => {
      result = value;
      if (value.browserOpen) {
        assert.equal(browser.pages()[0].isClosed(), false);
        await browser.close();
      }
    },
  });
  const duplicate = async () => {
    let prior;
    await runBrowserTask(task, {
      timing,
      launch: () => assert.fail('The browser must not launch for a duplicate'),
      sendResult: (value) => { prior = value; },
    });
    return prior;
  };
  return { result, seen, duplicate };
}

test('uploads in order, reads back text and platform topics, then sees a new draft acknowledgement', async (t) => {
  const { result, seen, duplicate } = await run(t, {});
  assert.equal(result.status, 'draft_saved', JSON.stringify(result));
  assert.equal(result.draft.state, 'saved');
  assert.equal(result.browserOpen, false);
  assert.deepEqual(seen.uploaded, ['1.png', '2.png']);
  assert.deepEqual(seen.topics, ['阅读笔记', '学习方法']);
  assert.equal(seen.title, '两张卡片整理阅读笔记');
  assert.match(seen.body, /先写下一条结论和它的出处。\n+隔一天/u);
  assert.equal(seen.saveClicks, 1);
  assert.equal(seen.publishClicks, 0);
  const prior = await duplicate();
  assert.equal(prior.error.code, 'DUPLICATE_ATTEMPT');
  assert.deepEqual(prior.prior, { status: 'draft_saved', draftState: 'saved' });
});

test('uses the multi-file picker without reordering its file list', async (t) => {
  const { result, seen } = await run(t, { multipleOnEntry: true });
  assert.equal(result.status, 'draft_saved', JSON.stringify(result));
  assert.deepEqual(seen.uploaded, ['1.png', '2.png']);
  assert.deepEqual(seen.batches, [2]);
});

test('uses the add input when the media panel also offers a replacement input', async (t) => {
  const { result, seen } = await run(t, { splitPicker: true });
  assert.equal(result.status, 'draft_saved', JSON.stringify(result));
  assert.deepEqual(seen.uploaded, ['1.png', '2.png']);
  assert.equal(seen.replaceClicks, 0);
});

for (const [description, config, options, state, reason, clicks] of [
  ['review mode', {}, { review: true }, 'not_attempted', 'review_requested', 0],
  ['save control absent', { save: 'missing' }, {}, 'unavailable', 'no_visible_save_control', 0],
  ['duplicate controls', { save: 'ambiguous' }, {}, 'unavailable', 'ambiguous_save_control', 0],
  ['disabled control', { save: 'disabled' }, {}, 'unavailable', 'unsafe_or_disabled_save_control', 0],
  ['old success notice', { save: 'stale' }, {}, 'unavailable', 'confirmation_already_visible', 0],
  ['drafts link without a success notice', { save: 'neutral' }, {}, 'unverified', 'save_not_confirmed', 1],
]) {
  test(description + ' leaves the editor open with the correct draft state', async (t) => {
    const { result, seen } = await run(t, config, options);
    assert.equal(result.status, 'review_required', JSON.stringify(result));
    assert.equal(result.editorOpen, true);
    assert.deepEqual(result.draft, { state, reason });
    assert.equal(seen.saveClicks, clicks);
    assert.equal(seen.publishClicks, 0);
  });
}

test('a similar topic is not selected or counted', async (t) => {
  const { result, seen, duplicate } = await run(t, { missingTopic: true });
  assert.equal(result.error?.code, 'TOPIC_UNCONFIRMED', JSON.stringify(result));
  assert.equal(result.editorOpen, true);
  assert.deepEqual(seen.topics, []);
  assert.equal(seen.saveClicks, 0);
  assert.equal((await duplicate()).prior.status, 'failed');
});

test('verification prompt stops the sequence before the next upload', async (t) => {
  const { result, seen } = await run(t, { restrictOnUpload: true });
  assert.equal(result.error?.code, 'VERIFICATION_REQUIRED', JSON.stringify(result));
  assert.deepEqual(seen.uploaded, ['1.png']);
  assert.equal(seen.saveClicks, 0);
  assert.equal(seen.publishClicks, 0);
});

test('account restriction after a save click retains the uncertain attempt', async (t) => {
  const { result, seen, duplicate } = await run(t, { save: 'restricted' });
  assert.equal(result.error?.code, 'PLATFORM_RESTRICTED', JSON.stringify(result));
  assert.equal(result.draft.state, 'unverified');
  assert.equal(seen.saveClicks, 1);
  assert.equal(seen.publishClicks, 0);
  assert.equal((await duplicate()).prior.draftState, 'unverified');
});

test('an explicit save error stops and retains an unverified attempt', async (t) => {
  const { result, seen } = await run(t, { save: 'failed' });
  assert.equal(result.error?.code, 'DRAFT_SAVE_FAILED', JSON.stringify(result));
  assert.equal(result.draft.state, 'unverified');
  assert.equal(seen.saveClicks, 1);
});

test('an existing editor is left untouched', async (t) => {
  const { result, seen } = await run(t, { preloaded: true });
  assert.equal(result.error?.code, 'EDITOR_NOT_EMPTY', JSON.stringify(result));
  assert.equal(result.editorOpen, true);
  assert.equal(seen.body, '已有笔记');
  assert.deepEqual(seen.uploaded, []);
});

test('a logged-out session reports login_required before touching the upload input', async (t) => {
  const { result, seen } = await run(t, { loginRequired: true });
  assert.equal(result.error?.code, 'LOGIN_REQUIRED', JSON.stringify(result));
  assert.deepEqual(seen.uploaded, []);
  assert.equal(seen.saveClicks, 0);
});
