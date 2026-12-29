import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Compass, FileText, Github, Menu, MessagesSquare, Send, X } from "lucide-react";
import { agentHref, isMirrorHost } from "../../lib/agent";
import { linkForDirection, resumePath, selectedDirection } from "../../lib/resume";
import type { PortfolioData } from "../../types.portfolio";

const pages = [
  ["/projects", "项目"],
  ["/opensource", "开源贡献"],
  ["/about", "经历与技能"],
  ["/practices", "工程笔记"],
  ["/skills", "Skill 展厅"],
] as const;

export function SiteHeader({ identity, contact, children }: {
  identity: PortfolioData["identity"];
  contact?: PortfolioData["contact"];
  children?: ReactNode;
}) {
  const github = contact?.links.find(({ url }) => /^https:\/\/github\.com\/[\w-]+\/?$/i.test(url));
  const { pathname, search } = useLocation();
  const direction = selectedDirection(new URLSearchParams(search));
  const paper = ["/", "/about", "/projects", "/opensource"].includes(pathname) || pathname.startsWith("/project/");
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") { setOpen(false); toggle.current?.focus(); }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <header className="site-mast" ref={header} onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <div className="site-mast-inner">
        <Link className="site-signature" to="/" onClick={() => {
          setOpen(false);
          if (pathname === "/") window.scrollTo({ top: 0, behavior: "instant" });
        }}>{paper ? <Send size={24} aria-hidden="true" /> : <i aria-hidden="true" />}{identity.name}</Link>
        {github && <a className="site-github" href={github.url} target="_blank" rel="noreferrer"
          aria-label={`${identity.name}的 GitHub 主页`} onClick={() => setOpen(false)}>
          <Github size={16} aria-hidden="true" /> GitHub <ArrowUpRight size={14} aria-hidden="true" />
        </a>}
        {children}
        <button ref={toggle} className="site-menu-toggle" type="button" aria-expanded={open}
          aria-controls="site-navigation" onClick={() => setOpen(!open)}>导航
          {open ? <X size={17} aria-hidden="true" /> : <Menu size={17} aria-hidden="true" />}
        </button>
        <nav id="site-navigation" className="site-menu" data-open={open} aria-label="页面导航" onClick={() => setOpen(false)}>
          {pages.map(([to, label]) => <Link key={to} to={to === "/projects" || to === "/opensource" ? linkForDirection(to, direction) : to}
            aria-current={pathname === to || (to === "/projects" && pathname.startsWith("/project/")) ? "page" : undefined}>{label}</Link>)}
          {pathname === "/" ? <Link className="site-resume" to="/tour"><Compass size={17} aria-hidden="true" />逛个人展厅</Link>
          : paper ? <Link className="site-resume" to={resumePath(direction)}><FileText size={16} aria-hidden="true" />查看简历</Link>
          : <a className="site-agent-link" href={agentHref()} aria-current={pathname === "/agent" ? "page" : undefined}>
            <MessagesSquare size={17} aria-hidden="true" /> 问 Agent {isMirrorHost() && <ArrowUpRight size={14} aria-hidden="true" />}
          </a>}
        </nav>
      </div>
    </header>
  );
}
