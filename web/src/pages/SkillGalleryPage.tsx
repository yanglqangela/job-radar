import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Github } from "lucide-react";
import { SiteHeader } from "../components/portfolio/SiteHeader";
import { SkillExample } from "../components/portfolio/SkillExample";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useSwipe } from "../hooks/useSwipe";
import { assetUrl, loadPortfolio } from "../lib/portfolio";
import { projectSkills, skillDirectory, skillSource } from "../lib/skillGallery";
import type { PortfolioData } from "../types.portfolio";
import "../skill-gallery.css";

export function SkillGalleryPage() {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const opener = useRef<HTMLElement | null>(null);
  const example = projectSkills.find(skill => skill.id === params.get("example"));
  const current = example?.id ?? params.get("skill");
  const index = Math.max(0, projectSkills.findIndex(skill => skill.id === current));

  useDocumentTitle([example?.title, "Skill 展厅", data?.identity.name].filter(Boolean).join(" · "));
  useEffect(() => {
    window.scrollTo(0, 0);
    let active = true;
    loadPortfolio().then(portfolio => { if (active) setData(portfolio); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!example && opener.current) {
      opener.current.focus({ preventScroll: true });
      opener.current = null;
    }
  }, [example]);

  function select(i: number) {
    setParams({ skill: projectSkills[i].id }, { replace: true, preventScrollReset: true });
  }
  const swipe = useSwipe(delta => {
    if (matchMedia("(max-width: 800px)").matches) {
      select((index + delta + projectSkills.length) % projectSkills.length);
    }
  });
  function preview(i: number, button: HTMLElement) {
    opener.current = button;
    setParams({ example: projectSkills[i].id }, { state: { fromSkillGallery: true }, preventScrollReset: true });
  }
  function close() {
    if (state?.fromSkillGallery) navigate(-1);
    else select(index);
  }

  return <div className="skill-gallery">
    <SiteHeader identity={data?.identity ?? { name: "个人作品集" }} contact={data?.contact} />
    <main>
      <header className="skill-intro">
        <div>
          <h1><span lang="en">Skill</span> 展厅</h1>
          <p>从一次点击到一次合并，我把团队里反复要做的检查写成了三份 Agent Skill。</p>
        </div>
        <a href={skillDirectory} target="_blank" rel="noreferrer">
          <Github size={17} aria-hidden="true" />GitHub 目录 <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </header>
      <div className="skill-picker" role="group" aria-label="选择展品">
        {projectSkills.map((item, i) => <button type="button" key={item.id}
          aria-pressed={i === index} onClick={() => select(i)}>{item.tab}</button>)}
      </div>
      <div className="skill-collection" {...swipe}>
        {projectSkills.map((item, i) => <article className="skill-object" key={item.id}
          data-selected={index === i} data-instrument={item.model}>
          <button type="button" className="skill-vitrine" aria-label={item.title + "，打开示例"}
            onClick={e => preview(i, e.currentTarget)}>
            <span className="skill-display">
              <img draggable={false} alt="" className="skill-pedestal" src={assetUrl("assets/gallery/turntable.webp")} />
              <img draggable={false} alt="" className="skill-instrument" src={assetUrl("assets/skills/" + item.model + ".webp")} />
            </span>
          </button>
          <div className="skill-caption">
            <div className="skill-kicker"><span>0{i + 1}</span><code>{item.id}</code></div>
            <h2>{item.title}</h2>
            <p>{item.description}</p>
            <div className="skill-actions">
              <button type="button" onClick={e => preview(i, e.currentTarget)}>
                {item.action} <ArrowRight aria-hidden="true" size={16} />
              </button>
              <a href={skillSource(item)} target="_blank" rel="noreferrer"
                aria-label={item.title + "的 GitHub 原文"}>GitHub 原文 <ArrowUpRight size={15} aria-hidden="true" /></a>
            </div>
          </div>
        </article>)}
      </div>
      <footer className="skill-bottom">
        <Link to="/projects?view=gallery">项目展厅 <ArrowUpRight size={15} aria-hidden="true" /></Link>
        <Link to="/practices">工程实践 <ArrowUpRight size={15} aria-hidden="true" /></Link>
        <a href={skillDirectory} target="_blank" rel="noreferrer">GitHub 目录 <ArrowUpRight size={15} aria-hidden="true" /></a>
      </footer>
    </main>
    {example && <SkillExample key={example.id} skill={example} onClose={close} />}
  </div>;
}
