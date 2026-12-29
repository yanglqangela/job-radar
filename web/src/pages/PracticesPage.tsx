import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, ListFilter, X } from "lucide-react";
import { SiteHeader } from "../components/portfolio/SiteHeader";
import { studyFor } from "../lib/exhibits";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { assetUrl, loadPortfolio } from "../lib/portfolio";
import type { PortfolioData } from "../types.portfolio";
import "../practices.css";

export function PracticesPage() {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [params, setParams] = useSearchParams();
  useDocumentTitle(data ? `工程实践 · ${data.identity.name}` : "工程实践");
  useEffect(() => {
    let active = true;
    window.scrollTo(0, 0);
    loadPortfolio().then((portfolio) => {
      if (active) { setData(portfolio); setLoading(false); }
    });
    return () => { active = false; };
  }, []);

  const practices = data?.practices || [];
  const projectSlug = params.get("project") === "job-radar" ? "lq-agent" : params.get("project");
  const selected = data?.projects.find(p => p.slug === projectSlug && practices.some(entry => entry.projectSlug === p.slug));
  const candidates = selected ? practices.filter(entry => entry.projectSlug === selected.slug) : practices;
  const topics = [...new Set(candidates.map((entry) => entry.topic))];
  const topic = topics.find(t => t === params.get("topic")) || "";
  const visible = topic ? candidates.filter(entry => entry.topic === topic) : candidates;
  function filter(value: string) {
    const query = new URLSearchParams();
    if (selected) query.set("project", selected.slug);
    if (value) query.set("topic", value);
    setParams(query, { replace: true });
  }
  return (
    <div className="practice-page">
      <SiteHeader identity={data?.identity || { name: "个人作品集" }} contact={data?.contact} />
      <main>
        <div className="practice-hero" data-illuminate>
          <img src={assetUrl("assets/practice-instrument.webp")} alt="" fetchpriority="high" />
          <div className="practice-width">
            <div className="practice-hero-copy">
              <span lang="en">Engineering notes</span>
              <h1>工程实践</h1>
              <p>顾客重试付款，订单会不会多一张？学生修改了答案，AI 给出的分数还有效吗？这里记录我如何拆解问题、选择方案和验证结果。</p>
            </div>
          </div>
        </div>
        <div className="practice-catalog">
          {selected && <div className="practice-scope">
            <Link to={`/project/${selected.slug}`}>{selected.name}</Link>
            <button type="button" onClick={() => setParams({}, { replace: true })}>查看全部项目 <X size={15} aria-hidden="true" /></button>
          </div>}
          {topics.length > 0 && <div className="practice-toolbar">
            <div className="practice-tabs" role="group" aria-label="按主题查看">
              {["", ...topics].map((item) => <button type="button" key={item}
                aria-pressed={topic === item} onClick={() => filter(item)}>{item || "全部"}</button>)}
            </div>
            <label className="practice-filter">
              <ListFilter size={17} aria-hidden="true" />
              <select value={topic} aria-label="筛选工程实践主题" onChange={event => filter(event.target.value)}>
                {["", ...topics].map(t => <option key={t} value={t}>{t || "全部主题"}</option>)}
              </select>
            </label>
            <span role="status">{visible.length} 篇实践记录</span>
          </div>}
          {loading && <p role="status">正在读取工程实践…</p>}
          {!loading && !practices.length && <p>暂时没有可展示的实践记录。</p>}
          <div className="practice-index" key={params.toString()}>
            {visible.map((entry, index) => {
              const project = data?.projects.find((item) => item.slug === entry.projectSlug);
              const point = project?.engineering?.findIndex(note => note.title === entry.engineeringTitle) ?? -1;
              const thumb = project && (studyFor(project, true) || project.cover);
              return <details key={entry.title} open={index === 0}>
                <summary>
                  <span className="practice-number" aria-hidden="true">{String(practices.indexOf(entry) + 1).padStart(2, "0")}</span>
                  {thumb && <img loading="lazy" src={assetUrl(thumb)} alt="" />}
                  <span className="practice-subject">
                    <small>{entry.topic}{project && <> · {project.name.split(" · ")[0]}</>}</small>
                    <strong>{entry.title}</strong>
                  </span>
                  <ChevronDown size={21} aria-hidden="true" />
                </summary>
                <div className="practice-body">
                  <p>{entry.scenario}</p>
                  <ol>{entry.steps.map((step) => <li key={step}>{step}</li>)}</ol>
                </div>
                <footer>
                  {project && <Link to={`/project/${project.slug}${point >= 0 ? "?section=engineering&point=" + (point + 1) : ""}`}>
                    {point >= 0 ? "查看技术解析" : "查看项目案例"} <ArrowUpRight size={16} aria-hidden="true" /></Link>}
                  {entry.links.map((source) => <a key={source.url} href={source.url}
                    target="_blank" rel="noreferrer">{source.label} ↗</a>)}
                </footer>
              </details>;
            })}
          </div>
          <nav className="practice-end" aria-label="浏览作品集">
            <Link to="/projects?view=gallery"><ArrowLeft size={16} aria-hidden="true" /> 项目展厅</Link><Link to="/about">经历与技能 <ArrowRight size={16} aria-hidden="true" /></Link>
          </nav>
        </div>
      </main>
    </div>
  );
}
