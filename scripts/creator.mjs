import { setTimeout as delay } from 'node:timers/promises';
import { XhsError } from './contract.mjs';

export const CREATOR_URL = 'https://creator.xiaohongshu.com/publish/publish?source=official&target=image';
const CREATOR_ORIGIN = new URL(CREATOR_URL).origin;
const COMPOSER_PATH = new URL(CREATOR_URL).pathname;
const IMAGE_TAB = /^(上传图文|图文笔记|Upload images|Photo post)$/iu;
const IMAGE_PICKER = 'input[type=file]:is([accept*="image/" i], [accept*=".jpg" i], [accept*=".jpeg" i], [accept*=".png" i])';
const TITLE = 'input:is([placeholder*="标题"], [placeholder="Title" i]), div.title-container input';
const BODY = '.tiptap[contenteditable=true], .ql-editor[contenteditable=true]';
const PREVIEWS = '.img-preview-area .pr';
const GROWING_PREVIEWS = '.img-preview-area :is([role=progressbar], .uploading, .upload-progress, .upload-error)';
const NOTICE = '[role=alert], [role=status], [role=dialog], .d-message, .d-toast, .reds-toast, .toast-wrapper, .el-message';
const VERIFY_UI = '#captcha, iframe[src*="captcha" i], [role=dialog] input[autocomplete=one-time-code]';
const VERIFY_TEXT = /^(请完成安全验证|安全验证|验证你的身份|请完成验证|请进行安全验证|请拖动滑块|拖动滑块完成验证|请点击下方验证码|请输入图形验证码|请完成短信验证|Security verification|Verify you are human)[。！!：:]?$/iu;
const RESTRICTION = /^(操作频繁.*|当前账号存在异常.*|账号存在异常.*|访问受限.*|操作受限.*|禁止发笔记.*|今日发布次数已达上限.*|Too many requests.*|Account restricted.*)$/iu;
const LOGIN_TEXT = /^(扫码登录|手机扫码登录|手机号登录|短信验证码登录|短信登录|登录小红书|小红书扫码登录|使用小红书App扫码登录|Log in with QR code)$/iu;
const UPLOAD_FAILURE = /^(图片上传失败.*|上传图片失败.*|上传失败.*|图片格式不支持.*|图片大小超出.*|Upload failed.*)$/iu;
const INPUT_FAILURE = /^(标题超出字数限制.*|正文超出字数限制.*|正文内容过长.*|内容超过字数限制.*)$/u;
const DRAFT_BUTTON = /^(保存草稿|存为草稿|存草稿|暂存草稿|暂存离开|保存并离开|Save draft|Save as draft|Save and exit)$/iu;
const DRAFT_SUCCESS = /^(草稿已保存|草稿保存成功|成功保存草稿|已保存至草稿箱|已保存到草稿箱|已存入草稿箱|已存入草稿|草稿已存入草稿箱|暂存成功|Draft saved|Saved to drafts)[。！.!]?$/iu;
const DRAFT_FAILURE = /^(草稿保存失败.*|存草稿失败.*|暂存失败.*|Draft could not be saved.*)$/iu;

export const TIMEOUTS = Object.freeze({
  navigation: 25_000,
  ui: 12_000,
  upload: 60_000,
  topic: 5_000,
  draft: 8_000,
  action: 5_000,
  tick: 180,
});

function visible(locator) {
  return locator.filter({ visible: true });
}

async function unique(locator) {
  return await locator.count() === 1 ? locator : null;
}

function pathOf(page) {
  return new URL(page.url()).pathname;
}

function isComposer(page) {
  return pathOf(page).replace(/\/$/u, '') === COMPOSER_PATH;
}

async function outsideEditor(page, locator) {
  return (await visible(locator).evaluateAll((nodes) => nodes.some((node) =>
    !node.closest('[contenteditable], .tiptap, .ql-editor'))));
}

async function loginVisible(page) {
  return /(?:^|\/)(login|passport)(?:\/|$)/iu.test(pathOf(page)) ||
    await outsideEditor(page, page.getByText(LOGIN_TEXT)) ||
    await visible(page.locator('.login-container input[placeholder*="手机号"], .qrcode-img')).count() > 0;
}

export function createGuard(page) {
  let stopped;
  page.on('response', (response) => {
    const host = new URL(response.url()).hostname;
    const request = response.request();
    const mainDocument = request.resourceType() === 'document' &&
      request.isNavigationRequest() && !request.redirectedFrom() &&
      host === new URL(CREATOR_ORIGIN).hostname;
    const platformRequest = host.endsWith('.xiaohongshu.com') &&
      ['document', 'xhr', 'fetch'].includes(request.resourceType());
    if (platformRequest && response.status() === 429) {
      stopped ??= new XhsError('PLATFORM_RESTRICTED', 'Xiaohongshu throttled the current operation.');
    }
    if (mainDocument && response.status() === 403) {
      stopped ??= new XhsError('PLATFORM_RESTRICTED', 'The creator platform refused access.');
    }
  });
  return async function check({ allowLogin = false } = {}) {
    if (stopped) throw stopped;
    if (page.isClosed()) throw new XhsError('BROWSER_CLOSED', 'The browser was closed.');
    const url = new URL(page.url());
    if (/(?:^|\/)(?:captcha|verify|verification)(?:\/|$)/iu.test(url.pathname)) {
      throw new XhsError('VERIFICATION_REQUIRED', 'Xiaohongshu requested a security verification.');
    }
    if (url.origin !== CREATOR_ORIGIN) {
      throw new XhsError('UNEXPECTED_PAGE', 'The browser left the expected creator platform.');
    }
    if (await visible(page.locator(VERIFY_UI)).count() ||
        await outsideEditor(page, page.getByText(VERIFY_TEXT))) {
      throw new XhsError('VERIFICATION_REQUIRED', 'Xiaohongshu requested a security verification.');
    }
    if (await outsideEditor(page, page.getByText(RESTRICTION))) {
      throw new XhsError('PLATFORM_RESTRICTED', 'Xiaohongshu restricted the current operation.');
    }
    if (!allowLogin && await loginVisible(page)) {
      throw new XhsError('LOGIN_REQUIRED', 'Run the login command and scan the QR code in the dedicated browser.');
    }
    if (stopped) throw stopped;
  };
}

async function waitFor(check, predicate, ms, tick, timeoutError) {
  const deadline = Date.now() + ms;
  while (true) {
    try {
      await check();
      const value = await predicate();
      if (value) {
        await check();
        return value;
      }
    } catch (error) {
      if (error instanceof XhsError || !/Execution context was destroyed|Cannot find context|Frame was detached/i.test(error.message)) {
        throw error;
      }
    }
    if (Date.now() >= deadline) {
      if (timeoutError) throw timeoutError;
      return null;
    }
    await delay(tick);
  }
}

async function openCreator(page, check, timing) {
  const unavailable = new XhsError('NAVIGATION_ERROR', 'The creator page could not be opened. Check the network and try again.');
  let response;
  try {
    response = await page.goto(CREATOR_URL, { waitUntil: 'domcontentloaded', timeout: timing.navigation });
  } catch {
    if (page.url() !== 'about:blank') {
      await waitFor(() => check({ allowLogin: true }), () => true, timing.ui, timing.tick, unavailable);
    }
    throw unavailable;
  }
  await waitFor(() => check({ allowLogin: true }), () => true, timing.ui, timing.tick, unavailable);
  if (response && response.status() >= 400) {
    const status = response.status();
    if (status === 403 || status === 429) throw new XhsError('PLATFORM_RESTRICTED', 'The creator platform refused access.');
    throw new XhsError('NAVIGATION_ERROR', 'The creator page did not load successfully.', { httpStatus: status });
  }
}

async function firstPicker(page) {
  const scoped = page.locator('.upload-content').locator(IMAGE_PICKER);
  if (await scoped.count()) return unique(scoped);
  const known = page.locator(IMAGE_PICKER).and(page.locator('input.upload-input'));
  if (await known.count()) return unique(known);
  return unique(page.locator(IMAGE_PICKER));
}

async function additionPicker(page) {
  const mediaZone = page.locator('.img-list, .img-preview-area').locator(IMAGE_PICKER);
  if (await mediaZone.count()) {
    // On the current creator page the media panel has separate add and replace inputs.
    const multiple = mediaZone.and(page.locator('input[multiple]:enabled'));
    if (await multiple.count()) return unique(multiple);
    return unique(mediaZone);
  }
  return unique(page.locator(IMAGE_PICKER));
}

export async function login(page, check, { waitMs, timing = TIMEOUTS, onPrompt = () => {} }) {
  await openCreator(page, check, timing);
  let wasOnLoginPage = false;
  let revisitedComposer = false;
  const allowLogin = () => check({ allowLogin: true });
  await waitFor(allowLogin, async () => {
    const loginScreen = await loginVisible(page);
    if (loginScreen) {
      if (!wasOnLoginPage) onPrompt();
      wasOnLoginPage = true;
      return false;
    }
    if (isComposer(page)) {
      return await firstPicker(page) || await visible(page.getByText(IMAGE_TAB)).count() > 0;
    }
    // A successful QR login can land on the creator dashboard instead of returning to the editor.
    const dashboard = visible(page.locator('a[href*="/publish/publish"]'));
    if (wasOnLoginPage && !revisitedComposer && (await dashboard.count() ||
        await visible(page.getByText(/^(发布笔记|发布内容|创作首页)$/u)).count())) {
      revisitedComposer = true;
      await openCreator(page, check, timing);
    }
    return false;
  }, waitMs, timing.tick, new XhsError('LOGIN_TIMEOUT', 'Creator login was not confirmed before the wait ended.'));
}

async function composerCheck(page, check) {
  await check();
  if (!isComposer(page)) throw new XhsError('UNEXPECTED_PAGE', 'The browser left the image editor.');
}

export async function openEmptyComposer(page, check, timing = TIMEOUTS) {
  await openCreator(page, check, timing);
  const checkComposer = () => composerCheck(page, check);
  const routeError = new XhsError('EDITOR_UNAVAILABLE', 'The image upload control could not be identified.');
  const tab = visible(page.getByText(IMAGE_TAB));
  const choice = await waitFor(checkComposer, async () => {
    const picker = await firstPicker(page);
    return picker ? { picker } : await unique(tab) ? { tab } : null;
  }, timing.ui, timing.tick, routeError);
  if (choice.tab) await act(checkComposer, () => choice.tab.click({ timeout: timing.action }), routeError);
  const picker = choice.picker ??
    await waitFor(checkComposer, () => firstPicker(page), timing.ui, timing.tick, routeError);

  const hasTitle = (await visible(page.locator(TITLE)).evaluateAll((nodes) => nodes.some((node) => node.value.trim())));
  const hasBody = (await visible(page.locator(BODY)).evaluateAll((nodes) => nodes.some((node) => node.innerText.trim())));
  if (hasTitle || hasBody || await visible(page.locator(PREVIEWS)).count()) {
    throw new XhsError('EDITOR_NOT_EMPTY', 'The creator editor already contains content. Review it before starting a new note.');
  }
  return picker;
}

async function act(check, action, error) {
  await check();
  try {
    await action();
  } catch {
    await check();
    throw error;
  }
  await check();
}

async function previewsReady(page, expected) {
  const previews = visible(page.locator(PREVIEWS));
  if (await previews.count() !== expected || await visible(page.locator(GROWING_PREVIEWS)).count()) return false;
  return previews.evaluateAll((nodes) => nodes.every((node) => {
    const image = node.querySelector('img');
    return image && image.complete && image.naturalWidth > 0;
  }));
}

async function upload(page, check, note, firstInput, progress, timing) {
  const uploaded = progress.imagesVerified;
  const remaining = note.images.slice(uploaded);
  const uploadBatch = remaining.length > 1 &&
    await firstInput.evaluate((input) => input.multiple, undefined, { timeout: timing.action });
  if (uploadBatch) {
    const failed = new XhsError('UPLOAD_UNCONFIRMED', 'The expected image previews did not finish.');
    const checkUpload = () => checkForUploadFailure(page, check);
    await act(checkUpload, () => firstInput.setInputFiles(remaining, { timeout: timing.action }), failed);
    await waitFor(checkUpload, () => previewsReady(page, note.images.length), timing.upload, timing.tick, failed);
    progress.imagesVerified = note.images.length;
    return;
  }

  for (const [relativeIndex, image] of remaining.entries()) {
    const index = relativeIndex + uploaded;
    const failed = new XhsError('UPLOAD_UNCONFIRMED', 'The next image preview did not finish.', { imageIndex: index });
    const checkUpload = () => checkForUploadFailure(page, check, { imageIndex: index });
    const noPicker = new XhsError('UPLOAD_CONTROL_UNAVAILABLE', 'The add-images control could not be identified.', { imageIndex: index });
    const picker = relativeIndex === 0 ? firstInput : await waitFor(checkUpload, () => additionPicker(page),
      timing.ui, timing.tick, noPicker);
    await act(checkUpload, () => picker.setInputFiles(image, { timeout: timing.action }), failed);
    await waitFor(checkUpload, () => previewsReady(page, index + 1), timing.upload, timing.tick, failed);
    progress.imagesVerified = index + 1;
  }
}

async function checkForUploadFailure(page, check, details) {
  await check();
  if (await outsideEditor(page, page.getByText(UPLOAD_FAILURE))) {
    throw new XhsError('UPLOAD_FAILED', 'The creator page reported an image upload error.', details);
  }
}

function tagMatches(value, tag) {
  return typeof value === 'string' && value.normalize('NFC').replace(/^#/u, '').trim().toLowerCase() === tag.toLowerCase();
}

async function readTopics(editor) {
  return editor.locator('a[data-topic]').evaluateAll((links) => links.map((link) => {
    try {
      const topic = JSON.parse(link.getAttribute('data-topic'));
      return (topic.id || topic.topicId || topic.topic_id) && typeof topic.name === 'string' ? topic.name : null;
    } catch {
      return null;
    }
  }));
}

async function endOfEditor(editor, timing) {
  // Use the standard selection API so this works for multiline editors on each OS.
  await editor.evaluate((element) => {
    element.focus();
    const selection = element.ownerDocument.getSelection();
    selection.selectAllChildren(element);
    selection.collapseToEnd();
  }, undefined, { timeout: timing.action });
}

function exactTopic(tag) {
  const escaped = tag.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
  return new RegExp('^#?\\s*' + escaped + '$', 'iu');
}

async function addTopic(page, check, editor, tag, index, timing) {
  const problem = new XhsError('TOPIC_UNCONFIRMED', 'An exact platform topic could not be verified. Finish it in the editor.', { topicIndex: index });
  const names = page.locator('.name').filter({ hasText: exactTopic(tag) });
  const suggestions = visible(page.locator('#creator-editor-topic-container .item')
    .filter({ has: names, hasNotText: /新建话题|Create topic/iu }));
  await act(check, async () => {
    await endOfEditor(editor, timing);
    await page.keyboard.type('#');
    await page.keyboard.insertText(tag);
  }, problem);
  const item = await waitFor(check, () => unique(suggestions), timing.topic, timing.tick, problem);
  await act(check, () => item.click({ timeout: timing.action }), problem);
  await waitFor(check, async () => {
    const topics = await readTopics(editor);
    return topics.length === index + 1 && tagMatches(topics[index], tag);
  }, timing.topic, timing.tick, problem);
  await act(check, async () => {
    await endOfEditor(editor, timing);
    await editor.press('Space', { timeout: timing.action });
  }, problem);
}

function renderedText(text) {
  return text.replace(/\r\n?/gu, '\n').replaceAll('\u00a0', ' ').replace(/\n\n+/gu, '\n').trim().normalize('NFC');
}

export async function fillComposer(page, check, note, picker, progress, timing = TIMEOUTS) {
  const checkComposer = () => composerCheck(page, check);
  const priorImages = progress.imagesVerified;
  let uploadInput = picker;
  if (priorImages > 0) {
    if (!await previewsReady(page, priorImages)) throw new XhsError('UPLOAD_UNCONFIRMED', 'The existing image previews did not match the expected count.');
    if (priorImages < note.images.length) {
      uploadInput = await waitFor(checkComposer, () => additionPicker(page), timing.ui, timing.tick,
        new XhsError('UPLOAD_CONTROL_UNAVAILABLE', 'The add-images control could not be identified.'));
    }
  }
  await upload(page, checkComposer, note, uploadInput, progress, timing);
  const unavailable = new XhsError('EDITOR_UNAVAILABLE', 'The title or body field could not be identified.');
  const title = await waitFor(checkComposer, () => unique(visible(page.locator(TITLE))), timing.ui, timing.tick, unavailable);
  const editor = await waitFor(checkComposer, () => unique(visible(page.locator(BODY))), timing.ui, timing.tick, unavailable);
  const mismatch = new XhsError('CONTENT_UNCONFIRMED', 'The title or body did not match the request. Review the page.');
  await act(checkComposer, () => title.fill(note.title, { timeout: timing.action }), mismatch);
  await act(checkComposer, () => editor.fill(note.body, { timeout: timing.action }), mismatch);
  if (await title.inputValue({ timeout: timing.action }) !== note.title ||
      renderedText(await editor.innerText({ timeout: timing.action })) !== renderedText(note.body)) throw mismatch;
  progress.textVerified = true;

  // Verify the body again after appending topics. Only remove the verified topic nodes from the readback.
  if (note.tags.length) {
    await act(checkComposer, async () => {
      await editor.press('Escape', { timeout: timing.action });
      await endOfEditor(editor, timing);
      await editor.press('Enter', { timeout: timing.action });
    }, mismatch);
    for (const [index, tag] of note.tags.entries()) {
      await addTopic(page, checkComposer, editor, tag, index, timing);
      progress.topicsVerified = index + 1;
    }
    await act(checkComposer, () => editor.press('Escape', { timeout: timing.action }), mismatch);
    const text = await editor.innerText({ timeout: timing.action });
    const normalized = renderedText(text);
    // The original body must still occupy the complete prefix, followed by a topic separator.
    const bodyPrefix = renderedText(note.body);
    if (!normalized.startsWith(bodyPrefix + '\n') ||
        await title.inputValue({ timeout: timing.action }) !== note.title) {
      progress.textVerified = false;
      throw mismatch;
    }
    const finalTopics = await readTopics(editor);
    if (finalTopics.length !== note.tags.length || !finalTopics.every((tag, index) => tagMatches(tag, note.tags[index]))) {
      throw new XhsError('TOPIC_UNCONFIRMED', 'Review the final topic names and order in the editor.');
    }
  }
  await checkComposer();
  if (await outsideEditor(page, page.getByText(INPUT_FAILURE))) throw mismatch;
}

export async function saveDraft(page, check, progress, timing = TIMEOUTS) {
  if (!isComposer(page)) throw new XhsError('UNEXPECTED_PAGE', 'The browser left the image editor.');
  const buttons = visible(page.getByRole('button', { name: DRAFT_BUTTON }));
  const count = await buttons.count();
  const draft = (state, reason = null) => { progress.draft = { state, reason }; };

  if (count !== 1) return draft('unavailable', count ? 'ambiguous_save_control' : 'no_visible_save_control');

  // Treat implicit HTML form submissions and ambiguous controls conservatively.
  const isSubmit = await buttons.evaluate((node) => !!node.form && node.type === 'submit', undefined, { timeout: timing.action });
  if (isSubmit || !await buttons.isEnabled({ timeout: timing.action })) {
    return draft('unavailable', 'unsafe_or_disabled_save_control');
  }
  const evidence = page.locator(NOTICE).getByText(DRAFT_SUCCESS).or(page.locator(NOTICE).filter({ hasText: DRAFT_SUCCESS }));
  const success = () => outsideEditor(page, evidence);
  if (await success()) return draft('unavailable', 'confirmation_already_visible');

  try {
    await buttons.click({ trial: true, timeout: timing.action });
  } catch {
    await check();
    return draft('unavailable', 'save_control_not_actionable');
  }
  await composerCheck(page, check);
  if (await success()) return draft('unavailable', 'confirmation_already_visible');
  draft('unverified', 'save_not_confirmed');
  try {
    await buttons.click({ timeout: timing.action });
  } catch {
    // A lost response after the click is ambiguous. Keep the reservation and never retry the action.
    await check();
    return;
  }
  const checkSave = async () => {
    await check();
    if (await outsideEditor(page, page.getByText(DRAFT_FAILURE))) {
      throw new XhsError('DRAFT_SAVE_FAILED', 'The creator page reported a failed draft save.');
    }
  };
  if (await waitFor(checkSave, success, timing.draft, timing.tick)) draft('saved');
}
