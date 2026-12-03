# xiaohongshu-publish-skill

[简体中文](README.md)

**Take a finished image note to the Xiaohongshu Creator Center.** One JSON file carries the title, body, ordered local images and topics from your CLI, Codex, Claude Code or another skill. The tool tries to save a draft, then hands control to the creator for review and manual publication.

![The same sample draft was completed and reopened in the live Creator Center](docs/demo.gif)

The GIF shows clips from the live verification. A separate demo captures the [automated draft-save flow on the offline fixture](docs/demo-offline.gif).

## Quick start

Use Node.js 22 or newer, a local graphical desktop and a Xiaohongshu account. Download and extract the repository, then run these commands from its directory.

```bash
npm run setup
node scripts/xhs.mjs prepare --input examples/note.json --dry-run
node scripts/xhs.mjs login
```

Scan the QR code in the dedicated Chromium window using the Xiaohongshu app. Once the CLI returns `login_ready`, copy the sample JSON to your asset directory. Update the content and filenames before running the next command. [Sample JSON](examples/note.json)

```bash
node scripts/xhs.mjs prepare --input "/path/to/note.json"
```

`draft_saved` means the creator page showed a draft-specific save acknowledgement. `review_required` hands off to you. Some versions hide the draft action behind a component browser automation cannot safely identify. In that case, confirm the content in the open window and use the page’s own draft control. To fill the editor for review only, add `--review`.

## Install for Codex and Claude Code

From **the project where you want to use the skill**, point this command to the extracted directory. It installs the runtime and links the skill into your project.

```bash
npm --prefix "/path/to/xiaohongshu-publish-skill" run setup -- --agent both
```

Use `--agent codex` or `--agent claude` for one client. The installer preserves existing entries. For other Agent Skills clients, place the complete directory in the client's skill path and run `npm run setup`. Open your project in the client and ask in natural language.

> Use xiaohongshu-publish-skill to load reading-note.json, upload the two pictures in order, and try to save a draft.

> Fill the Xiaohongshu editor so I can check the preview and topics first. Leave the editor open for review.

> Dry-run these Xiaohongshu assets and report whether they are ready to upload.

## Call from another skill

Write the `title`, `body` or `bodyFile`, `images` and `tags` to a JSON file, then call `prepare --input …`. Read the single JSON object on stdout and check `draft.state` before treating a draft as saved. The local attempt record blocks repeats of identical content in the same data directory. Errors report the stage that stopped. [CLI and integration contract](references/cli.md)

The Chromium session stays in a dedicated local profile. Playwright is the only runtime dependency. This version covers image notes and stops on verification or account restrictions. Run `npm test` for the local and Playwright fixture tests. [Verification](docs/verification.md) · [Research and design (Chinese)](docs/research-and-design.zh-CN.md) · [Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)
