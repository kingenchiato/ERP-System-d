"use client";

import { useState } from "react";
import { inbox, myRequests } from "@/lib/access";
import { yen } from "@/lib/format";
import { useLedger } from "./store";
import { ModuleHeader, Pill } from "./ui";

export function Approvals() {
  const { state, user, act } = useLedger();
  const [comments, setComments] = useState<Record<string, string>>({});
  if (!user) return null;
  const waiting = inbox(state, user);
  const mine = myRequests(state, user);

  function comment(key: string): string {
    return comments[key] ?? "";
  }

  return (
    <div>
      <ModuleHeader kicker="承認" title="承認" sub="あなたが判断できるものだけを並べています。承認すると、勤怠・人事・仕訳・在庫のどれかが同時に動きます。" />
      <div className="split">
        <section className="card">
          <h2>判断を待っているもの</h2>
          {waiting.length === 0 ? <p className="empty">いま、あなたの判断を待っているものはありません。</p> : null}
          {waiting.map((item) => (
            <article key={item.key} className="check" style={{ display: "block" }}>
              <strong>{item.kind}</strong> {item.title}
              {item.amount ? <span> · {yen(item.amount)}</span> : null}
              <p className="quiet">{item.meta}</p>
              <label className="field"><span>コメント（差し戻しは必須）</span>
                <input value={comment(item.key)} onChange={(e) => setComments({ ...comments, [item.key]: e.target.value })} />
              </label>
              <div className="row-actions">
                <button type="button" className="btn primary small" onClick={() => decide(item.kind, item.id, "approved", comment(item.key))}>承認する</button>
                <button type="button" className="btn danger small" onClick={() => decide(item.kind, item.id, "rejected", comment(item.key))}>差し戻す</button>
              </div>
            </article>
          ))}
        </section>
        <section className="card">
          <h2>自分が出したもの</h2>
          {mine.length === 0 ? <p className="empty">申請はまだありません。</p> : null}
          {mine.map((item) => (
            <div className="check" key={item.key}>
              <span>{item.title}<br /><em className="quiet">{item.meta}</em></span>
              {item.amount ? <span>{yen(item.amount)}</span> : <Pill>{item.kind}</Pill>}
            </div>
          ))}
        </section>
      </div>
    </div>
  );

  function decide(kind: "休暇" | "経費" | "発注" | "発令", id: string, decision: "approved" | "rejected", note: string) {
    if (!user) return;
    if (kind === "休暇") act({ type: "decideLeave", actor: user, id, decision, comment: note });
    if (kind === "経費") act({ type: "decideExpense", actor: user, id, decision, comment: note });
    if (kind === "発注") act({ type: "decidePurchase", actor: user, id, decision, comment: note });
    if (kind === "発令") act({ type: "decidePersonnel", actor: user, id, decision, comment: note });
  }
}
