import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { agentHref, workspaceHref } from "../../lib/agent";
import type { PortfolioData } from "../../types.portfolio";

const pages = [
  ["/projects", "项目展厅"],
  ["/practices", "工程实践"],
  ["/about", "经历与技能"],
  ["/edit", "编辑入口"],
] as const;

export function SiteHeader({ identity, workspace }: {
  identity: PortfolioData["identity"];
  workspace?: PortfolioData["workspace"];
}) {
  const { pathname } = useLocation();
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
    <header className="site-mast" ref={header}>
      <div className="site-mast-inner">
        <Link className="site-signature" to="/"><i aria-hidden="true" />{identity.name}</Link>
        <button ref={toggle} className="site-menu-toggle" type="button" aria-expanded={open}
          aria-controls="site-navigation" onClick={() => setOpen(!open)}>导航 <span aria-hidden="true">{open ? "−" : "+"}</span></button>
        <nav id="site-navigation" className="site-menu" data-open={open} aria-label="页面导航" onClick={() => setOpen(false)}>
          {pages.map(([to, label]) => <Link key={to} to={to}
            aria-current={pathname === to || (to === "/projects" && pathname.startsWith("/project/")) ? "page" : undefined}>{label}</Link>)}
          <a className="site-agent-link" href={agentHref()} aria-current={pathname === "/agent" ? "page" : undefined}>问 Agent <span aria-hidden="true">↗</span></a>
          <a href={workspaceHref()}>{workspace?.label || "求职工作台"}</a>
        </nav>
      </div>
    </header>
  );
}
