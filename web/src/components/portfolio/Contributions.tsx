import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ChevronDown, GitMerge } from "lucide-react";
import { contributions, contributedProjects, selectedPRs } from "../../lib/contributions";
import { linkForDirection, selectedDirection } from "../../lib/resume";
import "../../contributions.css";

export function SelectedContributions() {
  return <section className="work-more work-oss">
    <div className="work-section-title">
      <h2>开源贡献</h2>
      <Link to="/opensource">已合并的 {contributions.length} 个 PR <ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
    <div className="oss-picks">
      {selectedPRs("cherry-studio/pull/30957", "learnGitBranching/pull/1567", "ragflow/pull/23928").map(pr =>
        <a href={pr.url} key={pr.url} target="_blank" rel="noreferrer">
          <span><GitMerge size={17} aria-hidden="true" />{pr.project} <b>#{pr.number}</b><ArrowUpRight size={18} aria-hidden="true" /></span>
          <h3>{pr.title}</h3>
          <p>{pr.detail}</p>
        </a>)}
    </div>
  </section>;
}

export function ContributionIndex() {
  const [params, setParams] = useSearchParams();
  const selected = params.get("repo") || "";
  const repo = contributedProjects.includes(selected) ? selected : "";
  const items = contributions.filter(pr => !repo || pr.project === repo);
  const docs = items.filter(pr => pr.kind === "文档").length;
  const direction = selectedDirection(params);
  function selectProject(name: string) {
    const next = new URLSearchParams(params);
    if (name) next.set("repo", name);
    else next.delete("repo");
    setParams(next, { replace: true });
  }
  return <>
    <div className="work-section-title">
      <h1>开源贡献<span>{items.length}</span></h1>
      <Link to={linkForDirection("/projects", direction)}>个人项目 <ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
    <div className="work-filters oss-filters" role="group" aria-label="按开源项目筛选">
      {["", ...contributedProjects].map(name => <button key={name} type="button" aria-pressed={repo === name}
        onClick={() => selectProject(name)}>{name || "全部"}</button>)}
    </div>
    <label className="oss-select">
      <span className="sr-only">按开源项目筛选</span>
      <select value={repo} onChange={event => selectProject(event.target.value)}>
        <option value="">全部 {contributedProjects.length} 个开源项目</option>
        {contributedProjects.map(name => <option key={name} value={name}>{name}</option>)}
      </select>
      <ChevronDown aria-hidden="true" size={18} />
    </label>
    <p className="oss-count" role="status">
      {repo ? "已合并" : contributedProjects.length + " 个项目共合并"} {items.length} 个 PR
      {docs > 0 && docs < items.length && `，其中 ${items.length - docs} 个以代码为主，${docs} 个以文档为主`}。
    </p>
    <ol className="oss-entries">
      {items.map(pr => <li key={pr.url}>
        <a href={pr.url} target="_blank" rel="noreferrer">
          <div>
            <span><GitMerge size={16} aria-hidden="true" />{pr.project} <b>#{pr.number}</b></span>
            <small><time dateTime={pr.merged}>{pr.merged.replaceAll("-", ".")}</time> · {pr.kind}</small>
          </div>
          <div><h2>{pr.title}</h2><p>{pr.detail}</p></div>
          <ArrowUpRight size={20} aria-hidden="true" />
        </a>
      </li>)}
    </ol>
  </>;
}

const highlights = {
  engineering: [
    { ids: ["ragflow/pull/23928", "ragflow/pull/24390"], text: "给 Python SDK 增加按类型查询可用模型的接口。跟进评审，把查询失败统一为 RAGFlowError，覆盖停用模型和错误响应缺少消息字段的情况。" },
    { ids: ["cherry-studio/pull/30956"], text: "给子 Agent 选模型时，网关 ID 只能模糊匹配。我为模型目录增加两种精确匹配的别名，区分不同服务商下的同名模型，保留旧会话的绑定。" },
  ],
  product: [
    { ids: ["deer-flow/pull/9936"], text: "搜索被拒绝时，原来的报错让用户不知道该换哪个工具。我按搜索与网页抓取分别给出替代服务和配置入口，隐藏服务商原始响应。" },
    { ids: ["cherry-studio/pull/30957"], text: "用户连点「重新生成」，第二次请求的报错会让人误以为第一次也失败了。我让按钮在第一次点击时就暂时禁用，等待时仍能复制，失败后可以重试。" },
  ],
};

export function ResumeContributions({ tech }: { tech: boolean }) {
  return <ul className="cv-contributions">
    {highlights[tech ? "engineering" : "product"].map(({ ids, text }) => {
      const prs = selectedPRs(...ids);
      return <li key={ids[0]}>
        <strong>{prs[0]?.project}</strong>{text}{" "}
        {prs.map(pr => <a key={pr.url} href={pr.url} target="_blank" rel="noreferrer"
          aria-label={pr.project + " PR " + pr.number}>#{pr.number} <ArrowUpRight size={13} aria-hidden="true" /></a>)}
      </li>;
    })}
  </ul>;
}
