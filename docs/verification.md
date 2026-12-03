# 测试记录 · Verification

2026 年 12 月 3 日，macOS 15.6 Apple Silicon，Playwright 1.65.2。真实测试使用 Node.js 25.8.1，本地测试也用 Node.js 22.23.5 复跑。

## 真实创作中心

1. 用户在专用 Chromium 首次扫码。CLI 返回 `login_ready`，后续命令使用同一本地资料目录进入图文编辑器。
2. 初次实测上传第一张图片后，旧代码无法区分后续上传和替换图片的控件。它停止并保留页面。创作中心已为该图片自动产生一条草稿。
3. 修复选择器，支持入口的多文件控件，以及编辑器内分别存在添加和替换控件的情况。按缩略图核对原来的草稿，在同一条草稿中用修复后的 Playwright 适配器完成第二张图、标题、两段正文和两个正式话题。
4. 实测账号页面的「暂存离开」在关闭模式的 Shadow DOM 内。可访问性树显示了按钮，Playwright 查不到可以安全点击的页面控件。适配器返回 `draft.state = unavailable` 并交接编辑页。
5. 关闭后独立重新进入草稿箱，只找到一条样例。打开后核验了标题、正文、两张图片和两个正式话题，确认平台保留了完整草稿。相同输入重跑 CLI 返回 `DUPLICATE_ATTEMPT`。

真实测试走通了手动扫码、登录复用、网页填写、保留编辑页、重新打开自动保存的草稿与去重。修复后的新建多图路径在 Chromium 测试页验证；真实复测沿用已有草稿，避免生成重复样例。正式发布未执行。演示只使用生成的示例素材和裁剪过的编辑区截图。[真实测试 GIF](demo.gif)

## 可复现的本地测试

```bash
npm run setup
npm test
node scripts/xhs.mjs prepare --input examples/note.json --dry-run
```

21 项测试覆盖输入文件与哈希、干跑、并发与中断去重、多图顺序、添加与替换控件、标题正文、正式话题、草稿成功证据、保存结果不明、已有内容、登录失效与风控停止。Playwright 的本地测试页不发送小红书请求。测试页同时提供保存和发布按钮，测试检查整个流程的发布点击数为零。[离线自动存草稿 GIF](demo-offline.gif)

安装器在干净项目目录验证了 Codex 与 Claude Code 的 Skill 链接。Skill 的 frontmatter 使用本机校验器验证。实际浏览器验证覆盖上述 macOS 组合。Windows 和 Linux 的运行及不同账号界面仍需验证。Linux 的图形桌面可能需要补齐 Chromium 系统依赖。[Playwright 浏览器要求](https://playwright.dev/docs/browsers)

## English summary

A user approved the live test and scanned the QR code. The dedicated profile was reused. The first run stopped after uploading one image, and Xiaohongshu had already created a draft. After fixing the image-picker selection, the same draft was completed in the live editor and reopened. It contained the expected title, body, two images and two topic tokens. The current account exposed the draft control through a closed Shadow DOM, so the adapter handed off the editor. The CLI rejected a duplicate submission. The complete automated save path was exercised on the offline fixture.
