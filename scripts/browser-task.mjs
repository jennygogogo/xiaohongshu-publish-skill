import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { XhsError, failure, loadNote, outcome } from './contract.mjs';
import { CREATOR_URL, TIMEOUTS, createGuard, fillComposer, login, openEmptyComposer, saveDraft } from './creator.mjs';
import { ensureNewAttempt, openLocalState, reserveAttempt, storeAttempt } from './local-state.mjs';

async function launchContext(profile) {
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    throw new XhsError('SETUP_REQUIRED', 'Install Playwright and its browser with npm run setup.');
  }
  try {
    await mkdir(profile, { recursive: true, mode: 0o700 });
    return await chromium.launchPersistentContext(profile, {
      headless: false,
      chromiumSandbox: true,
      viewport: null,
      timeout: 25_000,
    });
  } catch (error) {
    const message = error.message ?? '';
    if (/executable doesn't exist|Please run the following command to download/i.test(message)) {
      throw new XhsError('SETUP_REQUIRED', 'Install Chromium with npm run setup.');
    }
    if (/ProcessSingleton|SingletonLock|profile.*in use|already in use|user data directory.*already/i.test(message)) {
      throw new XhsError('PROFILE_IN_USE', 'Close the dedicated browser from the previous operation.');
    }
    throw new XhsError('BROWSER_LAUNCH_FAILED', 'The dedicated browser could not start. Check the desktop session and Chromium requirements.');
  }
}

function editorIsOpen(page) {
  if (!page) return false;
  const current = new URL(page.url());
  const creator = new URL(CREATOR_URL);
  return current.origin === creator.origin && current.pathname.replace(/\/$/u, '') === creator.pathname;
}

export async function runBrowserTask(task, {
  sendResult, onPrompt, signal, launch = launchContext, timing = TIMEOUTS,
}) {
  let note, state, stagingDir, context, page, pageClosed;
  let reserved = false;
  let keepOpen = false;
  let result;
  const progress = {
    imagesVerified: 0, textVerified: false, topicsVerified: 0,
    draft: { state: 'not_attempted', reason: task.review ? 'review_requested' : null },
  };
  const fields = () => ({
    fingerprint: note?.fingerprint ?? null,
    summary: note ? {
      ...note.summary,
      imagesVerified: progress.imagesVerified,
      textVerified: progress.textVerified,
      topicsVerified: progress.topicsVerified,
    } : null,
    draft: progress.draft,
    browserOpen: keepOpen,
    editorOpen: keepOpen && editorIsOpen(page),
  });

  const close = () => context?.close().catch(() => {});
  const cancel = () => { void close(); };
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    if (task.command === 'prepare') {
      stagingDir = await mkdtemp(join(tmpdir(), 'xhs-note-'));
      note = await loadNote(task.input, { stagingDir });
    }
    signal?.throwIfAborted();
    state = await openLocalState(task.dataDir);
    if (note) await ensureNewAttempt(state, note.fingerprint);
    context = await launch(state.profile);
    signal?.throwIfAborted();
    page = context.pages()[0] ?? await context.newPage();
    pageClosed = new Promise((resolve) => {
      page.once('close', resolve);
      context.once('close', resolve);
    });
    const check = createGuard(page);

    if (task.command === 'login') {
      await login(page, check, { waitMs: task.waitMs, timing, onPrompt });
      // The profile must flush and unlock before returning login_ready.
      await context.close();
      result = outcome('login_ready');
    } else {
      const picker = await openEmptyComposer(page, check, timing);
      await check();
      await reserveAttempt(state, note.fingerprint);
      reserved = true;
      await fillComposer(page, check, note, picker, progress, timing);
      if (!task.review) await saveDraft(page, check, progress, timing);
      keepOpen = progress.draft.state !== 'saved' && !page.isClosed();
      result = outcome(progress.draft.state === 'saved' ? 'draft_saved' : 'review_required', fields());
    }
  } catch (error) {
    const reported = !(error instanceof XhsError) && page?.isClosed()
      ? new XhsError('BROWSER_CLOSED', 'The browser was closed.')
      : error;
    keepOpen = !signal?.aborted && !!page && !page.isClosed() &&
      (reserved || reported.code === 'EDITOR_NOT_EMPTY');
    const prior = reported.code === 'DUPLICATE_ATTEMPT' ? reported.details?.prior : null;
    result = failure(reported, { ...fields(), prior });
  }

  if (reserved) {
    try {
      await storeAttempt(state, note.fingerprint, result);
    } catch (error) {
      // The initial reservation is still authoritative if recording the result failed.
      keepOpen = !!page && !page.isClosed() && !signal?.aborted;
      result = failure(error, fields());
    }
  }
  if (stagingDir) {
    try {
      await rm(stagingDir, { recursive: true, force: true });
    } catch {
      result = failure(new XhsError('LOCAL_STATE_ERROR', 'Temporary image files could not be removed.'), fields());
    }
  }

  try {
    if (!keepOpen) await close();
    await sendResult(result);
    if (keepOpen) await pageClosed;
  } finally {
    signal?.removeEventListener('abort', cancel);
    await close();
  }
}
