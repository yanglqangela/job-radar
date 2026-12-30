# 维护个人作品集

公开数据的源文件是 `content/portfolio.json`，`web/public/data/portfolio.json` 由脚本生成。下面以 DO&SH 海外站为例，说明新增案例时怎么保持展厅、首页和详情页的写法一致。

## 1. 新增项目

在站点地址后加上 `#/edit`，进入「个人编辑台 → 新增项目」。草稿保存在当前浏览器，保存后可以从这个浏览器打开首页和展厅预览。换设备、清理站点数据或更换域名都可能看不到这份草稿，建议保留一份 JSON 导出文件。

1. 填写项目名称、分类、年份、技术栈和网址标识。名称可写成「职航 · 求职雷达与投递助手」，页面会分成主标题和副标题。标识只用小写英文字母、数字和短横线，例如 `dosh-global`。已发布的标识尽量保持不变，旧链接、实践文章和技能证据都会用到它。
2. 在「项目概述」里写清谁在什么场景里做了哪些事，建议控制在 52 字以内。展开「试写项目概述」，输入三个短语后可以点「采用简介」，再按自己的口吻修改。
3. 「产品简历」和「技术简历」各写两个亮点。产品版可以从用户选择、例外和验收结果着手。技术版讲瓶颈、具体实现和可复查的结果。每个标题短一些，正文直接说发生了什么。
4. 选一个最值得展开的问题，用自己的口吻写难点、做法和结果。补上业务流程、技术架构和验证依据。点「案例写作检查」里的建议可以定位到待完善的字段。
5. 「首页代表项目」选两项，还可以为展厅填写短名称、主题和两行短句。「简历代表项目」可为两个方向各选最多三项，顺序分别保存。详情页按链接中的求职方向显示对应的两个亮点。
6. 点「保存到本机」预览，确认后「导出 JSON」。把新增或修改的项目合入源文件，同步修改过的 `hero.featured`、`hero.resumeProjects` 和 `updatedAt`，保留源文件中的其他内容。简历只使用已经发布的内容。

### 用一个具体场景组织文案

| 展示位置 | 源字段 | 写法 |
| --- | --- | --- |
| 项目概述 | `pitch` | 两个品牌共用海外站。运营按地区选择商品，销售从官网询价和邮件中接收采购需求。 |
| 产品亮点 | `strengths` | 用两项 `{title, detail}` 分别讲「跨品牌询价由谁接收」和「某市场停售后其他市场怎么继续卖」。 |
| 技术亮点 | `technicalStrengths` | 同样两项，分别说明邮件提取出错如何保留原信、地区商品查询如何限制可见性。 |
| 难点 | `problem` | 只交给一组就会漏掉另一半需求。有时客户只问交期，还看不出要买什么。 |
| 做法 | `approach` | 我和运营按原信里的产品名分。两类都问就给两组，没提产品或品牌就请运营核对。 |
| 结果 | `outcome` | 同一条询盘出现在两个品牌的列表里。没写产品也没提品牌的来信会留给运营确认。 |
| 业务流程标题 | `implementation` | 一封来信，两边分别跟进 |
| 技术架构 | `architecture` | 把一个具体的操作从前端讲到后端。说明哪里做校验、哪里存数据、哪里处理异步任务。 |
| 实际使用 | `usage` | 可选。写已经发生的使用情况，区分线上使用、联调、原型和离线测试。 |
| 业务流程 | `decisions` | 至少四个步骤，各有独立标题和说明。按操作顺序写谁在这一步做了什么。 |
| 技术解析 | `engineering` | 至少两个不同的技术点，分别写方向、标题、结论、机制、取舍和依据。 |
| 项目验证与边界 | `highlights` | 每行写一个可复查的场景和结果，例如「翻译失败时，销售仍能打开原信」。没有测过的数据留空。 |
| 相关阅读 | `related` | 填另一个已发布项目的标识，方便从同类问题继续读。 |

不用单独写人员分工。旧内容里的 `role` 和 `contribution` 仍能读取，公开项目正文使用上表里的字段。没有业务指标时，写一个检查过的例子，标明是模拟、测试还是线上反馈。插画使用 `web/public/assets/fieldnotes` 下的两种 WebP 尺寸，手机与桌面通过 `srcset` 选择。

直接维护 JSON 时，可按 `dosh-global` 的现有结构填写。技术栈 `stack` 至少列三项实际使用的技术。每条技术解析都有 `track`、`title`、`summary`、`mechanism`、`tradeoff`、`evidence`，其中方向可选「后端开发」「Agent 开发」「前端与 CI」。只在一个技术点上填写 `question` 和 `stage`，关键问题以中文问号结尾，步骤名与 `decisions[].title` 一致。改技术标题时，一并核对 `practices[].engineeringTitle`。

「前后对比」可以在技术点下加表格，对应可选数组 `comparison`。每行写 `metric`、`before`、`after`，前后两列使用同一单位。验证依据里写清样本、环境和统计方法。例如「本地 10 路并发下测量服务端耗时，每轮采集 300 个请求，取三轮 P95 的中位数」。测试数据不能替代生产环境的指标。

### 分享网页简历

发布后，打开 `#/resume` 或 `#/resume?focus=tech`，使用顶部的「复制简历链接」分享当前方向。页面只读取公开数据。切换岗位时，代表项目与亮点会同步更新。

### 更新开源贡献

1. 在 [GitHub 合并记录](https://github.com/pulls?q=is%3Apr+is%3Amerged+author%3Ayanglqangela+-user%3Ayanglqangela)核对作者、目标仓库和合并日期，打开 Files changed 确认具体改动。只收录公开上游仓库已经合并的 PR。
2. 在 `web/src/data/merged.json` 按合并时间倒序添加链接、GitHub UTC 日期、类别、标题和正文。按主要改动分为「代码」和「文档」。标题写触发问题的操作，正文写当时看见的现象、修改和验证结果。测试样本与线上用户数据分开写。
3. 遇到新仓库，在 `web/src/lib/contributions.ts` 填显示名称，并在 `tests/test_portfolio_output.py` 增加审核过的上游路径。首页和两份简历的精选项在 `web/src/components/portfolio/Contributions.tsx` 单独挑选。总数按记录计算。
4. 在 `#/opensource` 用手机选择项目，再用桌面切换同一个项目。检查地址、条数、每个 PR 的原始链接，以及从技术简历进入后返回项目页的方向。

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

- 将源文件、生成的数据和新增素材提交给 Git。推送到 `main` 后，GitHub Actions 通过 `deploy.yml` 发布 Pages。先确认部署成功，再检查线上首页和详情页。备用静态分支为 `gh-pages`，使用 `python scripts/publish_site.py` 前阅读脚本的前置条件。
- 服务器通过只读挂载提供静态站点。先备份现有站点，再从同一份构建按顺序更新公开资源、`data/portfolio.json` 和 `index.html`。保留挂载目录和旧版带哈希的资源，避免已打开的页面加载失败。
- 工作台的加密数据和公开问答知识库独立维护。只改作品集时保留现有工作台数据，作品集的文案改动不会自动写入问答知识库。
