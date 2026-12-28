import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useApp } from "../lib/appContext";
import { TabBar } from "./TabBar";
import { RadarSurface } from "./RadarSurface";

const TITLES: Record<string, string> = {
  "/today": "今日岗位 · 求职雷达",
  "/ask": "私人问答 · 求职雷达",
  "/settings": "设置 · 求职雷达",
};

export function WorkspaceLayout() {
  const { session, loading, lock } = useApp();
  const location = useLocation();
  useDocumentTitle(TITLES[location.pathname] ?? "求职雷达");
  if (loading) return <RadarSurface className="radar-pending"><p role="status">正在读取工作台…</p></RadarSurface>;
  if (!session) return <Navigate to="/unlock" replace state={{ from: location.pathname + location.search }} />;

  return (
    <RadarSurface>
      <header className="radar-mast">
        <Link className="radar-brand" to="/today"><i aria-hidden="true" />求职雷达</Link>
        <div className="radar-mast-actions"><Link to="/">返回作品集</Link><button type="button" onClick={lock}>锁定工作台</button></div>
      </header>
      <div className="radar-frame">
        <TabBar />
        <main className="radar-main" key={location.pathname}><Outlet /></main>
      </div>
    </RadarSurface>
  );
}
