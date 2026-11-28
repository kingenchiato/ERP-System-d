"use client";

import type { ReactNode } from "react";

export function Seal({ light = false }: { light?: boolean }) {
  return <span className={light ? "seal light" : "seal"} aria-hidden>清</span>;
}

export function Pill({ tone, children }: { tone?: "pine" | "gold" | "shu" | "sea" | "ink"; children: ReactNode }) {
  return <span className={tone ? `pill ${tone}` : "pill"}>{children}</span>;
}

export function ModuleHeader({ kicker, title, sub }: { kicker: string; title: string; sub: string }) {
  return (
    <header className="module-head">
      <p className="kicker">{kicker}</p>
      <h1>{title}</h1>
      <p className="module-sub">{sub}</p>
    </header>
  );
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error ? <em>{error}</em> : null}
    </label>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="modal-back" onClick={onClose} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function statusTone(status: string): "pine" | "gold" | "shu" | "sea" | "ink" | undefined {
  if (["approved", "posted", "shipped", "received", "確定", "合格", "完了", "稼働"].includes(status)) return "pine";
  if (["pending", "confirmed", "確認中", "対応中", "確認待ち", "draft"].includes(status)) return "gold";
  if (["rejected", "不合格"].includes(status)) return "shu";
  if (["起票", "未実施", "未着手", "要件", "設計", "構築", "テスト", "移行"].includes(status)) return "sea";
  return undefined;
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    pending: "判断待ち",
    approved: "承認済み",
    rejected: "差し戻し",
    posted: "仕訳済み",
    draft: "下書き",
    confirmed: "受注確定",
    shipped: "出荷済",
    received: "入庫済",
    open: "見込",
  };
  return map[status] ?? status;
}
