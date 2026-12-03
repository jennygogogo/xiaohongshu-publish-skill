# CLI 和跨 Skill 接入 · CLI and Skill integration

Use the installed skill's absolute script path. The input path is resolved from the caller’s working directory. Paths inside the JSON file are relative to that file unless absolute.

```bash
node "<skill-dir>/scripts/xhs.mjs" login
node "<skill-dir>/scripts/xhs.mjs" prepare --input "/path/to/note.json" --dry-run
node "<skill-dir>/scripts/xhs.mjs" prepare --input "/path/to/note.json"
node "<skill-dir>/scripts/xhs.mjs" prepare --input "/path/to/note.json" --review
```

`login` checks the dedicated Chromium profile and waits up to 300 seconds for manual QR login. `--wait-seconds` accepts 1–900. Use the same `--data-dir PATH` on both commands to opt into a separate local profile and attempt history. Choose a private directory outside your repository. Close any existing dedicated browser window before starting another live command.

## 输入 · Input

```json
{
  "title": "两张卡片整理阅读笔记",
  "body": "第一段。\n\n第二段。",
  "images": ["images/card-01.png", "images/card-02.jpg"],
  "tags": ["阅读笔记", "学习方法"]
}
```

| Field | Contract |
| --- | --- |
| `title` | Required single line, 1–20 UTF-16 units after trimming. |
| `body` / `bodyFile` | Provide exactly one. Body is plain text, 1–1000 UTF-16 units after trimming. `bodyFile` points to a UTF-8 text file. CRLF is accepted. Interior lines are retained in the input. The editor can normalize their display. |
| `images` | Required. One to 18 local PNG/JPEG files, up to 20 MiB each, in the desired order. Dry-run checks readability, size and format signature. The platform can have additional image requirements. |
| `tags` | Optional. Up to 10 names, up to 32 UTF-16 units each. A leading `#` is accepted and duplicates are collapsed in input order. Use this array for official selectable topics. Text hashtags in `body` are plain body text. If the exact topic or its inserted token cannot be verified, the task stops at that tag and keeps the editor for review. |

The request JSON and any body text file can each be up to 256 KiB. Use only the documented keys. The CLI does not interpret Markdown formatting or shell syntax.

## 输出 · Output

Each execution emits one JSON object on stdout. A login prompt can appear on stderr. `--help` prints help text. Check `status`, `draft.state` and the process exit code.

```json
{
  "schemaVersion": 1,
  "ok": true,
  "status": "review_required",
  "fingerprint": "…",
  "browserOpen": true,
  "editorOpen": true,
  "draft": { "state": "unavailable", "reason": "no_visible_save_control" },
  "summary": {
    "titleLength": 10,
    "bodyLength": 43,
    "imageCount": 2,
    "tagCount": 2,
    "imagesVerified": 2,
    "textVerified": true,
    "topicsVerified": 2
  },
  "error": null,
  "prior": null
}
```

| `status` | Meaning | Exit |
| --- | --- | --- |
| `dry_run` | Local validation and fingerprint only. The summary contains input counts. | 0 |
| `login_ready` | Creator editor access confirmed and profile flushed. | 0 |
| `draft_saved` | The app exposed a fresh, draft-specific success message after clicking the draft control. | 0 |
| `review_required` | The requested fields were filled and the run handed control to the user. Check browser and draft fields. | 0 |
| `failed` | Automatic progress stopped. If `editorOpen` is true, continue in the current editor. | 1, or 2 for invalid arguments or input |

`draft.state` is `not_attempted`, `unavailable`, `unverified` or `saved`. `unavailable` covers situations such as missing, ambiguous, disabled or obscured save controls. `unverified` means a save was attempted without enough evidence to confirm it. The browser can still be open without the editor after a navigation. Only `saved` should advance an integration that requires confirmed draft storage. A `summary` after a live attempt reports observed previews, text and topic counts. Optional failure details use zero-based `imageIndex` and `topicIndex`. The result never contains the note text, image data, cookies or account identifiers.

Common `error.code` values include `SETUP_REQUIRED`, `LOGIN_REQUIRED`, `LOGIN_TIMEOUT`, `PROFILE_IN_USE`, `EDITOR_NOT_EMPTY`, `UPLOAD_CONTROL_UNAVAILABLE`, `UPLOAD_UNCONFIRMED`, `TOPIC_UNCONFIRMED`, `CONTENT_UNCONFIRMED`, `DRAFT_SAVE_FAILED`, `VERIFICATION_REQUIRED`, `PLATFORM_RESTRICTED` and `DUPLICATE_ATTEMPT`. The latter includes `prior` with the recorded status when available. Treat an unfamiliar error as a stop.

## 人工交接 · Handoff

- With `editorOpen: true`, read the title, body, previews and topics in the visible Chromium window. Use the creator page’s own draft action if manual saving is needed. Review the draft box if a save was unverified. Closing an unsaved editor can lose unsaved edits or trigger Xiaohongshu's own draft behavior.
- The attempt history uses the normalized title, body, ordered image bytes and topics. An interrupted upload can still create a platform draft. Before a deliberate retry of identical content, the operator should inspect the editor and platform draft/published lists. Once it is clear there is nothing to resume, close the editor and move `attempts/<fingerprint>.json` out of the local state directory. Keep both the history and browser profile private.
- Run a live command only when the user wants those assets sent to the creator platform. The CLI hands final publication to the user’s own click in the creator page.

## 本地状态 · Local state

Defaults are `~/Library/Application Support/xiaohongshu-publish-skill` on macOS, `%LOCALAPPDATA%\xiaohongshu-publish-skill` on Windows and `$XDG_STATE_HOME/xiaohongshu-publish-skill` (or `~/.local/state/xiaohongshu-publish-skill`) on Linux. The `chromium/` profile contains the session. The `attempts/` directory contains local results keyed by content fingerprint. For logout, use the account’s logout action in the dedicated browser. Keep this project’s sample assets and your own private input and runtime files in separate directories.
