import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SiteHeader } from "../components/portfolio/SiteHeader";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { assetUrl, loadPortfolio } from "../lib/portfolio";
import type { PortfolioData } from "../types.portfolio";
import "../practices.css";

export function PracticesPage() {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [topic, setTopic] = useState("");
  useDocumentTitle("Skills 与工程实践");
  useEffect(() => {
    let active = true;
    window.scrollTo(0, 0);
    loadPortfolio().then((portfolio) => {
      if (active) { setData(portfolio); setLoading(false); }
    });
    return () => { active = false; };
  }, []);

  const practices = data?.practices || [];
  const topics = [...new Set(practices.map((entry) => entry.topic))];
  return (
    <div className="practice-page">
      <SiteHeader identity={data?.identity || { name: "个人作品集" }} workspace={data?.workspace} />
      <main>
        <div className="practice-hero">
          <img src={assetUrl("assets/practice-instrument.webp")} alt="" fetchPriority="high" />
          <div className="practice-hero-copy"><h1><span lang="en">Skills</span> 与工程实践</h1>
            <p className="practice-lead">从指令的组织方式，到代码如何测试、发布和回滚。</p>
          </div>
        </div>
        <div className="practice-catalog">
        {topics.length > 0 && <div className="practice-tabs" role="group" aria-label="按主题查看">
          {["", ...topics].map((item) => <button type="button" key={item} aria-pressed={topic === item}
            onClick={() => setTopic(item)}>{item || "全部"}</button>)}
        </div>}
        {loading && <p role="status">正在读取工程实践…</p>}
        {!loading && !practices.length && <p>暂时没有可展示的实践记录。</p>}
        <div className="practice-grid">
          {practices.filter((entry) => !topic || entry.topic === topic).map((entry) => {
            const project = data?.projects.find((item) => item.slug === entry.projectSlug);
            return <article key={entry.title} data-illuminate>
              <small>{entry.topic}</small><h2>{entry.title}</h2><p>{entry.scenario}</p>
              <ul>{entry.steps.map((step) => <li key={step}>{step}</li>)}</ul>
              <footer>
                {project && <Link className="practice-project" to={`/project/${project.slug}`}>
                  {project.cover && <img loading="lazy" src={assetUrl(project.cover)} alt="" />}
                  {project.name} <span aria-hidden="true">→</span>
                </Link>}
                {entry.links.map((source) => <a key={source.url} href={source.url}
                  target="_blank" rel="noreferrer">{source.label} ↗</a>)}
              </footer>
            </article>;
          })}
        </div>
        </div>
      </main>
    </div>
  );
}
