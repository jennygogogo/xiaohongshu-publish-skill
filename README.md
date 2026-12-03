<img src="docs/logo.svg" width="52" height="52" alt="小红书图文发布 Skill 标志">

# 小红书图文发布 Skill

文案和配图准备好后，可以让 Codex 或 Claude Code 帮你填进小红书创作中心。图片按顺序上传，标题、正文和话题一起填。填完先试存草稿，没确认存好就留着编辑页。你看过之后，再在网页上点「发布」。

[安装](#安装) · [命令行用法](#命令行用法) · [接入其他 Skill](#接入其他-skill)

> 把刚才写的文案和配图传到小红书，先存个草稿，别发。

![在小红书创作中心补图、填文案，再从草稿箱打开同一条笔记](docs/demo.gif)

图里是同一条样例草稿。补完图片和文案后，又从草稿箱打开核对了一遍。这条草稿是小红书自动保存的。

## 安装

在本机装好 Node.js 22 或更新版本。把解压后的 `xiaohongshu-publish-skill` 文件夹放进你的内容项目，在项目目录运行下面这条命令。

```bash
npm --prefix "./xiaohongshu-publish-skill" run setup -- --agent both
```

命令会给当前项目装好 Chromium 和 Skill。只用一个客户端时，把 `both` 换成 `codex` 或 `claude`。

在 Codex 或 Claude Code 里打开同一个项目，就可以把文案和配图交给它。第一次使用时，在弹出的窗口里用小红书 App 扫码。

<details>
<summary>用 Git 下载</summary>

从 GitHub 仓库的 **Code → HTTPS** 复制地址，替换下面的「仓库地址」。克隆到你的项目目录后，再运行上面的安装命令。

```bash
git clone "仓库地址" xiaohongshu-publish-skill
```

</details>

## 命令行用法

在 Skill 的源码目录运行。先用附带的样例检查输入。

```bash
npm run setup
node scripts/xhs.mjs prepare --input examples/note.json --dry-run
```

把示例 JSON 复制到你的素材目录，改好文案和图片路径。登录后，把第二条命令里的路径换成你的文件。[示例 JSON](examples/note.json)

```bash
node scripts/xhs.mjs login
node scripts/xhs.mjs prepare --input "/素材目录/note.json"
```

加 `--review` 可以只填表。返回 `draft_saved` 表示已确认存好草稿，返回 `review_required` 表示需要你接手。

## 接入其他 Skill

写文案、生成图片或把文章排成贴图之后，其他 Skill 可以把准备好的素材交过来。

```mermaid
flowchart TD
    A["文章转贴图"] --> I["JSON 文件<br/>标题 · 正文<br/>有序图片 · 话题"]
    B["生成配图"] --> I
    C["写文案"] --> I
    I --> S["小红书图文发布<br/>上传图片 · 填写文案<br/>尝试存草稿"]
    S --> D["存好草稿"]
    S --> R["留在编辑页"]
    D --> H["你审核后<br/>在网页发布"]
    R --> H
    classDef contract fill:#e6f4f0,stroke:#588f83,color:#17493f
    classDef skill fill:#145849,stroke:#145849,color:#ffffff
    class I,D,R contract
    class S skill
```

把 `title`、`body` 或 `bodyFile`、`images` 和可选的 `tags` 写进 JSON，再调用 `prepare --input`。读标准输出里的 JSON，用 `draft.state` 判断结果。值为 `saved` 表示已确认存好草稿。[命令行参数和返回值](references/cli.md)
