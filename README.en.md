<img src="docs/logo.svg" width="52" height="52" alt="Xiaohongshu Publish Skill logo">

# Xiaohongshu Publish Skill

**From AI-generated content to Xiaohongshu drafts.**

Hand over your finished copy and local images. The skill uploads the images in order and fills in the title, body and topics, saving you the copy-paste and one-by-one uploads. It tries to save a draft and keeps the editor open when it cannot confirm a save. You review the note and click Publish yourself.

**[Install for Codex or Claude Code](#install-for-codex-or-claude-code)** · [Playwright](https://playwright.dev/) · [MIT](LICENSE) · [简体中文](README.md) · [English](README.en.md)

**Ask Codex in one sentence**

> Upload the copy and images we just made to Xiaohongshu. Leave the note unpublished.

## Live demo

![Live Xiaohongshu Creator Center clips showing a sample draft completed and reopened](docs/demo.gif)

The demo shows one live draft being completed, reopened and checked for two images, body text and two platform topics. Xiaohongshu auto-saved it on the test account. A separate offline demo shows the skill clicking Save Draft and verifying the acknowledgement. [Verification notes](docs/verification.md#english-summary) · [Offline save demo](docs/demo-offline.gif)

## Features

- **Hand over assets in natural language.** Use Codex, Claude Code or the standalone CLI.
- **Fill the note in one pass.** Upload ordered local images and fill the title, body and Xiaohongshu topics.
- **Try a draft first.** If the save cannot be verified, review the open editor and decide when to publish.
- **Run locally.** A dedicated Chromium profile stores the sign-in session. The skill stops on verification prompts or platform restrictions.
- **Connect to other skills.** Pass assets and read results through one JSON contract.
- **Check before uploading.** Dry run validates local assets. The same profile directory keeps a record to block identical retry attempts.

## Install for Codex or Claude Code

Use **Node.js 22+**, a local graphical desktop and a Xiaohongshu account. Put the extracted `xiaohongshu-publish-skill` folder inside the project where you create your content. Run this command from **that project directory**.

```bash
npm --prefix "./xiaohongshu-publish-skill" run setup -- --agent both
```

This installs the dependencies and Chromium and links the skill for both clients in your project. Replace `both` with `codex` or `claude` to install for one client. If the source is somewhere else, pass its path to `--prefix`.

Open the same project in your client and try the example above. On first use, scan the QR code with the Xiaohongshu app in the dedicated Chromium window.

<details>
<summary>Get the source with Git</summary>

On the GitHub repository page, copy the address under **Code → HTTPS** and replace `REPOSITORY_URL` below. Run the clone command in your content project, then run the installation command above.

```bash
git clone "REPOSITORY_URL" xiaohongshu-publish-skill
```

</details>

## CLI quick start

From the source directory, install the runtime and validate the sample. Dry run checks the files locally before opening a browser or uploading anything.

```bash
npm run setup
node scripts/xhs.mjs prepare --input examples/note.json --dry-run
```

Scan the QR code on first login. Copy the sample JSON to your asset directory, update its content and image paths, and use its path in the next command. [Sample JSON](examples/note.json)

```bash
node scripts/xhs.mjs login
node scripts/xhs.mjs prepare --input "/path/to/note.json"
```

Add `--review` to fill the editor for manual review. The CLI reports `draft_saved` after a confirmed save or `review_required` when it hands off the editor.

## Integrate with other skills

Copywriting, image generation and article-to-card tools can all pass their finished assets to the same Xiaohongshu skill.

```mermaid
flowchart TD
    A["Article-to-card tool"] --> I["JSON input<br/>Title · Body<br/>Ordered images · Topics"]
    B["AI image generator"] --> I
    C["Copywriting tool"] --> I
    I --> S["Xiaohongshu Publish Skill<br/>Sign in · Upload<br/>Fill · Try to save"]
    S --> D["Confirmed draft"]
    S --> R["Editor left open"]
    D --> H["Creator reviews<br/>and publishes"]
    R --> H
    classDef contract fill:#e6f4f0,stroke:#588f83,color:#17493f
    classDef skill fill:#145849,stroke:#145849,color:#ffffff
    class I,D,R contract
    class S skill
```

Write the `title`, `body` or `bodyFile`, `images` and optional `tags` to JSON, then invoke `prepare --input`. Read the single JSON object on stdout and check for `draft.state == "saved"` before treating the draft as confirmed. [Input, output and error codes](references/cli.md)

## Known limits

- The skill covers image notes in the web Creator Center using local JPEG or PNG files.
- Some Creator Center layouts put the draft button in a component Playwright cannot reliably reach. The skill leaves the editor open so you can save it yourself. Confirm the save through the page's acknowledgement or by reopening the draft.
- The live and installer checks ran on macOS. Windows, Linux and other account layouts are still unverified.

## Testing, security and contributions

Run `npm test` for 21 local tests covering image order, duplicate handling, draft confirmation and stopping on restrictions. See the verification notes for the live-account and offline results. [Verification notes](docs/verification.md#english-summary)

Sign-in credentials stay on your machine. Share redacted screenshots and sample assets when reporting an issue. [Contributing](CONTRIBUTING.md) · [Research and design (Chinese)](docs/research-and-design.zh-CN.md) · [MIT license](LICENSE)
