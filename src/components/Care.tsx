"use client";

import { useState } from "react";
import { canEditCare } from "@/lib/access";
import { bsDifference, inventoryValue, missingPunch, novemberSales, overtimeWatch, shippedTotal, signedBalance, trial } from "@/lib/calc";
import { PHASES } from "@/lib/company";
import { yen } from "@/lib/format";
import type { Phase } from "@/lib/types";
import { useLedger } from "./store";
import { ModuleHeader, Pill, statusTone } from "./ui";

export function Care() {
  const { state, user, act } = useLedger();
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [module, setModule] = useState("勤怠");
  const [priority, setPriority] = useState<"高" | "中" | "低">("中");
  const [notes, setNotes] = useState<Record<string, string>>({});
  if (!user) return null;
  const editable = canEditCare(user.role);
  const punches = missingPunch(state);
  const watch = overtimeWatch(state);
  const diff = bsDifference(state.journals);
  const invGl = signedBalance("130", trial(state.journals));
  const inv = inventoryValue(state.items);
  const salesGap = novemberSales(state.journals) - shippedTotal(state.salesOrders);

  return (
    <div>
      <ModuleHeader kicker="導入・保守" title="導入・保守" sub="要件、テスト、障害、月次点検です。導入の仕事を、台帳の外に出しません。" />
      <section className="card" style={{ marginBottom: 16 }}>
        <h2>月次点検（台帳から判定）</h2>
        <Check ok={punches.length === 0} label="過ぎた営業日の退勤漏れ" value={punches.length ? punches.map((p) => p.name).join("、") : "なし"} />
        <Check ok={watch.length === 0} label="月45時間の超過" value={watch.length ? watch.map((w) => w.employee.name).join("、") : "なし"} />
        <Check ok={state.payrollStatus === "confirmed"} label="11月給与の確定" value={state.payrollStatus === "confirmed" ? "確定済み" : "見込のまま"} />
        <Check ok={invGl === inv} label="棚卸資産と在庫金額" value={invGl === inv ? yen(inv) : `差 ${yen(invGl - inv)}`} />
        <Check ok={diff === 0} label="貸借" value={diff === 0 ? "一致" : yen(diff)} />
        <Check ok={salesGap === 0} label="11月の出荷高と売上仕訳" value={salesGap === 0 ? "一致" : `差 ${yen(salesGap)}`} />
      </section>
      <div className="stack">
        {state.projects.map((project) => (
          <section className="card" key={project.id}>
            <h2>{project.client}</h2>
            <p>{project.name}</p>
            <p className="quiet">{project.start} 開始 · 稼働予定 {project.goLive} · リード {state.employees.find((e) => e.id === project.leadId)?.name}</p>
            <p>{project.note}</p>
            <div className="phases">
              {PHASES.map((phase) => (
                <button key={phase} type="button" className={project.phase === phase ? "phase on" : "phase"} disabled={!editable} onClick={() => act({ type: "setPhase", actor: user, id: project.id, phase: phase as Phase })}>{phase}</button>
              ))}
            </div>
            {state.requirements.filter((r) => r.projectId === project.id).map((req) => (
              <div className="check" key={req.id}>
                <span>{req.area} · {req.text}</span>
                {editable ? (
                  <select value={req.status} onChange={(e) => act({ type: "setRequirement", actor: user, id: req.id, status: e.target.value as "未着手" | "確認中" | "確定" })}>
                    <option>未着手</option><option>確認中</option><option>確定</option>
                  </select>
                ) : <Pill tone={statusTone(req.status)}>{req.status}</Pill>}
              </div>
            ))}
            {state.tests.filter((t) => t.projectId === project.id).map((test) => (
              <div key={test.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                <div className="check"><span>{test.title}</span><Pill tone={statusTone(test.status)}>{test.status}</Pill></div>
                {test.note ? <p className="quiet">{test.note}</p> : null}
                {editable ? (
                  <div className="row-actions">
                    <input className="search" placeholder="不合格のときは理由" value={notes[test.id] ?? test.note} onChange={(e) => setNotes({ ...notes, [test.id]: e.target.value })} />
                    <button type="button" className="btn small" onClick={() => act({ type: "setTest", actor: user, id: test.id, status: "合格", note: notes[test.id] ?? test.note })}>合格</button>
                    <button type="button" className="btn small" onClick={() => act({ type: "setTest", actor: user, id: test.id, status: "不合格", note: notes[test.id] ?? "" })}>不合格</button>
                  </div>
                ) : null}
              </div>
            ))}
          </section>
        ))}
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <h2>障害と依頼</h2>
        {state.tickets.map((ticket) => (
          <div className="check" key={ticket.id}>
            <div>
              <Pill tone={ticket.priority === "高" ? "shu" : ticket.priority === "中" ? "gold" : undefined}>{ticket.priority}</Pill> {ticket.title}
              <p className="quiet">{ticket.module} · {ticket.requester} · {ticket.opened}<br />{ticket.detail}</p>
            </div>
            <div>
              <Pill tone={statusTone(ticket.status)}>{ticket.status}</Pill>
              {editable ? (
                <div className="row-actions">
                  <button type="button" className="btn small" disabled={ticket.status === "起票"} onClick={() => act({ type: "moveTicket", actor: user, id: ticket.id, direction: "back" })}>戻す</button>
                  <button type="button" className="btn small" disabled={ticket.status === "完了"} onClick={() => act({ type: "moveTicket", actor: user, id: ticket.id, direction: "next" })}>進める</button>
                </div>
              ) : null}
            </div>
          </div>
        ))}
        {editable ? (
          <form onSubmit={(e) => { e.preventDefault(); act({ type: "createTicket", actor: user, title, module, priority, detail }); setTitle(""); setDetail(""); }}>
            <h2>起票</h2>
            <div className="form-grid">
              <label className="field"><span>件名</span><input value={title} onChange={(e) => setTitle(e.target.value)} required /></label>
              <label className="field"><span>領域</span>
                <select value={module} onChange={(e) => setModule(e.target.value)}>
                  {["人事", "勤怠", "給与", "経費", "会計", "販売", "在庫"].map((name) => <option key={name}>{name}</option>)}
                </select>
              </label>
            </div>
            <label className="field"><span>優先</span>
              <select value={priority} onChange={(e) => setPriority(e.target.value as "高" | "中" | "低")}>
                <option value="高">高</option><option value="中">中</option><option value="低">低</option>
              </select>
            </label>
            <label className="field"><span>内容</span><textarea value={detail} onChange={(e) => setDetail(e.target.value)} required /></label>
            <button className="btn primary" type="submit">起票する</button>
          </form>
        ) : <p className="quiet">起票と更新は、導入担当と経営が行います。</p>}
      </section>
    </div>
  );
}

function Check({ ok, label, value }: { ok: boolean; label: string; value: string }) {
  return (
    <div className="check">
      <span>{label}</span>
      <span><Pill tone={ok ? "pine" : "gold"}>{ok ? "問題なし" : "要確認"}</Pill> {value}</span>
    </div>
  );
}
