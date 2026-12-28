import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Markdown } from "../components/Markdown";
import { useApp } from "../lib/appContext";
import { streamChat } from "../lib/deepseek";
import { buildIndexFor, buildMessages, retrieve, SUGGESTED_QUESTIONS } from "../lib/rag";
import { storage } from "../lib/storage";
import { clsx } from "../lib/util";
import type { ChatMessage } from "../types";

export function AskPage() {
  const { session, toast } = useApp();
  const settings = useMemo(() => storage.getSettings(), []);
  const index = useMemo(
    () => (session ? buildIndexFor(session.profile, session.digest) : null),
    [session],
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() => storage.getChat());
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const hasKey = Boolean(settings.llmApiKey);

  useEffect(() => {
    if (messages.length) bottomRef.current?.scrollIntoView({ behavior: "instant", block: "end" });
  }, [messages]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy || !session || !index) return;
    if (!hasKey) {
      toast("请先在设置里填写 API Key", "error");
      return;
    }

    const history = messages;
    const { hits, sources } = retrieve(index, question, 6);
    const built = buildMessages(session.profile, hits, question, history);
    const now = new Date().toISOString();
    const userMsg: ChatMessage = { role: "user", content: question, at: now };
    const answerMsg: ChatMessage = { role: "assistant", content: "", sources, at: now };

    setMessages([...history, userMsg, answerMsg]);
    setInput("");
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamChat({
        baseUrl: settings.llmBaseUrl,
        apiKey: settings.llmApiKey,
        model: settings.llmModel,
        messages: built,
        signal: controller.signal,
        onDelta: (delta) => {
          setMessages((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            next[next.length - 1] = { ...last, content: last.content + delta };
            return next;
          });
        },
      });
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        toast("已停止", "info");
      } else {
        const message = (err as Error).message || "回答失败";
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          next[next.length - 1] = {
            ...last,
            error: true,
            content: last.content || message,
          };
          return next;
        });
        toast(message, "error");
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
      setMessages((prev) => {
        storage.saveChat(prev);
        return prev;
      });
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  function clearChat() {
    storage.clearChat();
    setMessages([]);
    toast("对话已清空", "success");
  }

  return (
    <div className="radar-ask">
      <div className="radar-heading">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">私人问答</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            对照简历和近期岗位，准备投递和面试
          </p>
        </div>
        {messages.length > 0 && (
          <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={clearChat} disabled={busy}>
            清空
          </button>
        )}
      </div>

      {!hasKey && (
        <div className="radar-notice">
          请先配置模型 API Key。
          <Link to="/settings" className="ml-1 font-medium underline">
            打开设置
          </Link>
        </div>
      )}

      <div className="radar-thread space-y-4" aria-label="私人对话记录">
        {messages.length === 0 && (
          <div className="radar-prompts">
            <p className="text-center text-sm text-slate-500 dark:text-slate-400">
              想从哪里开始？
            </p>
            <div className="radar-prompt-grid">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  data-illuminate
                  onClick={() => send(q)}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={clsx("flex", msg.role === "user" ? "justify-end" : "justify-start")}>
            <div
              className={clsx(
                "max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed",
                msg.role === "user"
                  ? "bg-brand-600 text-white"
                  : msg.error
                    ? "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                    : "card",
              )}
            >
              {msg.role === "assistant" ? (
                msg.content ? (
                  <Markdown content={msg.content} />
                ) : (
                  <span className="inline-flex gap-1 text-slate-400">
                    <Dot delay="0ms" />
                    <Dot delay="150ms" />
                    <Dot delay="300ms" />
                  </span>
                )
              ) : (
                <span className="whitespace-pre-wrap">{msg.content}</span>
              )}

              {msg.role === "assistant" && msg.sources && msg.sources.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1 border-t pt-2">
                  {msg.sources.slice(0, 4).map((s) => (
                    <span
                      key={s.id}
                      className="chip bg-slate-100 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                    >
                      {s.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="radar-composer">
        <div className="card flex items-end gap-2 p-2">
          <textarea
            className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-[14px] outline-none"
            rows={1}
            aria-label="向私人问答提问" placeholder={hasKey ? "例如，面试时怎么介绍这个项目？" : "请先配置 API Key"}
            value={input}
            disabled={!hasKey}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) {
                e.preventDefault();
                send(input);
              }
            }}
          />
          {busy ? (
            <button className="btn-ghost !px-3 !py-2 text-xs" onClick={stop}>
              停止
            </button>
          ) : (
            <button
              className="btn-primary !px-3.5 !py-2 text-sm"
              onClick={() => send(input)}
              disabled={!input.trim() || !hasKey}
            >
              发送
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Dot({ delay }: { delay: string }) {
  return (
    <span
      className="inline-block h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400"
      style={{ animationDelay: delay }}
    />
  );
}
