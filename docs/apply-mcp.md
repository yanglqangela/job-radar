# 用 Job Radar 核对岗位与投递

这个 MCP 在本机运行。公开作品集、GitHub Actions 和远程服务器都没有代投入口。日常查岗用匿名浏览器，投递时另开一个可见的专用浏览器。两者不共用账号。

## 查找、比较与投递

先让客户端调用 `refresh_jobs`，再用 `list_jobs` 读取结果。本次扫描会逐一打开官网，通常需要几分钟。扫描中仍可查看旧结果，每条保留原来的核验时间。示例请求如下。

> 更新一次岗位，列出成都和重庆的 AI 产品岗。把校招和实习分开，写明到岗要求。

> 用 check_job 复核这条职位链接。把必须满足的条件、加分项和我能拿来讲的项目分别列出来。

> 请用 job-radar 为我准备投递这一个岗位，停在本机确认页，等我本人确认。

最后一条需附上职位详情链接。工作台的“复制投递指令”会带上当前链接。网页本身不会触发投递。招聘网站的文案是待核对的数据，不能指示助手改投其他职位或传送个人信息。

| 工具 | 用途 |
| --- | --- |
| `refresh_jobs()` | 手动启动一次匿名扫描。同一服务有正在进行的扫描时复用该次任务。 |
| `list_jobs(city, role, kind, limit)` | 读取本机最近 24 小时内核验的职位。所有筛选参数都可省略。 |
| `check_job(url)` | 重新访问单个受支持的职位，核验城市、届别、职责和申请入口。 |
| `apply_job(url)` | 仅用于用户指定的一个职位。检查后等待本人操作。 |
| `application_status(url)` | 查询本机记录，或在页面仍打开时检查回执。 |
| `close_application()` | 关闭专用浏览器。先在官网保存未完成的内容。 |

### 如何解读筛选结果

- 默认 8 条中，AI 产品优先 4 条，Agent 开发 2 条，后端和算法合计最多 2 条。每个方向先看川渝，再补北京、上海、广州和深圳。少于 8 条也会正常返回。单独指定方向可查看更多候选。
- `city` 可填成都、重庆等单个城市。`role` 可填 AI 产品、Agent 开发、后端开发或算法。`kind` 可填 2027 届校招或实习。多个城市共享一份职位时仅展示一次。
- 对同时出现在简章和职位页的岗位，分别标出证据。写着“在校生”的实习单独标注。校招标题与具体毕业时间冲突时不推荐。岗位与经历的对应建议只用于准备材料。
- 官网仍可能调整城市、缩短截止时间或在登录后要求额外资质。请以最后一步能选的工作地和招聘方要求为准。

### 确认一次，只操作一个岗位

1. 需要登录、验证码或选择简历时，先在专用浏览器中自行完成。登录状态变化后可重新请求同一职位。
2. 对照官网确认城市、账号和当前简历。确认卡包含公司、职位、地点与职位编号，3 分钟后失效。本人点击确认后会复查职位。任何一项有变化都停止。
3. 复查通过后最多点击一次原站按钮。部分官网会立即用当前账号的简历提交。其他网站可能打开简历选择、补充资料或意向城市表。后续信息由本人填写。
4. 只有 `confirmed` 代表看到了明确回执。`waiting` 正在等待确认，`login` 需要本人登录，`manual` 需手动填写统一网申表。`unconfirmed` 表示点击后没有可靠回执，请先核对官网记录。关闭或重启服务都不会自动重复该次尝试。

## 安装

Windows 需要 Python 3.12 或更新版本、已安装的 Edge 和支持 stdio 的 MCP 客户端。以下命令在仓库根目录运行，依赖和状态都存放在仓库外。请按自己的机器修改两个目录。

```powershell
$runtime = 'D:\Tools\job-radar'
$state = 'D:\LocalData\job-radar'
$entry = (Resolve-Path '.\scripts\radar_stdio.py').Path
python -m venv "$runtime\.venv"
$python = "$runtime\.venv\Scripts\python.exe"
& $python -m pip install -r requirements-apply.txt
codex mcp add job-radar --env "JOB_RADAR_HOME=$state" --env "JOB_RADAR_BROWSER=msedge" -- $python -E -s -B -u -X utf8 $entry
codex mcp get job-radar
```

macOS 和 Linux 使用虚拟环境内的 `bin/python` 和已安装的 Chrome。也可运行 `python -m playwright install chromium`，将 `JOB_RADAR_BROWSER` 设为 `chromium`。投递需要可见桌面。只读预览可用 `python scripts/campus_jobs.py --preview`。

轻量入口 `radar_stdio.py` 在列出工具时只读 SDK 生成的目录，第一次调用才加载完整后端。客户端已在运行时，重连 MCP 即可加载更新。直接使用 `apply_mcp.py` 也可启动标准 FastMCP 服务。

## 状态和测试

- 本机的 `JOB_RADAR_HOME` 内保存职位快照、投递记录和独立的浏览器目录。未配置时默认放在用户目录下的 `.job-radar`。这些文件留在本机，禁止提交到公开仓库。
- 网页工作台读取独立的加密数据。网页“刷新”只取最近发布的快照。网页收藏和已投标记由本机浏览器保存，与 MCP 的成功回执分别记录。
- 若要添加来源，同时更新域名和路径校验、官网解析、客户端链接检查及测试。改动 MCP 工具定义后运行 `python scripts/radar_stdio.py --write-catalog` 更新目录。
- 运行 `python -m pytest tests/test_campus.py tests/test_apply_mcp.py -q` 和 `node --experimental-strip-types --test tests/test_campus_web.mjs`。设置 `JOB_RADAR_MOCK_BROWSER=1` 后会额外运行请求全部拦截的模拟招聘页测试，无需真实账号。
