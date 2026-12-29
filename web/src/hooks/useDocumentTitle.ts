import { useEffect } from "react";

export const DEFAULT_TITLE = "杨李清 · 2027 届 · AI 产品与后端开发";

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    if (!title) return;
    document.title = title;
    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [title]);
}
