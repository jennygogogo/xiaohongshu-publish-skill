# xiaohongshu-publish-skill

[English](README.en.md)

**把 AI 生成的图文填进小红书创作中心，优先存草稿。** 一份 JSON 就能从 Codex、Claude Code、命令行或上游 Skill 传入标题、正文、有序配图和话题。填完即可人工审核，正式发布由创作者在网页上操作。

![真实创作中心中续填样例，随后从草稿箱重新打开](docs/demo.gif)

演示使用实际测试中的同一条样例草稿。另有可离线复现的 [程序自动存草稿演示](docs/demo-offline.gif)。

## 快速开始

准备 Node.js 22 或更新版本、有图形界面的本机环境及小红书账号。下载并解压此仓库后，在项目目录运行以下命令。

```bash
npm run setup
node scripts/xhs.mjs prepare --input examples/note.json --dry-run
node scripts/xhs.mjs login
```

首次打开独立 Chromium 窗口，用小红书 App 扫码。看到 `login_ready` 后，把示例 JSON 复制到你自己的素材目录，编辑内容和文件名，然后运行下方命令。[示例 JSON](examples/note.json)

```bash
node scripts/xhs.mjs prepare --input "/素材目录/note.json"
```

`draft_saved` 表示收到明确的保存反馈。`review_required` 表示移交审核。创作中心可能把「暂存离开」放在浏览器自动化无法安全定位的组件里，此时用保留的窗口确认内容，再自行暂存。指定 `--review` 可以只填表。

## 安装到 Codex 或 Claude Code

在**你希望启用 Skill 的工作目录**运行以下命令。把路径换成解压后的仓库目录。命令会安装依赖并链接 Skill 到项目目录。

```bash
npm --prefix "/路径/xiaohongshu-publish-skill" run setup -- --agent both
```

只安装一个客户端时用 `--agent codex` 或 `--agent claude`。已有同名安装时，安装器会保留原链接或目录。其他 Agent Skills 客户端可以将整个 Skill 目录放到各自的技能路径，并运行 `npm run setup`。在客户端打开项目后，可以直接用自然语言调用。

> 用 xiaohongshu-publish-skill 读取「阅读笔记.json」，把两张图按文件中的顺序填到小红书，试存草稿。

> 把这篇笔记填进小红书，让我先核对预览和正式话题。只填表。

> 只检查这份小红书素材能不能用，跑一次 dry-run。

## 接入其他 Skill

上游只需写出 `title`、`body` 或 `bodyFile`、`images` 和 `tags`，再调用同一个 `prepare --input …`。解析 stdout 的单个 JSON 对象，按 `draft.state` 判断是否已存草稿。相同素材在同一资料目录再次执行时会被本地去重。访问受限、登录失效或话题未核验时，程序会返回错误原因供人工处理。[输入、返回值与人工接手](references/cli.md)

扫码会话保存在本机的专用 Chromium 资料目录。实现只依赖 Playwright，覆盖创作中心的图文编辑器，验证码或风控出现时会停止。运行 `npm test` 可验证本地逻辑和 Playwright 模拟页。[测试记录](docs/verification.md) · [竞品调研](docs/research-and-design.zh-CN.md) · [贡献指南](CONTRIBUTING.md) · [MIT 许可证](LICENSE)
