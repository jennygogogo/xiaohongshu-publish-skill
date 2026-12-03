---
name: xiaohongshu-publish-skill
description: Prepare a Xiaohongshu (小红书 / RedNote) image note in the local Creator Center from a title, body, image files and topics. Use when a user asks to upload an existing 图文笔记, create a draft, or fill the creator editor for review.
license: MIT
---

# Xiaohongshu 图文草稿

Use the path of this skill directory when invoking its scripts. Use Node.js 22+ and run browser commands on the creator's desktop.

1. Create a UTF-8 JSON file in the user's workspace with `title`, `body` or `bodyFile`, an ordered `images` array of local JPEG/PNG paths, and optional `tags`. Resolve relative paths from the JSON file. See the [CLI contract](references/cli.md) for the schema and result codes.
2. If requested to validate only, run `node "<skill-dir>/scripts/xhs.mjs" prepare --input "<note.json>" --dry-run`. To prepare a note, omit `--dry-run`. Add `--review` if the user wants the editor filled without an automatic draft-save attempt.
3. On `SETUP_REQUIRED`, run `npm --prefix "<skill-dir>" run setup` to install dependencies. On `LOGIN_REQUIRED`, run the script with `login` and let the user scan the QR code in the local window. After `login_ready`, retry the requested preparation once.
4. Treat only `draft.state == "saved"` as a verified draft save. On `review_required`, tell the user whether the editor is open and how to inspect or save it. If `error` is present, report its code, what was verified and whether the window is still available.
5. Stop on verification, platform restrictions, or an ambiguous previous attempt. For `DUPLICATE_ATTEMPT`, check the original editor or Creator Center drafts and published notes with the user before considering any retry. Keep the local attempt record in place while the outcome is uncertain.

Leave the final Publish action to the user in the reviewed browser window. Keep credentials, QR codes, and account data local.
