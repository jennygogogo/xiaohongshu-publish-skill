<img src="docs/logo.svg" width="52" height="52" alt="Xiaohongshu Publish Skill 标志">

# Xiaohongshu Publish Skill

**让 AI 生成的图文，直接进入小红书创作中心。**

把写好的文案和本地配图交给 Skill，省下反复复制粘贴和逐张上传。它会填好标题、正文和话题，优先尝试保存草稿。保存无法确认时，会把编辑页留给你审核。最后由你在网页点击「发布」。

**[安装到 Codex 或 Claude Code](#安装到-codex-或-claude-code)** · [Playwright](https://playwright.dev/) · [MIT](LICENSE) · [简体中文](README.md) · [English](README.en.md)

**在 Codex 中说一句话**

> 把刚刚生成的文案和图片上传到小红书，不要发布。

## 真实演示

![真实小红书创作中心实录。沿用一条草稿补齐图片和文字，最后从草稿箱重新打开核对](docs/demo.gif)

实录展示了如何续填同一条网页草稿，并重新打开核对两张图片、正文和两个正式话题。该账号的草稿由小红书自动保存。程序点击「存草稿」并收到确认的流程有独立的离线演示。[测试记录](docs/verification.md) · [离线自动存草稿演示](docs/demo-offline.gif)

## 功能特点

- **用自然语言交接素材。** 支持 Codex 和 Claude Code，也可独立在命令行运行。
- **一次填好图文。** 按素材顺序上传图片，并填写标题、正文及小红书正式话题。
- **优先尝试存草稿。** 保存无法核实时保留编辑页，由你审核并决定是否发布。
- **在本机运行。** 扫码会话保存在独立 Chromium 资料目录。遇到验证码或平台限制时停止。
- **接入其他 Skill。** 上游通过 JSON 传递素材和读取结果，内容生成工具可沿用原来的工作方式。
- **上传前检查。** Dry run 先校验本地素材。同一资料目录中的相同内容会触发去重保护。

## 安装到 Codex 或 Claude Code

准备 **Node.js 22+**、有图形界面的本机环境和小红书账号。把解压后的 `xiaohongshu-publish-skill` 文件夹放进你平时生成内容的项目目录，然后在**该项目目录**运行一条命令。

```bash
npm --prefix "./xiaohongshu-publish-skill" run setup -- --agent both
```

这条命令会安装依赖和 Chromium，并在当前项目里为两个客户端启用 Skill。只用一个客户端时，把 `both` 换成 `codex` 或 `claude`。源码也可以放在别处，只需把 `--prefix` 后面的路径换成实际位置。

在客户端打开同一个项目，发送上方的示例。首次使用时，在弹出的独立 Chromium 窗口用小红书 App 扫码。

<details>
<summary>通过 Git 获取源码</summary>

在 GitHub 仓库的 **Code → HTTPS** 菜单复制地址，用它替换下方的 `REPOSITORY_URL`。在你的项目目录执行克隆命令，再运行上面的安装命令。

```bash
git clone "REPOSITORY_URL" xiaohongshu-publish-skill
```

</details>

## CLI 快速开始

在源码目录安装依赖并用示例做一次本地检查。Dry run 不打开浏览器，也不上传素材。

```bash
npm run setup
node scripts/xhs.mjs prepare --input examples/note.json --dry-run
```

正式试填前先扫码登录。把示例 JSON 复制到你的素材目录，修改内容及图片路径，再把命令中的路径换成你的文件。[示例 JSON](examples/note.json)

```bash
node scripts/xhs.mjs login
node scripts/xhs.mjs prepare --input "/素材目录/note.json"
```

加 `--review` 可只填编辑页，留待你手动审核。CLI 的 `draft_saved` 表示收到明确的保存反馈，`review_required` 表示需要人工接手。

## 接入其他 Skill

写文案、生成图片和把文章排成贴图的工具，都可以把素材交给同一个小红书发布 Skill。

```mermaid
flowchart TD
    A["文章转贴图"] --> I["统一 JSON 输入<br/>标题 · 正文<br/>有序图片 · 话题"]
    B["AI 图片生成"] --> I
    C["文案生成"] --> I
    I --> S["Xiaohongshu Publish Skill<br/>登录 · 上传<br/>填写 · 尝试保存"]
    S --> D["已确认的草稿"]
    S --> R["保留编辑页"]
    D --> H["创作者审核<br/>在网页发布"]
    R --> H
    classDef contract fill:#e6f4f0,stroke:#588f83,color:#17493f
    classDef skill fill:#145849,stroke:#145849,color:#ffffff
    class I,D,R contract
    class S skill
```

上游将 `title`、`body` 或 `bodyFile`、`images` 和可选 `tags` 写入 JSON，再调用 `prepare --input`。读取标准输出的单个 JSON 对象。只有 `draft.state` 为 `saved` 时，才能把结果当作已确认的草稿。[输入格式、返回值与错误码](references/cli.md)

## 已知限制

- 目前只支持网页创作中心的图文笔记，图片使用本地 JPEG 或 PNG。
- 部分创作中心界面把「暂存离开」放在 Playwright 无法可靠定位的组件中。遇到这种情况会保留编辑页，可在网页中手动暂存。草稿状态以保存反馈或草稿箱复核为准。
- 真实账号与一键安装验证在 macOS 完成。Windows、Linux 和其他账号界面仍待实测。

## 测试、安全与贡献

运行 `npm test` 可复现 21 项本地测试，包括有序上传、去重、草稿确认与风控停止。真实账号与离线测试的证据已分别记录。[测试记录](docs/verification.md)

扫码凭证保留在本机。反馈问题时请使用脱敏截图和样例素材。[贡献指南](CONTRIBUTING.md) · [竞品调研](docs/research-and-design.zh-CN.md) · [MIT 许可证](LICENSE)
