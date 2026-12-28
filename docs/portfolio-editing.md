# 维护个人作品集

公开数据的源文件是 `content/portfolio.json`，`web/public/data/portfolio.json` 由脚本生成。下面以 DO&SH 海外站为例，说明新增案例时怎么保持展厅、首页和详情页的写法一致。

## 1. 新增项目

在站点地址后加上 `#/edit`，进入「个人编辑台 → 新增项目」。草稿保存在当前浏览器，保存后可以从这个浏览器打开首页和展厅预览。换设备、清理站点数据或更换域名都可能看不到这份草稿，建议保留一份 JSON 导出文件。

1. 填写项目名称、分类、年份、技术栈和网址标识。名称可写成「职航 · 求职雷达与投递助手」，页面会分成主标题和副标题。标识只用小写英文字母、数字和短横线，例如 `dosh-global`。已发布的标识尽量保持不变，旧链接、实践文章和技能证据都会用到它。
2. 展开「按提示写简介」，依次写使用者、要做的事和结果，点「采用简介」后再润色。编辑台只在本机整理标点和拼接短语。直接编辑简介也可以，建议控制在 52 字以内。
3. 填写业务背景、个人分工、业务流程、技术解析和验证依据。点击「案例写作检查」中的建议可以直接跳到相关字段，未完成的内容也能保存为草稿。
4. 在「首页首屏 → 首页代表项目」中选择两个已填写个人职责的项目，分别写短名称、分工和两行短句。第一行写场景，第二行写结果或问题，每行建议不超过 10 字。例如「一封英文询盘」「两支团队如何分工？」。
5. 点「保存到本机」预览，确认后「导出 JSON」。把导出的 `projects` 中新增的项目对象合入源文件。如果改了首页，同步合并 `hero.featured`。更新 `updatedAt` 并检查差异，保留源文件中其他内容。

### 用一个具体场景组织文案

| 展示位置 | 源字段 | 写法 |
| --- | --- | --- |
| 展厅和详情页简介 | `pitch` | 海外采购商用一封英文邮件询问卫浴和瓷砖，两支销售团队各自跟进，都能回看原信。 |
| 业务背景标题 | `implementation` | 一封询盘，两支团队分别跟进 |
| 业务背景 | `problem` | 描述一次业务选择。只问交期的邮件缺少品牌线索，需要交给运营核对。 |
| 分工摘要与详情 | `contribution`、`role` | 摘要写本人交付了什么，详情交代协作对象、职责和验证。没有可核实的分工时，两项都留空。 |
| 实际使用 | `usage` | 可选。写已经发生的使用情况，区分线上使用、联调、原型和离线测试。 |
| 业务流程 | `decisions` | 至少四个步骤，各有独立标题和说明。按操作顺序写谁在这一步做了什么。 |
| 技术解析 | `engineering` | 至少两个不同的技术点，分别写方向、标题、结论、机制、取舍和依据。 |
| 项目验证与边界 | `highlights` | 每行写一个可复查的场景和结果，例如「翻译失败时，销售仍能打开原信」。没有测过的数据留空。 |
| 相关阅读 | `related` | 填另一个已发布项目的标识，方便从同类问题继续读。 |

直接维护 JSON 时，可按 `dosh-global` 的现有结构填写。技术栈 `stack` 至少列三项实际使用的技术。每条技术解析都有 `track`、`title`、`summary`、`mechanism`、`tradeoff`、`evidence`，其中方向为「后端开发」或「Agent 开发」。只在一个技术点上填写 `question` 和 `stage`，关键问题以中文问号结尾，步骤名与 `decisions[].title` 一致。改技术标题时，一并核对 `practices[].engineeringTitle`。

### 图片和链接

- 展厅使用 `cover`，详情页使用 `screenshots`。封面建议 16∶10，宽 1200 至 1600 像素。截图说明标明是线上页面、仓库原型还是本地演示。
- 本地上传的图片只用于预览。发布时把文件放在 `web/public/assets/projects/<slug>/`，将导出内容中的图片数据替换为站内路径，例如 `assets/projects/dosh-global/cover.webp`。当前服务器公开图片使用 `.webp`、`.jpg` 或 `.png`，文件名使用英文、数字、短横线和下划线。
- 截图请遮去账号、客户姓名、邮箱、电话和内部网址。项目链接只使用可公开的 http、https 或 mailto 地址，GitHub 个人主页由站点导航统一提供。

### 加一项 Skill 或工程实践

`/#/practices` 从同一文件的 `practices` 数组读取内容。复制一条现有记录，填写主题 `topic`、标题 `title`、使用场景 `scenario` 和具体步骤 `steps`。`projectSlug` 指向相关项目，`links` 可指向对应的 Skill 文件、工作流或部署脚本。新增主题会自动出现在筛选栏里。

### 加一段经历

在 `timeline.items` 里按下面的结构加一项。

```json
{
  "kind": "work",
  "period": "2026.08 — 至今",
  "org": "公司名",
  "role": "岗位",
  "roleEn": "Role",
  "location": "城市",
  "bullets": ["做了什么，结果是什么"],
  "tags": ["Agent", "Python"]
}
```

教育经历用 `"kind": "education"`。奖项和证书放在 `timeline.compactItems`。

### 技能

`skills.groups[].items[]` 里的 `evidence` 可以写项目 slug，技能页会变成可点击跳转的链接。指向不存在的 slug 会在校验时报错。

## 2. 生成、检查与预览

在仓库根目录运行下列命令。最后一项测试使用支持 TypeScript 类型剥离的 Node.js 版本。

```bash
python scripts/build_portfolio.py
python scripts/build_portfolio.py --check
python -m pytest tests/test_portfolio_output.py -q
node --experimental-strip-types --test tests/test_portfolio_interactions.mjs
```

进入前端目录预览生产构建。

```bash
cd web
npm ci
npm run build
npm run preview
```

在无痕窗口检查首页两张卡、展厅筛选、详情页的关键问题和截图，避免本机草稿掩盖源文件中的遗漏。测试手机竖屏、横屏和桌面尺寸。

## 3. 发布

- 将源文件、生成的数据和新增素材提交给 Git。GitHub Pages 从 `gh-pages` 发布，确认构建成功后再检查线上首页和详情页。现有备用发布命令为 `python scripts/publish_site.py`，运行前阅读脚本的前置条件。
- 服务器通过只读挂载提供静态站点。先备份现有站点，再从同一份构建按顺序更新公开资源、`data/portfolio.json` 和 `index.html`。保留挂载目录和旧版带哈希的资源，避免已打开的页面加载失败。
- 工作台的加密数据和公开问答知识库独立维护。只改作品集时保留现有工作台数据，作品集的文案改动不会自动写入问答知识库。
