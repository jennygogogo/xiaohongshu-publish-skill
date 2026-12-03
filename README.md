<p align="center">
  <img src="docs/logo.svg" width="64" height="64" alt="小红书图文发布 Skill 标志">
</p>

<h1 align="center">小红书图文发布 Skill</h1>

<p align="center"><strong>让 AI 生成的文案和配图，直接进入小红书创作中心。</strong></p>

<p align="center">
  <a href="#安装">安装</a> · <a href="#命令行用法">命令行用法</a> · <a href="#接入其他-skill">接入其他 Skill</a>
</p>

支持 Codex、Claude Code 和命令行调用。自动按顺序上传本地图片，填写标题、正文和话题，省去反复复制文案和逐张上传。填完先尝试保存草稿，没确认存好就留着编辑页。正式发布由你审核决定。

> 把刚才写的文案和配图传到小红书，先存个草稿，别发。

![在小红书创作中心补图、填文案，再从草稿箱打开同一条笔记](docs/demo.gif)

图里是同一条样例草稿。补完图片和文案后，又从草稿箱打开核对了一遍。这条草稿是小红书自动保存的。

## 安装

在本机装好 Node.js 22 或更新版本。仓库公开后，在你的内容项目目录运行下面两条命令。

```bash
git clone https://github.com/jennygogogo/xiaohongshu-publish-skill.git
npm --prefix "./xiaohongshu-publish-skill" run setup -- --agent both
```

上面暂用拟定的 GitHub 地址。已经有源码包的话，把解压后的 `xiaohongshu-publish-skill` 文件夹放进项目目录，直接运行第二条。只用一个客户端时，把 `both` 换成 `codex` 或 `claude`。

在 Codex 或 Claude Code 里打开同一个项目，就可以把文案和配图交给它。第一次使用时，在弹出的窗口里用小红书 App 扫码。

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

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 18, "rankSpacing": 20, "padding": 10, "wrappingWidth": 260}}}%%
flowchart TD
    A("文案生成") --> I["JSON 输入<br/>标题 · 正文 · 图片 · 话题"]
    B("图片生成") --> I
    C("文章转贴图") --> I
    I --> S["小红书发布 Skill<br/>上传 · 填写 · 试存草稿"]
    S --> D("小红书草稿箱")
    S --> R("待审核编辑页")
    D --> H("人工审核与发布")
    R --> H
    classDef box fill:#f4f8f6,stroke:#9bb8af,color:#17493f
    classDef skill fill:#145849,stroke:#145849,color:#ffffff
    class A,B,C,I,D,R,H box
    class S skill
```

其他 Skill 把 `title`、`body` 或 `bodyFile`、`images` 和可选的 `tags` 写进 JSON，再调用 `prepare --input`。返回的 `draft.state` 为 `saved` 时，表示已确认存好草稿。[命令行参数和返回值](references/cli.md)
