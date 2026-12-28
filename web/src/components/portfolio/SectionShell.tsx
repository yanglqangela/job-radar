import type { ReactNode } from "react";

export function SectionShell({ id, title, tone = "paper", children }: {
  id?: string;
  title: string;
  tone?: "paper" | "ink";
  children: ReactNode;
}) {
  return (
    <section id={id} tabIndex={-1} className={`profile-section profile-section--${tone}`} aria-labelledby={`${id}-title`}>
      <div className="profile-section-inner">
        <h2 id={`${id}-title`}>{title}</h2>
        <div className="profile-section-body">{children}</div>
      </div>
    </section>
  );
}
