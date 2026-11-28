"use client";

import { useState } from "react";
import { seeAllTime } from "@/lib/access";
import { dayMinutes, leaveUsed, monthOvertime, yearOvertime } from "@/lib/calc";
import { BUSINESS_DATE, HOLIDAYS } from "@/lib/company";
import { hoursLabel, isBusinessDay, monthLimitLabel, weekday } from "@/lib/format";
import { useLedger } from "./store";
import { ModuleHeader, Pill } from "./ui";

export function Time() {
  const { state, user, act } = useLedger();
  const [employeeId, setEmployeeId] = useState(user?.id ?? "");
  const [picked, setPicked] = useState(BUSINESS_DATE);
  const [time, setTime] = useState("18:20");
  const [leaveType, setLeaveType] = useState<"年次有給" | "慶弔">("年次有給");
  const [from, setFrom] = useState("2026-12-08");
  const [to, setTo] = useState("2026-12-08");
  const [reason, setReason] = useState("");
  if (!user) return null;
  const viewing = seeAllTime(user.role) ? employeeId : user.id;
  const person = state.employees.find((e) => e.id === viewing) ?? user;
  const rows = state.attendance.filter((row) => row.employeeId === person.id && row.date.startsWith("2026-11"));
  const month = monthOvertime(state.attendance, person.id);
  const lead = (new Date(2026, 10, 1).getDay() + 6) % 7;
  const cells = [...Array(lead).fill(null), ...Array.from({ length: 30 }, (_, i) => i + 1)];
  const pickedRow = rows.find((row) => row.date === picked);
  const selfPunch = state.attendance.find((row) => row.employeeId === user.id && row.date === BUSINESS_DATE);

  return (
    <div>
      <ModuleHeader kicker="勤怠" title="勤怠" sub="2026年11月の勤務です。所定は9:00–18:00、休憩60分。時間外は、未確定の給与見込にそのまま入ります。" />
      <div className="stats">
        <article className={month >= 45 * 60 ? "stat shu" : "stat sea"}><span>{person.name}の時間外</span><b>{hoursLabel(month)}</b><small>{monthLimitLabel(month)}</small></article>
        <article className="stat"><span>年累計</span><b>{hoursLabel(yearOvertime(person, state.attendance))}</b><small>4–10月の実績を含む</small></article>
        <article className="stat pine"><span>有給残</span><b>{person.leaveGrant - leaveUsed(state.leaves, person.id)}</b><small>付与 {person.leaveGrant}日</small></article>
      </div>
      <div className="cols">
        <section className="card">
          {seeAllTime(user.role) ? (
            <label className="field">
              <span>社員</span>
              <select value={person.id} onChange={(e) => setEmployeeId(e.target.value)}>
                {state.employees.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.dept}</option>)}
              </select>
            </label>
          ) : null}
          <div className="cal">
            {["月", "火", "水", "木", "金", "土", "日"].map((d) => <div key={d} className="dow">{d}</div>)}
            {cells.map((day, index) => {
              if (!day) return <div key={`b-${index}`} />;
              const date = `2026-11-${String(day).padStart(2, "0")}`;
              const row = rows.find((item) => item.date === date);
              const holiday = !isBusinessDay(date);
              const cls = ["day", date === BUSINESS_DATE ? "today" : "", row?.kind === "leave" ? "leave" : "", row?.kind === "remote" ? "remote" : "", holiday ? "holiday" : ""].filter(Boolean).join(" ");
              const mins = row ? dayMinutes(row).overtime : 0;
              return (
                <button key={date} type="button" className={cls} onClick={() => setPicked(date)}>
                  <strong>{day}</strong>
                  <em>{row?.kind === "leave" ? "休暇" : row?.kind === "remote" ? "在宅" : holiday ? (HOLIDAYS.has(date) ? "祝日" : "休日") : mins ? `外 ${mins}分` : row?.end ? "所定" : date > BUSINESS_DATE ? "" : row?.start ? "勤務中" : ""}</em>
                </button>
              );
            })}
          </div>
        </section>
        <div className="stack">
          <section className="card">
            <h2>{picked}（{weekday(picked)}）</h2>
            {!pickedRow ? <p className="quiet">{isBusinessDay(picked) ? "まだ記録がありません。" : "休日です。"}</p> : null}
            {pickedRow?.kind === "leave" ? <p>休暇です。</p> : null}
            {pickedRow && pickedRow.kind !== "leave" ? (
              <p>出勤 {pickedRow.start ?? "—"} · 退勤 {pickedRow.end ?? "未了"} · 時間外 {hoursLabel(dayMinutes(pickedRow).overtime)}</p>
            ) : null}
            {person.id === user.id && picked === BUSINESS_DATE && selfPunch?.kind !== "leave" && !selfPunch?.end ? (
              <form onSubmit={(e) => { e.preventDefault(); act({ type: "punch", actor: user, time }); }}>
                <label className="field"><span>時刻</span><input type="time" value={time} onChange={(e) => setTime(e.target.value)} required /></label>
                <button className="btn primary" type="submit">{selfPunch?.start ? "退勤を記録" : "出勤を記録"}</button>
              </form>
            ) : null}
          </section>
          <section className="card">
            <h2>休暇を申請</h2>
            <form onSubmit={(e) => { e.preventDefault(); act({ type: "requestLeave", actor: user, leaveType, from, to, reason }); }}>
              <label className="field"><span>種別</span>
                <select value={leaveType} onChange={(e) => setLeaveType(e.target.value as "年次有給" | "慶弔")}>
                  <option value="年次有給">年次有給</option>
                  <option value="慶弔">慶弔</option>
                </select>
              </label>
              <div className="form-grid">
                <label className="field"><span>開始</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} required /></label>
                <label className="field"><span>終了</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} required /></label>
              </div>
              <label className="field"><span>理由</span><input value={reason} onChange={(e) => setReason(e.target.value)} required /></label>
              <button className="btn primary" type="submit">申請する</button>
            </form>
            <div style={{ marginTop: 12 }}>
              {state.leaves.filter((leave) => leave.employeeId === user.id).map((leave) => (
                <p key={leave.id}>{leave.from} {leave.type} {leave.days}日 <Pill tone={leave.status === "approved" ? "pine" : leave.status === "rejected" ? "shu" : "gold"}>{leave.status === "pending" ? "判断待ち" : leave.status === "approved" ? "承認済み" : "差し戻し"}</Pill></p>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
