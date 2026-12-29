# 求职雷达 · Job Radar

[公开作品集](https://yanglqangela.github.io/job-radar/)展示项目、两版求职简历和已合并的开源贡献。[个人工作台](https://yanglqangela.github.io/job-radar/#/today)需要密码，岗位记录只在解锁后展示。

## 从岗位到申请

1. 从招聘官网逐条核对届别、地点、职责和投递入口。筛选 2027 届校招与在校实习，每个方向优先川渝，再看北京、上海、广州和深圳。默认 8 条中，优先选 4 个 AI 产品、2 个 Agent 开发，后端与算法合计最多 2 个。
2. 工作台展示本次核验结果、实习到岗条件和可用的项目案例。超过 24 小时的记录移入历史。收藏和已投标记只在当前设备上保存。
3. 在岗位卡片上复制投递指令，交给安装了 [job-radar MCP](docs/apply-mcp.md) 的客户端。本人确认后，助手只点击一次该职位的官网按钮。需要手填的校招表单会单独标出。登录、选简历和填写表单由本人处理。

## 三个独立入口

- **个人作品集**读取公开的 `portfolio.json`。项目亮点按产品与技术方向分别维护，开源记录在 `web/src/data/merged.json` 中逐条链接到上游。
- **加密工作台**由现有 daily 流程更新。公开网页采集和加密发布分开运行。默认流程不请求模型、不使用 Tavily，不发送企业微信消息。
- **本机 MCP**通过标准输入输出与客户端通信。只有用户手动刷新才扫描官网，只有用户选择职位才打开独立的投递窗口。本机结果与加密网站分别保存。

## 目录

```
scripts/
  crypto.py                 加密信封（PBKDF2 600k + AES-GCM），与前端逐字节兼容
  export_from_lq_agent.py   从本机 lq-agent 导出简历+知识库 → profile.enc.json
  build_portfolio.py        合并手写作品集与简历导出 → portfolio.json
  campus_jobs.py            校园招聘核验和加密发布
  apply_mcp.py              本机 MCP 入口
  daily_jobs.py             原有通用搜索脚本，保留兼容
  rotate_password.py        轮换站点密码
  pipeline/                 官网适配、资格校验、去重、投递状态及原有搜索逻辑
content/portfolio.json      作品集手写内容（公开、tracked）
web/                        Vite + React + TS 静态站
  public/data/              portfolio.json / profile.enc.json / digest.enc.json / meta.json
  public/assets/            作品集截图与 og.png
tests/                      Python 单测 + Node 跨语言加密测试 + 冒烟测试
examples/profile.example.json  手填 profile 的模板
.github/workflows/          deploy.yml / daily.yml / ci.yml
```

## Skill 展厅

`#/skills` 收录[个人主页仓库](https://github.com/yanglqangela/yanglqangela/tree/main/skills)里单独发布的三份 Agent Skill。个人展厅、项目展厅、工程笔记和 Skill 展厅共用顶部导航。个人经历里的技能分组仍由 `content/portfolio.json` 管理。

展品名称、简介、演示入口和源码地址放在 `web/src/lib/skillGallery.ts`。每条简介先写实际工作中遇到的问题，再交代 Agent 做了什么，以及读者可以核对的结果。展品图使用 `web/public/assets/skills/` 中的透明 WebP。使用 GitHub 发布的目录名作为 `id`，确保原文链接指向正确的 `SKILL.md`。

`SkillExample.tsx` 的界面验收示例来自公开作品集，标注坐标按 390 × 844 的实际可见区域计算，换截图时一起更新坐标。协同开发和合并判断用静态示例解释原项目的规则。演示在浏览器本地运行，不读取凭据、不调用 GitLab。更新时请勿加入私有项目地址、审批记录或实际业务截图。

## 作品集首页

首页直接展示求职方向、最近两段工作经历和代表项目。工作经历首条 `bullets` 会出现在首页，可用一句话概括实际负责的工作或结果。`hero.featured` 决定首页和个人展厅的两个代表项目。产品简历 `#/resume` 与技术简历 `#/resume?focus=tech` 分别读取 `hero.resumeProjects.product` 和 `hero.resumeProjects.engineering`，每版最多三项，顺序可以不同。网页简历只读取公开数据。

`#/projects` 按类别展示项目。`#/tour` 和 `#/projects?view=gallery` 保留个人展厅与项目展厅。`#/edit` 支持预览、检查和导出本地草稿。

**手动添加项目**

1. 用 `pitch` 在 52 字内介绍用户和业务范围。`strengths`、`technicalStrengths` 各写两个不同的亮点，每项包含 `title` 和 `detail`。产品版交代用户要做的决定和规则，技术版交代实现与验证。
2. 在 `problem`、`approach` 和 `outcome` 里依次写难点、你选的做法和实际结果。区分线上反馈和测试，没测过的数字不写。
3. 用 `implementation` 概括实现思路，`decisions` 讲业务流程，`architecture` 讲模块如何协作。验证过程和证据放在 `highlights`。见[案例编辑说明](docs/portfolio-editing.md)。
4. 查看手机预览，核对截图、事实与公开范围。合并到 `content/portfolio.json` 后，按下面的步骤生成并发布。更新代表项目或经历时，检查网页简历里的项目顺序及跳转方向。

DO&SH、职航、帝欧焕新和知行编程的交互示例位于 `web/src/components/portfolio/CaseExamples.tsx`，只使用示例或测试数据。`RequestWalk.tsx` 展示 DO&SH、帝欧焕新、知行编程和 SkillsHub 的业务操作会经过哪些模块。

- **手写部分**：`content/portfolio.json` 里的 hero、项目故事、技能分组、SEO、公开邮箱。改完运行：
  ```bash
  python scripts/build_portfolio.py
  git add content/portfolio.json web/public/data/portfolio.json
  git commit -m "content: update portfolio" && git push
  ```
- **经历部分**：可选地从 lq-agent 导出。先运行
  `export_from_lq_agent.py --plain-out` 生成 `data/profile.json`（已 gitignore），再运行
  `build_portfolio.py`，工作/教育/奖项会自动并进来；手写条目优先，未匹配的项目不会自动公开。

**公开邮箱**：填写 `content/portfolio.json` 的 `contact.email` 后重新生成。留空时页面隐藏邮箱。
构建脚本会清洗自由文本里的手机号、邮箱、座机、身份证和 QQ/微信标识；输出只保留 allowlist 字段。

**加项目截图**：把图片放到 `web/public/assets/projects/<slug>/`（建议 1600px 宽、WebP/AVIF、16:10、<300KB），
然后在对应项目的 `screenshots` 里写相对路径：

```json
"screenshots": [{ "src": "assets/projects/lq-agent/overview.webp", "alt": "简历与 JD 匹配界面" }]
```

缺失或路径不合法的截图会在构建时给出警告并被跳过，卡片回落到排版样式。跑 `--strict` 可以把警告变成错误。

**校验**：`python scripts/build_portfolio.py --check` 会比对已提交的 `portfolio.json` 与内容文件，CI 里会跑。
`--validate-only` 只校验不写文件。


## 一次性配置

### 1. 创建仓库并打开 Pages

把本仓库推到 GitHub（公开），然后：

- **Settings → Pages → Source** 选择 **GitHub Actions**。
- 项目站点地址：`https://<你的用户名>.github.io/<仓库名>/`
- 如果是 `<用户名>.github.io` 仓库或绑定自定义域名，在 **Settings → Variables** 设置 `PAGES_BASE=/`。

### 2. 配置发布凭据

在仓库 Settings → Secrets and variables → Actions 中设置 `SITE_PASSWORD`。它必须与生成个人资料时使用的密码一致。项目站点默认以仓库名作为路径前缀，使用根路径时可设置变量 `PAGES_BASE=/`。

### 3. 可选的本机工具

本机单独使用 MCP 无需工作台密码。按[投递助手说明](docs/apply-mcp.md)安装，首次投递前在招聘官网核对账号和简历。

### 4. 导出你的简历与知识库

这一步需要本机运行了 [lq-agent](https://github.com/yanglqangela/agent)（默认 `http://localhost:8083`）。

先找到 user_id：

```bash
docker exec lq-postgres psql -U lqagent -d lq_agent -c "select id, username from users"
```

然后（密码与 GitHub Secret `SITE_PASSWORD` 必须一致）：

```bash
# Linux/macOS
export SITE_PASSWORD='你的站点密码'
# Windows PowerShell
# $env:SITE_PASSWORD="你的站点密码"

python -m pip install -r requirements.txt
python scripts/export_from_lq_agent.py --user-id 1 \
  --keywords "AI产品,Agent开发,后端开发,算法" --city "成都,重庆"
```

输出：

- `web/public/data/profile.enc.json`（加密，提交）
- `web/public/data/digest.enc.json`（初始空数据，提交）
- `data/profile.json`（仅加 `--plain-out` 时生成，已 gitignore）

确认无手机号/邮箱后提交并推送：

```bash
git add web/public/data
git commit -m "chore(data): export profile"
git push
```

> 如果暂时不想启动 lq-agent，可以复制 `examples/profile.example.json` 手填后自行加密：
> `python scripts/crypto.py encrypt --in data/profile.json --out web/public/data/profile.enc.json --password-env SITE_PASSWORD`

### 5. 第一次运行

- 在 Actions → daily 中手动运行。先选 `dry_run` 核对计数，再正式发布。
- 正式运行成功后只提交加密岗位文件与计数摘要。工作台打开后点击刷新，读取最近一次发布。
- 招聘官网可能调整页面结构或临时限制访问。查不到详情的岗位不会进入本轮推荐。GitHub 定时运行可能延迟，工作台显示实际核验时间。

## 本地开发

```bash
# 生成/更新公开作品集（不需要密码）
python scripts/build_portfolio.py

# 生成假数据预览工作台（密码 demo1234）
DEMO_PASSWORD=demo1234 python tests/gen_demo_data.py

cd web
npm install
npm run dev          # http://localhost:5173/#/ 是作品集，#/today 是工作台
npm run build        # 产物在 web/dist
```

> 正式部署前请重新运行导出脚本，覆盖演示数据。`gen_demo_data.py` 只覆盖加密文件，不影响 `portfolio.json`。

### 本地预览校招

在项目专用虚拟环境中安装 `requirements-campus.txt`。Windows 默认使用已安装的 Edge，其他平台默认使用 Chrome。也可以安装 Playwright Chromium，并设置 `JOB_RADAR_BROWSER=chromium`。

```bash
python -m pip install -r requirements-campus.txt
python scripts/campus_jobs.py --preview
```

预览不需要密码，也不会写入公开文件。原来的通用匹配脚本仍可单独使用，调试时请用 `--dry-run --no-push`。

## 测试

```bash
python -m pytest tests -q
node --experimental-strip-types tests/test_crypto_webcrypto.mjs   # Python <-> Web Crypto 互解
node --experimental-strip-types tests/test_web_smoke.mjs          # 解密 + BM25 冒烟
cd web && npm run build
```

## 轮换站点密码

```bash
SITE_PASSWORD_OLD='旧密码' SITE_PASSWORD_NEW='新密码' python scripts/rotate_password.py
```

然后更新 GitHub Secret `SITE_PASSWORD` 并提交新的加密文件。旧密码立即失效。

## 数据与隐私

- **加密**：PBKDF2-HMAC-SHA256（600,000 次）派生 256-bit 密钥，AES-GCM 加密；参数写在信封里，Python 与浏览器实现互通。
- **不导出**：手机号、邮箱、原始简历全文、头像、LLM Key。
- **不存储**：密码不写入任何地方；「记住本机」只保存派生密钥（可在设置中取消）。
- **网络**：页面不加载任何第三方脚本/字体/统计；问答请求只发往你配置的模型服务。
- **注意事项**：密文在公开仓库，密码强度就是唯一防线，请使用 `python scripts/crypto.py gen-password` 生成的强随机密码。

## 常见问题

**解锁提示「密码错误或数据损坏」**
检查 GitHub Secret 与导出时使用的 `SITE_PASSWORD` 是否一致（大小写、空白）；如果是轮换后的密码，需要重新导出或运行 `rotate_password.py`。

**网页显示「站点还没有数据」**
还没有提交 `profile.enc.json`，先完成「导出」步骤。

**工作台没有新结果**

先看 daily 的核验计数。列表和详情均不可访问时保留上次快照。若采集完成而加密失败，核对 `SITE_PASSWORD` 与原始导出是否一致。没有符合条件的职位时，推荐页可以为空，历史记录仍可查看。

**Pages 打开是 404 / 白屏**
确认 Pages Source 是 **GitHub Actions**，且 `PAGES_BASE` 与仓库类型匹配（项目站点默认 `/<repo>/`，用户站点/自定义域名用 `/`）。

**国内访问 `github.io` 慢**
首次访问可能较慢；可以绑定自定义域名（Pages 免费支持），或等 CDN 缓存。

## 使用边界

本机 MCP 不会批量提交、不代填验证码，也不代替用户选择简历。多个城市共用一个岗位时，申请页面里实际可选的城市优先。完整的职航服务及多用户账号系统需要独立部署。

## 备选发布方式（Actions 不可用时）

如果 GitHub 账户因账单/额度问题锁定 Actions（日志提示 `your account is locked due to a billing issue`），
站点仍可通过 **gh-pages 分支**发布：

```bash
# 1. 仓库 Settings → Pages → Source 选择 gh-pages 分支
# 2. 每次更新数据后：
python scripts/export_from_lq_agent.py --user-id <ID> ...
python scripts/publish_site.py        # 构建并推送 gh-pages
```

账单恢复后，建议切换回 Actions 自动部署：

```bash
printf '%s' '{"build_type":"workflow"}' | gh api -X PUT repos/<owner>/job-radar/pages --input -
gh workflow run deploy.yml --repo <owner>/job-radar
```
