import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import { Link } from "react-router-dom";
import { Markdown } from "../components/Markdown";
import { SiteHeader } from "../components/portfolio/SiteHeader";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { AGENT_SERVER_URL, isMirrorHost } from "../lib/agent";
import { assetUrl, cssAssetUrl } from "../lib/portfolio";
import "../agent-studio.css";

type AgentSource = { id: number; title: string };
type AgentMessage = {
  role: "user" | "agent";
  content: string;
  sources?: AgentSource[];
  error?: boolean;
};
type AgentResponse = {
  answer: string;
  session_id: string;
  trace?: {
    steps?: Array<{ tool_calls?: Array<{ observed_entries?: Array<{ id?: number; title?: string }> }> }>;
  };
};

const SAMPLES = [
  "OfferPilot 为什么用 Java 和 Python 两套服务？",
  "DO&SH 海外站的后台能做什么？",
  "算力换股的调研流程是怎样的？",
  "你最熟悉的技术栈是什么？",
];
const MAX_INPUT = 500;

function collectSources(trace?: AgentResponse["trace"]): AgentSource[] {
  const found = new Map<number, string>();
  for (const step of trace?.steps || []) {
    for (const call of step.tool_calls || []) {
      for (const entry of call.observed_entries || []) {
        if (typeof entry.id === "number" && entry.title) found.set(entry.id, entry.title);
      }
    }
  }
  return Array.from(found, ([id, title]) => ({ id, title })).slice(0, 5);
}

export function AgentPage() {
  useDocumentTitle("问 Agent · 杨李清");
  const mirror = isMirrorHost();
  const localPreview = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
  const reduced = usePrefersReducedMotion();
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    return () => requestRef.current?.abort();
  }, []);

  useEffect(() => {
    const log = logRef.current;
    if (log && messages.length) {
      log.scrollTo({ top: log.scrollHeight, behavior: reduced ? "auto" : "smooth" });
    }
  }, [messages, busy, reduced]);

  function illuminate(event: PointerEvent<HTMLElement>) {
    if (reduced || event.pointerType !== "mouse") return;
    const panel = event.currentTarget;
    const bounds = panel.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    panel.style.setProperty("--studio-x", `${x}px`);
    panel.style.setProperty("--studio-y", `${y}px`);
    panel.style.setProperty("--studio-drift-x", `${(x / bounds.width - .5) * 14}px`);
    panel.style.setProperty("--studio-drift-y", `${(y / bounds.height - .5) * 8}px`);
  }

  function clearLight(event: PointerEvent<HTMLElement>) {
    const style = event.currentTarget.style;
    style.removeProperty("--studio-drift-x");
    style.removeProperty("--studio-drift-y");
  }

  async function send(text: string) {
    const message = text.trim().slice(0, MAX_INPUT);
    if (!message || requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    setMessages((prev) => [...prev, { role: "user", content: message }]);
    setInput("");
    setBusy(true);

    try {
      const res = await fetch("/api/public/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, session_id: sessionId || undefined }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const content = res.status === 429 ? "问得有点快，等几秒再试。"
          : `Agent 暂时不可用（HTTP ${res.status}），稍后再试。`;
        setMessages((prev) => [...prev, { role: "agent", content, error: true }]);
        return;
      }
      const data = (await res.json()) as AgentResponse;
      setSessionId(data.session_id || sessionId);
      setMessages((prev) => [...prev, {
        role: "agent",
        content: data.answer || "这次没有生成回答，换个问法再试。",
        sources: collectSources(data.trace),
      }]);
    } catch {
      if (!controller.signal.aborted) {
        setMessages((prev) => [...prev, { role: "agent", content: "网络或服务暂时不可用，稍后再试。", error: true }]);
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      requestRef.current = null;
    }
  }

  function reset() {
    if (requestRef.current) return;
    setMessages([]);
    setSessionId(null);
    setInput("");
    inputRef.current?.focus({ preventScroll: true });
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
      event.preventDefault();
      void send(input);
    }
  }

  return (
    <div className="agent-studio">
      <SiteHeader identity={{ name: "杨李清", headlineEn: "Public Agent" }} />
      <main className="studio-layout">
        <aside className="studio-guide" onPointerMove={illuminate} onPointerLeave={clearLight}
          style={{ "--studio-panorama": cssAssetUrl("assets/observatory-walkway.webp") } as CSSProperties}>
          <div className="studio-guide-copy">
            <p className="studio-scope"><span aria-hidden="true" />公开知识库</p>
            <h1>问 <em>Agent</em></h1>
            <p>和杨李清的知识库聊聊项目架构、技术取舍和工作经历。</p>
          </div>
          <div className="studio-model" aria-hidden="true">
            <div className="studio-orbit" />
            <div className="studio-pedestal" />
            <img src={assetUrl("assets/studio-guide.webp")} alt="" fetchPriority="high" />
          </div>
          <div className="studio-guide-foot">
            <Link to="/projects">浏览项目展厅 <span aria-hidden="true">↗</span></Link>
          </div>
        </aside>

        {mirror ? (
          <section className="studio-panel studio-mirror">
            <h2>前往服务器站点提问</h2>
            <p>公开知识库的对话服务运行在服务器站点，点击下方入口即可开始提问。</p>
            <a href={AGENT_SERVER_URL} className="studio-send">打开公开 Agent ↗</a>
          </section>
        ) : (
          <section className="studio-panel" aria-label="知识库对话">
            <header className="studio-chat-head">
              <h2><span className="studio-chat-symbol" aria-hidden="true"><i /><i /><i /></span>知识库对话</h2>
              <button type="button" onClick={reset} disabled={busy || (!messages.length && !input)} className="studio-reset">新对话 <span aria-hidden="true">＋</span></button>
            </header>
            {!messages.length ? (
              <div className="studio-welcome">
                <h3>你想了解哪个项目？</h3>
                <p>从一个具体问题开始，也可以直接在下方输入。</p>
                <div className="studio-questions" aria-label="推荐问题">
                  {SAMPLES.map((sample) => (
                    <button key={sample} type="button" className="studio-question"
                      onPointerMove={illuminate} onPointerLeave={clearLight}
                      onClick={() => void send(sample)}>
                      <span>{sample}</span><i aria-hidden="true">↗</i>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="studio-log" ref={logRef} role="log" aria-live="polite" aria-label="对话记录" tabIndex={0}>
                {messages.map((message, index) => (
                  <article key={index} className={`studio-message studio-message--${message.role}${message.error ? " is-error" : ""}`}>
                    <h3>{message.role === "user" ? "你" : "知识库 Agent"}</h3>
                    {message.role === "agent" && !message.error ? <Markdown content={message.content} /> : <p>{message.content}</p>}
                    {!!message.sources?.length && <div className="studio-sources">
                      <span>参考资料</span><ul>{message.sources.map((source) => <li key={source.id}>{source.title}</li>)}</ul>
                    </div>}
                    {message.error && localPreview && <a className="studio-server-link" href={AGENT_SERVER_URL}>前往服务器站点 ↗</a>}
                  </article>
                ))}
                {busy && <div className="studio-pending" role="status">
                  <span aria-hidden="true"><i /><i /><i /></span>正在查阅公开资料…
                </div>}
              </div>
            )}
            <form className="studio-composer" onSubmit={(event) => { event.preventDefault(); void send(input); }}>
              <div className="studio-input-shell">
                <textarea ref={inputRef} value={input} rows={2} maxLength={MAX_INPUT}
                  onChange={(event) => setInput(event.target.value.slice(0, MAX_INPUT))} onKeyDown={onKeyDown}
                  aria-label="问题" aria-describedby="agent-compose-hint" placeholder="输入有关项目或经历的问题…" />
                <div className="studio-input-foot">
                  <span id="agent-compose-hint"><span className="studio-key-hint">Enter 发送 · Shift + Enter 换行</span><span className="studio-count">{input.length}/{MAX_INPUT}</span></span>
                  <button className="studio-send" type="submit" disabled={busy || !input.trim()}>{busy ? "查询中" : "发送"} <span aria-hidden="true">↑</span></button>
                </div>
              </div>
            </form>
          </section>
        )}
        <details className="studio-info">
          <summary>关于回答与使用限制</summary>
          <p>回答由 AI 根据公开作品集和项目资料生成，具体内容以项目详情为准。邮箱、电话和私密岗位线索不在知识库内。每人每分钟最多提问 10 次。</p>
        </details>
      </main>
    </div>
  );
}
