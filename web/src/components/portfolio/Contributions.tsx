import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight, GitMerge } from "lucide-react";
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
      {selectedPRs("cherry-studio/pull/30956", "deer-flow/pull/9936", "ragflow/pull/23928").map(pr =>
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
  return <>
    <div className="work-section-title">
      <h1>开源贡献<span>{items.length}</span></h1>
      <Link to={linkForDirection("/projects", direction)}>个人项目 <ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
    <div className="work-filters" role="group" aria-label="按开源项目筛选">
      {["", ...contributedProjects].map(name => <button key={name} type="button" aria-pressed={repo === name} onClick={() => {
        const next = new URLSearchParams(params);
        if (name) next.set("repo", name);
        else next.delete("repo");
        setParams(next, { replace: true });
      }}>{name || "全部"}</button>)}
    </div>
    <p className="oss-count" role="status">已合并的 PR 中，{items.length - docs} 个涉及代码{docs > 0 && "，" + docs + " 个是文档改动"}。</p>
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
    { ids: ["cherry-studio/pull/30730"], text: "处理 Copilot 只返回错误码的兼容性问题。确认推理参数被拒绝后，移除相关字段重试一次，保留其他请求错误。" },
  ],
  product: [
    { ids: ["deer-flow/pull/9936"], text: "搜索被拒绝时，原来的报错让用户不知道该换哪个工具。我按搜索与网页抓取分别给出替代服务和配置入口，隐藏服务商原始响应。" },
    { ids: ["cherry-studio/pull/30956"], text: "给子 Agent 选模型时，复制报错提示里的名称，重试仍会失败。我让查找框同时识别提示里的写法和网关 ID，已有会话继续使用原来的模型绑定。" },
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
