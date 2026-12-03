# Contributing · 贡献指南

Run `npm run setup` and `npm test` with Node.js 22+. The browser tests serve a synthetic Creator Center page through Playwright. They run without a platform account.

For a platform regression, include your OS, Node version, Playwright version, operation, failure code and the relevant anonymized UI labels. Use synthetic files to reproduce problems. Keep local profiles, cookies, QR codes, usernames, signed URLs, private drafts, screenshots with account details and logs containing those details out of issues and commits.

Keep selectors in `scripts/creator.mjs`. For a new UI variant, verify the normal entry point, error detection and manual handoff. Add a fixture for an observed regression. Changes to draft confirmation should include evidence of a new save acknowledgement, coverage for ambiguous outcomes and a check that the publish action remains manual.

If you test against a real account, use a dedicated profile and obtain the account holder’s approval. A private test draft can already exist after an interrupted upload. Check the platform before repeating the attempt. Include the upstream license and required notices when incorporating external code.

Use the [research notes](docs/research-and-design.zh-CN.md) for upstream references. Contributions are accepted under the repository’s [MIT license](LICENSE).
