"use client";

import { useMemo, useState } from "react";
import { canEditPeople, canSeePay } from "@/lib/access";
import { leaveUsed } from "@/lib/calc";
import { DEPTS, GRADES } from "@/lib/company";
import { yen } from "@/lib/format";
import { useLedger } from "./store";
import { ModuleHeader, Pill, statusLabel, statusTone } from "./ui";

export function People() {
  const { state, user, act } = useLedger();
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("すべて");
  const [selected, setSelected] = useState(state.employees[0]?.id ?? "");
  const [orderOpen, setOrderOpen] = useState(false);
  const [skill, setSkill] = useState("");
  const [commute, setCommute] = useState("");
  if (!user) return null;
  const rows = state.employees.filter((person) => {
    const blob = `${person.name} ${person.kana} ${person.dept} ${person.skills.join(" ")}`;
    const hit = blob.includes(q.trim());
    return hit && (dept === "すべて" || person.dept === dept);
  });
  const person = state.employees.find((e) => e.id === selected) ?? rows[0];
  const orders = person ? state.personnelOrders.filter((order) => order.employeeId === person.id) : [];

  return (
    <div>
      <ModuleHeader kicker="人事" title="人事" sub="人の所属と発令です。給与の単価と通勤手当は、ここから勤怠と給与へ渡ります。" />
      <div className="people">
        <section className="card">
          <div className="form-grid">
            <label className="field search">
              <span>探す</span>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="氏名、かな、資格" />
            </label>
            <label className="field">
              <span>部署</span>
              <select value={dept} onChange={(e) => setDept(e.target.value)}>
                <option>すべて</option>
                {DEPTS.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>社員</th><th>部署</th><th>等級</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="click" onClick={() => setSelected(row.id)}>
                    <td><span className="person"><img src={row.photo} alt="" />{row.name}</span></td>
                    <td>{row.dept}<br /><span className="quiet">{row.title}</span></td>
                    <td>{row.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length === 0 ? <p className="empty">条件に合う人はいません。</p> : null}
        </section>
        {person ? (
          <section className="card detail">
            <img className="portrait" src={person.photo} alt={person.name} />
            <h2>{person.name}</h2>
            <p className="quiet">{person.kana} · {person.email}</p>
            <p>{person.dept} / {person.title} / {person.grade}</p>
            <p className="meta">{person.location} · 入社 {person.hireDate} · 上長 {state.employees.find((e) => e.id === person.managerId)?.name ?? "—"}</p>
            <p>年次有給 残 {person.leaveGrant - leaveUsed(state.leaves, person.id)} 日（付与 {person.leaveGrant}、取得 {leaveUsed(state.leaves, person.id)}）</p>
            {canSeePay(user, person) ? (
              <p>基本給 {yen(person.basePay)} · 通勤手当 {yen(person.commute)} · 住民税 {yen(person.residentTax)}</p>
            ) : <p className="quiet">給与の金額は、本人と人事・経理・経営だけが見られます。</p>}
            <p>{person.skills.map((item) => <Pill key={item}>{item}</Pill>)} </p>
            {orders.length ? (
              <div>
                <h2>発令</h2>
                {orders.map((order) => (
                  <p key={order.id}>{order.effective} {order.kind} → {order.nextTitle} <Pill tone={statusTone(order.status)}>{statusLabel(order.status)}</Pill></p>
                ))}
              </div>
            ) : null}
            {canEditPeople(user.role) ? (
              <div className="row-actions">
                <button type="button" className="btn primary" onClick={() => setOrderOpen(true)}>発令を起案</button>
              </div>
            ) : null}
            {canEditPeople(user.role) ? (
              <form onSubmit={(e) => { e.preventDefault(); act({ type: "patchEmployee", actor: user, id: person.id, skill }); setSkill(""); }}>
                <label className="field"><span>資格を追加</span><input value={skill} onChange={(e) => setSkill(e.target.value)} /></label>
                <button type="submit" className="btn small">追加</button>
              </form>
            ) : null}
            {canEditPeople(user.role) && canSeePay(user, person) ? (
              <form onSubmit={(e) => { e.preventDefault(); act({ type: "patchEmployee", actor: user, id: person.id, commute: Number(commute) }); }}>
                <label className="field"><span>通勤手当（円）</span><input inputMode="numeric" value={commute} onChange={(e) => setCommute(e.target.value)} placeholder={String(person.commute)} required /></label>
                <button type="submit" className="btn small" disabled={state.payrollStatus === "confirmed"}>通勤手当を更新</button>
                {state.payrollStatus === "confirmed" ? <p className="quiet">給与が確定中です。解除してから変更できます。</p> : null}
              </form>
            ) : null}
          </section>
        ) : null}
      </div>
      {orderOpen && person ? (
        <OrderForm personId={person.id} onClose={() => setOrderOpen(false)} />
      ) : null}
    </div>
  );
}

function OrderForm({ personId, onClose }: { personId: string; onClose: () => void }) {
  const { state, user, act } = useLedger();
  const current = state.employees.find((e) => e.id === personId);
  const [employeeId, setEmployeeId] = useState(personId);
  const [kind, setKind] = useState<"異動" | "昇格">("異動");
  const [nextDept, setNextDept] = useState(current?.dept ?? DEPTS[0]);
  const [nextTitle, setNextTitle] = useState("");
  const [nextGrade, setNextGrade] = useState(current?.grade ?? "S1");
  const [effective, setEffective] = useState("2026-12-01");
  const [reason, setReason] = useState("");
  const target = useMemo(() => state.employees.find((e) => e.id === employeeId), [state.employees, employeeId]);
  if (!user) return null;
  return (
    <div className="modal-back" onClick={onClose}>
      <form
        className="modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          act({ type: "createPersonnel", actor: user, employeeId, kind, effective, nextDept, nextTitle, nextGrade, reason });
          onClose();
        }}
      >
        <h2>発令を起案</h2>
        <p className="quiet">承認は代表の黒川が行います。承認されると、所属と役職が人事台帳で変わります。</p>
        <label className="field"><span>対象</span>
          <select value={employeeId} onChange={(e) => { setEmployeeId(e.target.value); const next = state.employees.find((p) => p.id === e.target.value); if (next) { setNextDept(next.dept); setNextGrade(next.grade); } }}>
            {state.employees.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <div className="form-grid">
          <label className="field"><span>種別</span>
            <select value={kind} onChange={(e) => setKind(e.target.value as "異動" | "昇格")}>
              <option value="異動">異動</option>
              <option value="昇格">昇格</option>
            </select>
          </label>
          <label className="field"><span>発令日</span><input type="date" value={effective} onChange={(e) => setEffective(e.target.value)} required /></label>
        </div>
        <div className="form-grid">
          <label className="field"><span>部署</span>
            <select value={nextDept} onChange={(e) => setNextDept(e.target.value)}>{DEPTS.map((d) => <option key={d}>{d}</option>)}</select>
          </label>
          <label className="field"><span>等級</span>
            <select value={nextGrade} onChange={(e) => setNextGrade(e.target.value)}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select>
          </label>
        </div>
        <label className="field"><span>新しい役職</span><input value={nextTitle} onChange={(e) => setNextTitle(e.target.value)} placeholder={target ? `${target.title} の次` : ""} required /></label>
        <label className="field"><span>理由</span><textarea value={reason} onChange={(e) => setReason(e.target.value)} required /></label>
        <div className="row-actions">
          <button type="submit" className="btn primary">起案する</button>
          <button type="button" className="btn" onClick={onClose}>閉じる</button>
        </div>
      </form>
    </div>
  );
}
