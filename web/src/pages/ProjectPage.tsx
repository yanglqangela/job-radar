import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, ArrowUp, ChevronDown, CodeXml, GalleryHorizontal,
  Layers, LayoutPanelTop, ListChecks, ScanSearch,
} from "lucide-react";
import { EngineeringAnalysis, EngineeringOverview, pointSearch } from "../components/portfolio/EngineeringAnalysis";
import { casePath, galleryPath } from "../lib/galleryNavigation";
import { casePoints, linkForDirection, selectedDirection } from "../lib/resume";
import { hasProjectDiagram, ProjectDiagram } from "../components/portfolio/ProjectDiagram";
import { ProjectGallery } from "../components/portfolio/ProjectGallery";
import { RequestWalk } from "../components/portfolio/RequestWalk";
import { ScrollProgress } from "../components/portfolio/ScrollProgress";
import { SiteHeader } from "../components/portfolio/SiteHeader";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { assetUrl, loadPortfolio } from "../lib/portfolio";
import { CouponExample, FormExample, InquiryExample, JudgingExample, MatchExample, matchTest, NoteExample, ReminderExample } from "../components/portfolio/CaseExamples";
import { exhibitTitle } from "../lib/exhibits";
import type { PortfolioData, PortfolioDecision, PortfolioProject } from "../types.portfolio";
import "../case-study.css";

type StageLink = { stage?: string; link?: ReactNode };

function CaseNotes({ notes, stage, link }: { notes: PortfolioDecision[] } & StageLink) {
  return (
    <dl className="case-notes">
      {notes.map((note, index) => (
        <div key={index}>
          <dt>{note.title}</dt>
          <dd>{note.detail}{note.title === stage && link}</dd>
        </div>
      ))}
    </dl>
  );
}

function BusinessFlow({ steps, stage, link }: { steps: PortfolioDecision[] } & StageLink) {
  const [index, setIndex] = useState(0);
  const [showAll, setShowAll] = useState(true);
  const flow = useRef<HTMLElement>(null);
  function choose(number: number) {
    setIndex(number);
    requestAnimationFrame(() => {
      const element = flow.current;
      if (element && element.getBoundingClientRect().bottom > window.innerHeight) {
        element.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }
    });
  }
  const active = steps[index];
  if (!active) return null;
  return (
    <section className="business-flow" ref={flow} tabIndex={-1} id="case-decisions" aria-label="业务流程">
      <div className="flow-heading">
        <h3>业务流程</h3>
        <button type="button" aria-expanded={showAll} aria-controls="flow-detail" onClick={() => setShowAll(!showAll)}>
          {showAll ? "分步查看" : "展开全部"} <span aria-hidden="true">{showAll ? "−" : "＋"}</span>
        </button>
      </div>
      {!showAll && <ol className="flow-path" data-size={steps.length}>
        {steps.map((step, number) =>
          <li key={step.title}>
            <button type="button" aria-pressed={number === index} aria-controls="flow-detail"
              onClick={() => choose(number)}>
              <span aria-hidden="true">{String(number + 1).padStart(2, "0")}</span>{step.title}
            </button>
          </li>)}
      </ol>}
      <div id="flow-detail" aria-live="polite">
        {showAll ? <CaseNotes notes={steps} stage={stage} link={link} /> :
          <div className="flow-current">
            <p>{active.detail}</p>
            {active.title === stage && link}
            <button type="button" onClick={() => choose((index + 1) % steps.length)}>
              {index < steps.length - 1 ? `下一步 · ${steps[index + 1].title}` : "回到第一步"}
              <span aria-hidden="true">{index < steps.length - 1 ? " →" : " ↺"}</span>
            </button>
          </div>}
      </div>
    </section>
  );
}

function CareerSystems({ project }: { project: PortfolioProject }) {
  const [params, setParams] = useSearchParams();
  const radar = params.get("system") === "radar";
  return <>
    <div className="career-systems" role="group" aria-label="两套独立系统">
      {["radar", "apply"].map((id, index) => (
        <button type="button" key={id} aria-pressed={radar === (index === 0)}
          onClick={() => {
            const query = new URLSearchParams(params);
            query.set("system", id);
            setParams(query, { preventScrollReset: true });
          }}>{index === 0 ? "求职雷达 · 岗位推荐" : "职航 · 网申与投递"}</button>
      ))}
    </div>
    <ProjectDiagram key={String(radar)} slug={radar ? "job-radar" : "lq-agent"} expandable />
    {project.architecture && <CaseNotes notes={radar ? project.architecture.slice(0, 2) : project.architecture.slice(2)} />}
  </>;
}

function ProjectLink({ project, category, direction }: {
  project: PortfolioProject;
  category: string;
  direction: "prev" | "next";
}) {
  const src = project.screenshots.find(shot => shot.src)?.src;
  const [params] = useSearchParams();
  const source = params.get("view");
  const path = casePath(project.slug, category) +
    (source ? (category ? "&" : "?") + new URLSearchParams({ view: source }) : "");
  return (
    <Link to={linkForDirection(path, selectedDirection(params))} data-illuminate>
      {src && <img src={assetUrl(src)} alt="" loading="lazy" />}
      <div>
        <small>{direction === "prev" ? "← 上一个项目" : "下一个项目 →"}</small>
        <strong>{exhibitTitle(project)[0]}</strong>
      </div>
    </Link>
  );
}

function ProjectStack({ stack }: { stack: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const small = useMediaQuery("(max-width: 480px), (max-height: 500px) and (max-width: 980px)");
  const preview = small ? 3 : 4;
  return (
    <div className="case-stack">
      <ul aria-label="技术栈" id="case-technologies">
        {stack.slice(0, expanded ? stack.length : preview).map(tag => <li key={tag}>{tag}</li>)}
      </ul>
      {stack.length > preview && (
        <button type="button" aria-expanded={expanded} aria-controls="case-technologies"
          aria-label={expanded ? "收起技术栈" : `再显示 ${stack.length - preview} 项技术`}
          onClick={() => setExpanded(!expanded)}>
          {expanded ? "收起" : `+${stack.length - preview}`} <ChevronDown size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

const chapters = [
  { id: "background", title: "业务流程", icon: LayoutPanelTop },
  { id: "architecture", title: "技术架构", icon: Layers },
  { id: "engineering", title: "实现细节", icon: CodeXml },
  { id: "gallery", title: "项目截图", icon: GalleryHorizontal },
] as const;

function ProjectStrengths({ project }: { project: PortfolioProject }) {
  const [params, setParams] = useSearchParams();
  const direction = selectedDirection(params);
  const points = casePoints(project, direction);
  if (!points.length) return <ProjectStory project={project} />;
  const canSwitch = !!(project.strengths?.length && project.technicalStrengths?.length);
  return <div className="case-strengths">
    {canSwitch && <div role="group" aria-label="选择项目亮点">
      {(["product", "engineering"] as const).map(item =>
        <button key={item} type="button" aria-pressed={direction === item} onClick={() => {
          if (direction === item) return;
          const query = new URLSearchParams(params);
          if (item === "engineering") query.set("focus", "tech");
          else query.delete("focus");
          setParams(query, { replace: true, preventScrollReset: true });
        }}>{item === "product" ? "产品亮点" : "技术亮点"}</button>)}
    </div>}
    <dl aria-live="polite" aria-atomic="true">{points.map(({ title, detail }) =>
      <div key={title}><dt>{title}</dt><dd>{detail}</dd></div>
    )}</dl>
  </div>;
}

function ProjectStory({ project }: { project: PortfolioProject }) {
  const parts = [
    ["难点", project.problem],
    ["做法", project.approach || project.engineering?.find(note => note.question)?.summary],
    ["结果", project.outcome || project.highlights[0]],
  ];
  return <dl className="case-story">
    {parts.map(([label, text]) => text && <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}
  </dl>;
}

const chapterFor: Record<string, string> = {
  example: "background", decisions: "background", backend: "architecture", outcomes: "engineering", practice: "engineering",
};

function featuredTopic(project: PortfolioProject, params: URLSearchParams) {
  const notes = project.engineering ?? [];
  const index = notes.findIndex(note => note.question);
  if (index < 0) return;
  return { ...notes[index], to: pointSearch(params, notes[index], index) };
}

function visitSection(section: string, target?: HTMLElement | null) {
  const element = target ?? document.getElementById(`case-${section}`) ?? document.querySelector<HTMLElement>(".case-panel");
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: "start", behavior: "instant" });
}

function visitEngineeringPoint() {
  const selector = matchMedia("(max-width: 820px)").matches
    ? ".engineering-topic[aria-current]" : ".engineering-detail";
  visitSection("engineering", document.querySelector<HTMLElement>(selector));
}

export function ProjectPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  if (slug === "job-radar") {
    const query = new URLSearchParams(params);
    query.delete("category");
    const point = query.get("point");
    if (point) query.set("point", ({ "1": "1", "2": "1", "3": "4", "4": "5" } as Record<string, string>)[point] || "1");
    else if (query.get("section") === "engineering" && query.get("track") === "agent") query.set("point", "4");
    if (query.get("section") === "architecture") query.set("system", "radar");
    return <Navigate replace to={{ pathname: "/project/lq-agent", search: query.toString() }} />;
  }
  return <ProjectDetail />;
}

function ProjectDetail() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const [data, setData] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const heading = useRef<HTMLHeadingElement>(null);
  const [reading, setReading] = useState(false);

  useEffect(() => {
    let active = true;
    loadPortfolio().then((portfolio) => {
      if (active) { setData(portfolio); setLoading(false); }
    });
    return () => { active = false; };
  }, []);

  const catalogue = data?.projects || [];
  const project = catalogue.find((item) => item.slug === slug);
  const category = project?.category && project.category === params.get("category") ? project.category : "";
  const projects = category ? catalogue.filter((item) => item.category === category) : catalogue;
  const index = projects.findIndex((item) => item.slug === slug);
  const section = params.get("section");
  const point = params.get("point");
  const track = params.get("track");
  useEffect(() => {
    if (!heading.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      setReading(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    }, { rootMargin: "-65px 0px 0px" });
    observer.observe(heading.current);
    return () => observer.disconnect();
  }, [project]);

  useLayoutEffect(() => {
    if (!project) return;
    if (!section) {
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (section === "engineering" && (point || track)) {
      visitEngineeringPoint();
    } else {
      visitSection(section);
    }
  }, [project, section, point, track]);
  useDocumentTitle(project && data ? `${project.name} · ${data.identity.name}` : "项目案例");

  if (loading || !project || !data) {
    return <main className="case-state">
      {loading ? <p role="status">正在读取案例…</p> : <>
        <h1>没有找到这个案例</h1>
        <Link to="/projects">返回项目列表 →</Link>
      </>}
    </main>;
  }

  const screenshots = project.screenshots.filter((shot) => shot.src.trim());
  const diagram = hasProjectDiagram(project.slug);
  const related = data.practices?.filter(entry => entry.projectSlug === project.slug);
  const results = !!(project.highlights.length || project.metrics.length);
  const available = {
    background: !!(project.problem || project.decisions.length || project.approach || project.implementation),
    engineering: !!(project.engineering?.length || results || related?.length),
    architecture: !!(diagram || project.architecture?.length || project.backend?.length),
    gallery: !!screenshots.length,
  };
  const navigation = chapters.filter(chapter => available[chapter.id]);
  const chapter = navigation.find(item => item.id === (section && (chapterFor[section] ?? section))) ?? navigation[0];
  const following = chapter && navigation[navigation.indexOf(chapter) + 1];
  const prev = projects[(index - 1 + projects.length) % projects.length];
  const next = projects[(index + 1) % projects.length];
  const recommended = catalogue.find(item => item.slug === project.related);
  const [title, subtitle] = exhibitTitle(project);
  const phones = project.slug === "dohx-main" && screenshots.length >= 2;
  const fromGallery = params.get("view") === "gallery";
  const direction = selectedDirection(params);
  const listing = linkForDirection("/projects" + (category ? "?" + new URLSearchParams({ category }) : ""), direction);
  const directory = params.get("view") === "directory";
  function chapterSearch(id: string) {
    const query = new URLSearchParams({ section: id });
    if (direction === "engineering") query.set("focus", "tech");
    if (category) query.set("category", category);
    if (directory || fromGallery) query.set("view", directory ? "directory" : "gallery");
    return query.toString();
  }
  const focus = featuredTopic(project, params);
  const focusLink = focus && <Link className="case-question" to={focus.to} preventScrollReset
    onClick={event => {
      if (focus.to.search === params.toString() && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        visitEngineeringPoint();
      }
    }}>
    <span>{focus.question}</span><ArrowRight size={18} aria-hidden="true" />
  </Link>;
  const recommendationParams = new URLSearchParams(directory ? "view=directory" : fromGallery ? "view=gallery" : "");
  if (direction === "engineering") recommendationParams.set("focus", "tech");
  const follow = recommended && featuredTopic(recommended, recommendationParams);
  const example = slug === "dosh-global" ? "试试分配询盘" : slug === "zhixing-code" ? "模拟一次判题"
    : slug === "lq-agent" ? "试试岗位匹配" : slug === "dohx-main" ? "试算优惠券" : "";
  const usage = project.usage && <div className="case-usage"><h3>实际使用</h3><p>{project.usage}</p></div>;
  return (
    <div className="case-page paper-site">
      <ScrollProgress />
      <SiteHeader identity={data.identity} contact={data.contact}>
        {reading && <button className="case-return" type="button" aria-label={`返回${title}项目开头`}
          onClick={() => {
            heading.current?.focus({ preventScroll: true });
            window.scrollTo({ top: 0, behavior: "instant" });
          }}>
          <span>{title}</span> <ArrowUp size={15} aria-hidden="true" />
        </button>}
      </SiteHeader>
      <main>
        <div className="case-hero case-intro" key={project.slug}>
          <div className="case-width">
            <nav className="case-crumb" aria-label="面包屑">
              <Link to={directory || fromGallery ? galleryPath(project.slug, category) + (directory ? "&view=directory" : "") : listing}
                state={{ restoreProject: true }}>
                <ArrowLeft size={16} aria-hidden="true" /> {directory ? "项目目录" : fromGallery ? "项目展厅" : "项目列表"}
              </Link>
              {project.category && <span>{project.category}</span>}
              {project.year && <span>{project.year}</span>}
              <small>{String(index + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}</small>
            </nav>
            <div className="case-lead">
              <div>
                <h1 ref={heading} tabIndex={-1} aria-label={project.name}>{title}
                  {subtitle && project.nameEn !== subtitle && <span>{subtitle}</span>}
                </h1>
                <p className="case-pitch">{project.pitch}</p>
                <ProjectStrengths project={project} />
                {!!project.stack.length && <ProjectStack stack={project.stack} />}
                <div className="case-links">
                  {slug === "skillshub" && <Link to="/skills">我的 Skill 展厅 <ArrowUpRight size={16} aria-hidden="true" /></Link>}
                  {example && <Link to={{ search: chapterSearch("example") }}
                    onClick={event => {
                      if (section === "example" && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                        event.preventDefault();
                        visitSection("example");
                      }
                    }}>{example} <ArrowDown size={16} aria-hidden="true" /></Link>}
                  {available.architecture && <Link to={{ search: chapterSearch("architecture") }}
                    onClick={event => {
                      if (section === "architecture" && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                        event.preventDefault();
                        visitSection("architecture");
                      }
                    }}>看技术架构 <ArrowDown size={16} aria-hidden="true" /></Link>}
                  {project.links.map(link => <a key={link.url} href={link.url} target="_blank" rel="noreferrer">
                    {link.label} <ArrowUpRight size={16} aria-hidden="true" />
                  </a>)}
                </div>
              </div>
              {screenshots.length > 0 ? <Link className="case-sample" to={{ search: chapterSearch("gallery") }}>
                <div data-phones={phones}>{screenshots.slice(0, phones ? 2 : 1).map(shot =>
                  <img key={shot.src} src={assetUrl(shot.src)} alt={shot.alt || title} fetchpriority="high" />)}</div>
                <span>查看项目截图（{screenshots.length}）<ArrowRight size={16} aria-hidden="true" /></span>
              </Link> : slug === "lq-agent" ? <FormExample interactive />
              : slug === "xiansuo" ? <NoteExample />
              : slug === "pawlog" ? <ReminderExample />
              : project.highlights.length ? <aside className="case-checks">
                <h2>怎么验证</h2><ul>{project.highlights.slice(0,2).map(line => <li key={line}>{line}</li>)}</ul>
              </aside> : null}
            </div>
          </div>
        </div>
        {chapter && <>
          <div className="case-nav">
            <nav className="case-width" aria-label="案例内容">
              {navigation.map(({ id, title, icon: Icon }) => {
                return <Link key={id} to={{ search: chapterSearch(id) }} preventScrollReset
                  aria-current={chapter.id === id ? "page" : undefined}
                  onClick={event => {
                    if (chapter.id === id && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                      event.preventDefault();
                      visitSection(id);
                    }
                  }}>
                  <Icon aria-hidden="true" strokeWidth={1.7} />
                  {title}
                  {id === "gallery" && <small>{screenshots.length}</small>}
                </Link>;
              })}
            </nav>
          </div>

          <div className="case-sections">
            <section className="case-panel case-width" tabIndex={-1} id={`case-${chapter.id}`} key={project.slug + chapter.id}
              aria-label={chapter.title}>
              {chapter.id === "background" && <div className="case-overview">
                <div className="case-brief">
                  <span className="case-eyebrow">项目手记</span>
                  <h2>{project.implementation || chapter.title}</h2>
                  {!!casePoints(project, direction).length && <ProjectStory project={project} />}
                  {slug === "dosh-global" && <InquiryExample />}
                  {slug === "dohx-main" && <CouponExample />}
                  {slug === "zhixing-code" && <JudgingExample />}
                  {slug === "lq-agent" && <section className="radar-example" id="case-example" tabIndex={-1} aria-label="岗位匹配示例">
                    <MatchExample interactive />
                    <a href={matchTest} target="_blank" rel="noreferrer">查看这组数据对应的测试代码 <ArrowUpRight size={16} aria-hidden="true" /></a>
                  </section>}
                </div>
                {!!project.decisions.length && <BusinessFlow steps={project.decisions} stage={focus?.stage} link={focusLink} />}
                <aside className="case-sidebar">
                  {focus && <Link className="case-decision" to={focus.to} preventScrollReset>
                    <span><ScanSearch size={17} aria-hidden="true" />关键决策</span>
                    <h3>{focus.question}</h3>
                    {focus.summary && <p>{focus.summary}</p>}
                    <strong>看看具体做法 <ArrowRight size={17} aria-hidden="true" /></strong>
                  </Link>}
                  {usage}
                  {!!project.engineering?.length && <EngineeringOverview notes={project.engineering} />}
                  {results && <Link className="case-evidence" to={{ search: chapterSearch("outcomes") }}>
                    <ListChecks size={18} aria-hidden="true" />测试和使用结果 <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>}
                </aside>
              </div>}

              {chapter.id === "engineering" && <>
                {!!project.engineering?.length && <EngineeringAnalysis notes={project.engineering} />}
                {(results || !!related?.length) && <div className="case-supplement">
                  {results && <details key={section} id="case-outcomes" tabIndex={-1} open={section === "outcomes"}>
                    <summary>测试和使用结果</summary>
                    {!!project.metrics.length && <dl className="case-metrics">{project.metrics.map((metric, i) =>
                      <div key={i}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}</dl>}
                    <ul className="case-results">{project.highlights.map((item, i) => <li key={i}>{item}</li>)}</ul>
                  </details>}
                  {!!related?.length && <div id="case-practice" tabIndex={-1}>
                    <h3>工程实践</h3>
                    {related.map(entry => (
                      <Link className="case-related" key={entry.title}
                        to={`/practices?${new URLSearchParams({ project: project.slug, topic: entry.topic })}`}>
                        {entry.title}<span aria-hidden="true">→</span>
                      </Link>
                    ))}
                  </div>}
                </div>}
              </>}

              {chapter.id === "architecture" && <div className="case-architecture">
                {slug === "lq-agent" ? <CareerSystems project={project} /> : <>
                  {diagram && <ProjectDiagram slug={project.slug} expandable />}
                  <RequestWalk slug={project.slug} />
                  {!!project.architecture?.length && <CaseNotes notes={project.architecture} />}
                </>}
                {!!project.backend?.length && <div id="case-backend" tabIndex={-1}>
                  <h2>后台能力</h2><CaseNotes notes={project.backend} />
                </div>}
              </div>}

              {chapter.id === "gallery" && <ProjectGallery name={project.name} shots={screenshots} portrait={phones} />}
            </section>
            {following && <div className="case-continue case-width">
              <Link to={{ search: chapterSearch(following.id) }} preventScrollReset>
                <span>下一章</span>{following.title}<ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>}
          </div>
        </>}
        <div className="case-width case-recommendation">
          {recommended && follow && !category &&
            <Link to={{ pathname: casePath(recommended.slug), ...follow.to }}>
              <small>继续阅读 · {exhibitTitle(recommended)[0]}</small>
              <span>{follow.question} <i aria-hidden="true">→</i></span>
            </Link>}
          <Link className="case-resume" to="/about">查看经历与技能 <span aria-hidden="true">↗</span></Link>
        </div>
        {projects.length > 1 && <nav className="case-adjacent case-width" aria-label="相邻案例">
          {projects.length > 2 && <ProjectLink direction="prev" project={prev} category={category} />}
          <ProjectLink direction="next" project={next} category={category} />
        </nav>}
      </main>
      <footer className="case-footer case-width">
        <div><strong>{data.identity.name}</strong><p>{data.identity.availability || data.identity.headline}</p></div>
        <nav aria-label="联系与返回">
          {data.contact.links.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}
          <Link to="/">回到作品集 ↑</Link>
        </nav>
      </footer>
    </div>
  );
}
