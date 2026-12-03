import { createHash } from 'node:crypto';
import { open, writeFile } from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { TextDecoder } from 'node:util';

const NOTE_FIELDS = new Set(['title', 'body', 'bodyFile', 'images', 'tags']);
const MAX_TEXT_BYTES = 256 * 1024;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const UTF8 = new TextDecoder('utf-8', { fatal: true });

export class XhsError extends Error {
  constructor(code, message, details = null) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export function outcome(status, fields = {}) {
  return {
    schemaVersion: 1,
    ok: status !== 'failed',
    status,
    fingerprint: null,
    browserOpen: false,
    editorOpen: false,
    draft: { state: 'not_attempted', reason: null },
    summary: null,
    error: null,
    prior: null,
    ...fields,
  };
}

export function failure(error, fields = {}) {
  const known = error instanceof XhsError;
  return outcome('failed', {
    ...fields,
    error: known
      ? { code: error.code, message: error.message, details: error.details }
      : { code: 'INTERNAL_ERROR', message: 'The operation stopped unexpectedly.', details: null },
  });
}

function invalid(field, message) {
  return new XhsError('INVALID_INPUT', message, { field });
}

function localPath(value, base, field) {
  if (typeof value !== 'string' || !value.trim() || value.includes('\0')) {
    throw invalid(field, 'Use a local file path.');
  }
  const hasScheme = /^[a-z][a-z\d+.-]*:/iu.test(value);
  const windowsDrive = /^[a-z]:[\\/](?![\\/])/iu.test(value);
  if (/^[\\/]{2}/u.test(value) || (hasScheme && !windowsDrive)) {
    throw invalid(field, 'Use a local file path.');
  }
  return resolve(base, value);
}

async function readBounded(path, maxBytes, field) {
  let file;
  try {
    file = await open(path, fsConstants.O_RDONLY | (fsConstants.O_NONBLOCK ?? 0));
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > maxBytes) {
      throw invalid(field, 'Use a regular file within the documented size limit.');
    }
    // Read only the stated length plus one byte so a concurrently growing file stays bounded.
    const buffer = Buffer.alloc(stat.size + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await file.read(buffer, offset, buffer.length - offset, null);
      if (bytesRead === 0) break;
      offset += bytesRead;
    }
    if (offset !== stat.size) throw invalid(field, 'The file changed while being read.');
    return buffer.subarray(0, offset);
  } catch (error) {
    if (error instanceof XhsError) throw error;
    throw invalid(field, 'The local file could not be read.');
  } finally {
    await file?.close();
  }
}

async function readText(path, field) {
  const bytes = await readBounded(path, MAX_TEXT_BYTES, field);
  try {
    return UTF8.decode(bytes);
  } catch {
    throw invalid(field, 'The file must use UTF-8.');
  }
}

function noteText(value, field, maxLength) {
  if (typeof value !== 'string' || /[\0\u0001-\u0008\u000b\u000c\u000e-\u001f]/u.test(value)) {
    throw invalid(field, 'Use plain text.');
  }
  const normalized = value.replace(/\r\n?/g, '\n').trim().normalize('NFC');
  if (!normalized || normalized.length > maxLength) {
    throw invalid(field, 'Use nonempty text within the documented length limit.');
  }
  return normalized;
}

function tagsFrom(value) {
  if (!Array.isArray(value) || value.length > 10) {
    throw invalid('tags', 'Use an array with at most 10 topic names.');
  }
  const tags = [];
  const seen = new Set();
  for (const raw of value) {
    const tag = noteText(raw, 'tags', 33).replace(/^[#＃]/u, '').trim();
    if (!tag || tag.length > 32 || /[#＃\t\n]/u.test(tag)) {
      throw invalid('tags', 'Topic names must be single-line text of 1–32 units.');
    }
    const key = tag.toLowerCase();
    if (!seen.has(key)) tags.push(tag);
    seen.add(key);
  }
  return tags;
}

export async function loadNote(inputFile, { stagingDir } = {}) {
  const inputPath = localPath(inputFile, process.cwd(), 'input');
  const base = dirname(inputPath);
  const text = await readText(inputPath, 'input');
  let request;
  try {
    request = JSON.parse(text);
  } catch {
    throw invalid('input', 'The request is not valid JSON.');
  }
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).some((key) => !NOTE_FIELDS.has(key))) {
    throw invalid('input', 'Use only the fields in the note schema.');
  }
  if (Object.hasOwn(request, 'body') === Object.hasOwn(request, 'bodyFile')) {
    throw invalid('body', 'Provide either body or bodyFile.');
  }
  const title = noteText(request.title, 'title', 20);
  if (/[\n\t]/u.test(title)) throw invalid('title', 'Use a single line for the title.');
  const body = noteText(Object.hasOwn(request, 'body')
    ? request.body
    : await readText(localPath(request.bodyFile, base, 'bodyFile'), 'bodyFile'), 'body', 1000);
  const tags = tagsFrom(Object.hasOwn(request, 'tags') ? request.tags : []);
  if (!Array.isArray(request.images) || request.images.length === 0 || request.images.length > 18) {
    throw invalid('images', 'Provide 1–18 local JPEG or PNG files in the desired order.');
  }

  const images = [];
  const imageHashes = [];
  for (const [index, path] of request.images.entries()) {
    const field = 'images[' + index + ']';
    const source = localPath(path, base, field);
    const suffix = extname(source).toLowerCase();
    if (!['.png', '.jpg', '.jpeg'].includes(suffix)) throw invalid(field, 'Use JPEG or PNG.');
    const bytes = await readBounded(source, MAX_IMAGE_BYTES, field);
    const signature = suffix === '.png' ? PNG_SIGNATURE : Buffer.from([255, 216, 255]);
    if (bytes.length <= signature.length || !bytes.subarray(0, signature.length).equals(signature)) {
      throw invalid(field, 'The file content does not match its image extension.');
    }
    imageHashes.push(createHash('sha256').update(bytes).digest('hex'));
    if (stagingDir) {
      const staged = join(stagingDir, String(index + 1) + suffix);
      await writeFile(staged, bytes, { flag: 'wx', mode: 0o600 });
      images.push(staged);
    }
  }
  const fingerprint = createHash('sha256')
    .update(JSON.stringify(['xhs-image-v1', title, body, tags.map((tag) => tag.toLowerCase()), imageHashes]))
    .digest('hex');
  return {
    title, body, tags, images, fingerprint,
    summary: { titleLength: title.length, bodyLength: body.length, imageCount: imageHashes.length, tagCount: tags.length },
  };
}
