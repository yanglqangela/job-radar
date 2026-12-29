import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { WORKSPACE_PAGES_URL } from "../lib/agent";
import { useApp } from "../lib/appContext";
import { RadarInstrument, RadarSurface } from "./RadarSurface";
import { relativeTime } from "../lib/util";

const WORKSPACE_ROUTES = new Set(["/today", "/ask", "/settings"]);

export function AuthGate() {
  const { session, unlock, meta, loading } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useDocumentTitle("解锁 · 求职雷达");

  const rawFrom = (location.state as { from?: string } | null)?.from;
  const from = rawFrom && WORKSPACE_ROUTES.has(rawFrom.split("?")[0]) ? rawFrom : "/today";

  useEffect(() => {
    if (session) navigate(from, { replace: true });
  }, [session, from, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError("");
    try {
      await unlock(password, remember);
    } catch (err) {
      setError((err as Error).message || "解锁失败");
    } finally {
      setBusy(false);
    }
  }

  const secure = typeof window === "undefined" || window.isSecureContext;
  return (
    <RadarSurface className="radar-gate">
      <header className="radar-mast">
        <Link to="/" className="radar-brand"><i aria-hidden="true" />求职雷达</Link>
        <Link className="radar-return" to="/">← 返回作品集</Link>
      </header>
      <main className="radar-gate-grid">
        <div className="radar-gate-visual">
          <h1>求职雷达</h1>
          <p>官网核验 · 投递记录 · 私人问答</p>
          <RadarInstrument />
        </div>
        <section className="radar-panel radar-gate-panel" data-illuminate>
          <h2>{secure ? "解锁工作台" : "工作台需要 HTTPS"}</h2>
          {secure ? <>
            <p className="radar-caption">输入站点密码，在浏览器中解密岗位和简历。</p>
            <form onSubmit={handleSubmit} className="radar-gate-form">
              <label htmlFor="radar-password">站点密码</label>
              <input id="radar-password" className="input" type="password" autoComplete="current-password"
                placeholder="输入站点密码" value={password} onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(error)} aria-describedby={error ? "radar-gate-error" : undefined} />
              <label className="radar-remember"><input type="checkbox" checked={remember}
                onChange={(event) => setRemember(event.target.checked)} />记住本机</label>
              {error && <p role="alert" id="radar-gate-error" className="radar-error">{error}</p>}
              <button type="submit" className="btn-primary" disabled={busy || loading || !password}>
                {busy || loading ? "解锁中…" : "解锁"} <span aria-hidden="true">→</span>
              </button>
            </form>
            <p className="radar-note">勾选后，浏览器会保存派生密钥，下次可免密打开。请仅在私人设备开启。</p>
            {meta && <div className="radar-sync">
              <span>{meta.lastRunAt ? `更新于 ${relativeTime(meta.lastRunAt)}` : "尚无更新记录"}</span>
              <strong>新增 {meta.newJobs} 条</strong>
              {meta.status !== "ok" && <p>最近一次抓取已降级（{meta.degradedReasons.join("、") || "部分数据缺失"}）</p>}
            </div>}
          </> : <>
            <p className="radar-caption">浏览器通过 HTTPS 提供解密所需的 Web Crypto。请前往 GitHub Pages 打开工作台。</p>
            <a className="btn-primary" href={WORKSPACE_PAGES_URL}>打开 HTTPS 工作台 <span aria-hidden="true">↗</span></a>
          </>}
        </section>
      </main>
    </RadarSurface>
  );
}
