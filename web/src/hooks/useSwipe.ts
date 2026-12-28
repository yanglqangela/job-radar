import { useRef, type MouseEvent, type PointerEvent } from "react";

/** The browser retains vertical scrolling and pinch zoom. Ignore mouse drags and multitouch. */
export function useSwipe(move: (delta: -1 | 1) => void, enabled = true) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const suppress = useRef(false);
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      suppress.current = false;
      start.current = enabled && event.pointerType !== "mouse" && event.isPrimary
        ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
    },
    onPointerCancel() { start.current = null; },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const from = start.current;
      start.current = null;
      if (!from || !enabled || from.id !== event.pointerId) return;
      const dx = event.clientX - from.x;
      const dy = event.clientY - from.y;
      if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      suppress.current = true;
      move(dx < 0 ? 1 : -1);
    },
    onClickCapture(event: MouseEvent<HTMLElement>) {
      if (suppress.current && event.detail) {
        event.stopPropagation();
        event.preventDefault();
      }
      suppress.current = false;
    },
  };
}
