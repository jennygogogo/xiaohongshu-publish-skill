# 竞品调研与 MVP 方案

调研日期为 2026 年 12 月 3 日。核对了公开 README、浅克隆源码与 GitHub Issue / PR。下表中的平台能力来自项目文档、实现或维护者自测。公开反馈是具体报告，不能用于估计失败率。带提交号的链接固定了代码快照。

## 竞品

| 项目及许可 | 技术方案与安装成本 | 功能及草稿证据 | 用户反馈与取舍 |
| --- | --- | --- | --- |
| [xpzouying/xiaohongshu-mcp](https://github.com/xpzouying/xiaohongshu-mcp/tree/795641f) · Apache-2.0 | Go + Rod（Chromium），单机二进制、Docker 或源码部署，另配置 MCP 客户端。登录工具扫码后保存本地会话。 | 图文、视频、定时、查询和互动。主 MCP 的图文工具面向直接发布，未找到面向调用方的存草稿工具。用户曾报告失败后平台自行创建了一条草稿，说明重复执行前需要查账。 | Issue 中有上传等待、创作中心登录态误判和安全验证报告。功能覆盖宽，已经运行该 MCP 的用户可继续使用。作为草稿优先 CLI 的硬依赖会增加部署步骤。[草稿副作用及上传超时 #780](https://github.com/xpzouying/xiaohongshu-mcp/issues/780) · [Windows 发布超时 #875](https://github.com/xpzouying/xiaohongshu-mcp/issues/875) · [登录判断 #921](https://github.com/xpzouying/xiaohongshu-mcp/issues/921) |
| [white0dew/XiaohongshuSkills](https://github.com/white0dew/XiaohongshuSkills/tree/952e860) · MIT | Python 3.10+、Chrome、pip 依赖，使用 CDP 和专用 Chrome profile。README 的实测平台为 Windows。 | 图文、视频、标签、定时、多账号、搜索和互动。支持从文件读取及 `--preview` 留页，默认发布流程会提交。未在该版本找到可验证保存结果的草稿接口。 | 有用户报告找不到发布按钮。可见预览已能满足一部分诉求。作为默认后端仍需要包装层收窄动作和规范结果。[发布按钮 #30](https://github.com/white0dew/XiaohongshuSkills/issues/30) |
| [chang-zy/xiaohongshu-skill](https://github.com/chang-zy/xiaohongshu-skill/tree/8404b73) · MIT | Python 3.11+、uv、Chrome、手动加载 Bridge 扩展。Skill 路由到登录、调研、发布等子技能。 | 图文、视频、长文及互动。填写与发布分步，具备准确话题选择和正式节点读回。源码的 `save-draft` 点击「暂存离开」后等待两秒即报成功。 | 维护者公开了话题误选复现及修复。仓库已于 2026 年 11 月 22 日归档，公开 Issue 样本很少。[话题修复 PR #1](https://github.com/chang-zy/xiaohongshu-skill/pull/1) · [归档状态](https://github.com/chang-zy/xiaohongshu-skill) |
| [AnziBai/codex-skills（filler）](https://github.com/AnziBai/codex-skills/tree/ddfcf9d/skills/filler) · 未找到许可证 | PowerShell + Node + Playwright、专用 profile、工作目录、manifest 和执行计划，面向团队多平台流程。 | 小红书、抖音、视频号，支持多图、合集、声明等。即时链路优先存草稿，定时有独立确认分支。共用草稿检查把可见「草稿箱」文字也纳入成功条件。 | 维护者实测记录了 profile 启动和定时行为问题。适合已经使用其工作目录约定的团队。本项目没有采用其源码。[实测与 profile 反馈 #1](https://github.com/AnziBai/codex-skills/issues/1) · [草稿验证源码](https://github.com/AnziBai/codex-skills/blob/ddfcf9d/skills/filler/draft-fill/src/platforms/common.mjs) |
| [iamzifei/red-publisher-skill](https://github.com/iamzifei/red-publisher-skill/tree/f4454b7) · MIT | Chrome 调试端口 + agent-browser。README macOS 流程另列 Python 和依赖。 | 专注图文，支持 Markdown 解析、复用登录和默认草稿分支。发布和草稿依赖 Agent 在所连接的浏览器上操作。 | 未找到足够的独立用户反馈来判断草稿故障率。新手说明值得参考，已经配置 agent-browser 的用户可直接比较。[项目说明](https://github.com/iamzifei/red-publisher-skill) |
| [jiaotangbuding177/xiaohongshu-publisher](https://github.com/jiaotangbuding177/xiaohongshu-publisher/tree/0ea0b93) · MIT | Python + OpenClaw 浏览器工具，上传经过本机 HTTP 服务。 | 有 `--draft` 与 `--publish`，脚本默认发布。保存和发布适配了组件的 closed shadow DOM，草稿证据包含通用文字及路由。 | 公开反馈有限，维护者在源码中记录了私有组件的实测。若当前账号只能看到该版组件，人工保存是更少依赖的交接路径。[草稿实现](https://github.com/jiaotangbuding177/xiaohongshu-publisher/blob/0ea0b93/scripts/xhs_publish.py) |
| [bin0o0o0/social_media_pubulish_MCP](https://github.com/bin0o0o0/social_media_pubulish_MCP/tree/905947e) · 未找到许可证 | Node/TypeScript + Playwright，本地 MCP 和 Skill 都要安装。 | 多平台，明确提供小红书图文存草稿，标签按正文文本拼接。小红书适配器调用组件内部的 `_onSave`，以调用结果作为完成依据。 | 有仓库提供的使用说明，独立反馈有限。作为通用发布 Skill 的依赖会再加一层 MCP。[小红书适配器](https://github.com/bin0o0o0/social_media_pubulish_MCP/blob/905947e/src/platforms/xiaohongshu.ts) |
| [tensorslab/xhs-skills](https://github.com/tensorslab/xhs-skills/tree/cb5ce71) · MIT | 图文生产技能集，发布侧使用 Playwright/CDP 连接 Chrome。 | 侧重从插画、卡片生产到发布，作者记录了 closed shadow DOM 导致角色或文本定位器无法点击发布按钮。 | 该记录解释了为何可见文本定位也可能在平台页失效。公开反馈不足以评价稳定性。[发布技能](https://github.com/tensorslab/xhs-skills/tree/cb5ce71/skills/xhs-publisher) |

也考虑了主 MCP 推荐的 [x-mcp 浏览器插件](https://github.com/xpzouying/x-mcp)。当前公开仓库信息不足以确认可独立复用的草稿 CLI、结果协议和去重边界。

创作中心的 Builder Hub 提供小工具上传和笔记挂载。小工具容器文档描述了在客户端内使用的发笔记能力。这个入口可以用于产品分发，暂无公开资料显示它提供从本机接收素材并保存网页图文草稿的通用 CLI。[小工具入口](https://fe-video-qc.xhscdn.com/fe-platform-file/104101b8322bpulog7u06f48k3g2740000000016rhrpc6) · [容器能力清单](https://miniapp-sandbox.xiaohongshu.com/minitool/doc)

## 决策

- **底层复用 Playwright。** 这个细分场景已有可行的浏览器操作。新项目的价值在于把「上游有素材 → 验证 → 上传 → 草稿或人工接手」做成一个输入文件、一条命令和一个可判断的结果。采用 Node.js 22+、单个运行时依赖 Playwright 自带 Chromium 和以上游经验为依据的页面定位。源码独立实现，未复制竞品代码。Playwright 依赖保留其上游许可证。[Playwright 持久化上下文](https://playwright.dev/docs/api/class-browsertype#browser-type-launch-persistent-context)
- **入口只接受本地素材。** UTF-8 JSON 包含 `title`、`body`（或 `bodyFile`）、有序 `images`、`tags`。干跑只校验、读取素材及计算指纹。浏览器逐阶段检查登录、风控、图片预览、正文、标题及正式话题节点，并在提示异常时结束自动化。
- **保存与确认分开。** 默认尝试唯一、可见、可操作的具名草稿按钮。只有出现新的、明确的草稿成功提示才报告保存。不可达、含糊或未确认时把窗口交给创作者。普通「草稿箱」入口、老提示和点击返回值都不足以确认保存。正式发布由用户在审核后的浏览器页面亲手点击。
- **状态留在本机。** 专用 Chromium profile 复用扫码登录。每一组规范化文字、标签和有序图片字节有一个指纹，第一次上传前以独占文件创建占位。上传后失败或进程中断仍挡住同素材的再次自动执行。去重范围是同一个本地数据目录的相同输入。
- **保留窗口但立即交接。** CLI 接收浏览器进程的最终 JSON 后退出。需要审核时，该进程保留窗口到用户关闭。无需常驻 MCP、调试端口或浏览器扩展。浏览器测试使用可复现的本地创作页，生产适配仍需用用户自行扫码的测试账号验证。
- **按 Agent Skills 标准分发。** 根目录包含 `SKILL.md` 和相对脚本入口。Codex、Claude Code 和其他能在桌面本机执行 Node 的兼容 Agent 可调用相同 CLI。[Agent Skills 规范](https://agentskills.io/specification) · [Codex 技能目录](https://learn.chatgpt.com/docs/build-skills) · [Claude Code 技能目录](https://code.claude.com/docs/en/skills)

是否比既有方案可靠仍需在真实账号、不同创作中心界面持续验证。MVP 收窄了安装路径，并让上游能区分已保存、等待人工和失败状态。
