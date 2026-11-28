"use client";

import { useState } from "react";
import { inbox } from "@/lib/access";
import { cashBalance, leaveUsed, monthOvertime, monthlySales, operatingIncome, overtimeWatch, payslip, yearOvertime } from "@/lib/calc";
import { BUSINESS_DATE, OT_YEAR_LIMIT } from "@/lib/company";
import { hoursLabel, jpStamp, monthLimitLabel, yen } from "@/lib/format";
import type { ModuleId } from "@/lib/types";
import { useLedger } from "./store";
import { ModuleHeader, Pill } from "./ui";

export function Today({ onOpen }: { onOpen: (id: ModuleId) => void }) {
  const { state, user, act } = useLedger();
  const [time, setTime] = useState("18:20");
  if (!user) return null;
  const slip = state.payrollStatus === "confirmed"
    ? state.payslips?.find((row) => row.employeeId === user.id) ?? payslip(user, state.attendance)
    : payslip(user, state.attendance);
  const month = monthOvertime(state.attendance, user.id);
  const year = yearOvertime(user, state.attendance);
  const watch = overtimeWatch(state);
  const waiting = inbox(state, user);
  const cash = cashBalance(state.journals);
  const profit = operatingIncome(state.journals, "2026-04-01", "2026-11-30");
  const bars = monthlySales(state.journals);
  const max = Math.max(...bars.map((bar) => bar.amount), 1);
  const punch = state.attendance.find((row) => row.employeeId === user.id && row.date === BUSINESS_DATE);
  const openTickets = state.tickets.filter((ticket) => ticket.status !== "完了").length;
  const money = user.role === "executive" || user.role === "finance";

  return (
    <div>
      <ModuleHeader
        kicker="今日"
        title={`${user.name.split(" ")[0]}さん`}
        sub="いま、台帳が注意を向けているところです。数字は、それぞれの台帳からその場で組んでいます。"
      />
      <div className="stats">
        {money ? (
          <>
            <article className="stat gold"><span>普通預金</span><b>{yen(cash)}</b><small>仕訳の残高</small></article>
            <article className="stat pine"><span>年度の営業利益</span><b>{yen(profit)}</b><small>4月から本日まで</small></article>
          </>
        ) : (
          <>
            <article className="stat gold"><span>{state.payrollStatus === "confirmed" ? "11月の差引支給" : "11月の支給見込"}</span><b>{yen(slip.net)}</b><small>総支給 {yen(slip.gross)}</small></article>
            <article className="stat sea"><span>自分の時間外</span><b>{hoursLabel(month)}</b><small>{monthLimitLabel(month)}</small></article>
          </>
        )}
        <article className={waiting.length ? "stat shu" : "stat"}>
          <span>自分の判断</span><b>{waiting.length}</b><small>件、待っています</small>
        </article>
        <article className={watch.length ? "stat shu" : "stat pine"}>
          <span>36協定</span><b>{watch.length}</b><small>{user.role === "consultant" ? `未完了の障害 ${openTickets}` : "人が月45時間を超過"}</small>
        </article>
      </div>
      <div className="cols">
        <div className="stack">
          <section className="card">
            <h2>11月27日の勤怠</h2>
            {punch?.kind === "leave" ? <p>本日は休暇です。</p> : null}
            {punch && punch.kind !== "leave" && punch.start && punch.end ? <p>出勤 {punch.start}、退勤 {punch.end}。記録済みです。</p> : null}
            {punch?.kind !== "leave" && !(punch?.start && punch?.end) ? (
              <form onSubmit={(e) => { e.preventDefault(); act({ type: "punch", actor: user, time }); }}>
                <p className="quiet">{punch?.start ? `出勤 ${punch.start}。退勤時刻を記録すると、時間外が給与の見込に入ります。` : "出勤時刻を記録します。"}</p>
                <FieldTime time={time} setTime={setTime} />
                <button type="submit" className="btn primary">{punch?.start ? "退勤を記録" : "出勤を記録"}</button>
              </form>
            ) : null}
            <p className="quiet">年累計（4–10月の実績＋11月） {hoursLabel(year)} / 360時間{year >= OT_YEAR_LIMIT ? " を超過" : ""}</p>
          </section>
          {money ? (
            <section className="card">
              <h2>月次の売上</h2>
              <p className="quiet">4月から10月は月次の概算、11月は出荷した受注だけです。</p>
              <div className="bars" aria-hidden>
                {bars.map((bar) => (
                  <div className="bar" key={bar.key}>
                    <i style={{ height: `${Math.max(4, (bar.amount / max) * 72)}px` }} />
                    <span>{bar.label}</span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          <section className="card">
            <h2>36協定で見る人</h2>
            {watch.length === 0 ? <p className="empty">月45時間を超えている人はいません。</p> : null}
            {watch.map((row) => (
              <div className="check" key={row.employee.id}>
                <span className="person"><img src={row.employee.photo} alt="" /><span>{row.employee.name}<br /><em className="quiet">{row.employee.dept}</em></span></span>
                <span>{hoursLabel(row.month)} <Pill tone="shu">{monthLimitLabel(row.month)}</Pill></span>
              </div>
            ))}
            <div className="row-actions">
              <button type="button" className="btn small" onClick={() => onOpen("time")}>勤怠を開く</button>
            </div>
          </section>
        </div>
        <div className="stack">
          <section className="card">
            <h2>判断を待っているもの</h2>
            {waiting.length === 0 ? <p className="empty">いま、あなたの判断を待っているものはありません。</p> : null}
            {waiting.slice(0, 4).map((item) => (
              <div className="check" key={item.key}>
                <span>{item.title}<br /><em className="quiet">{item.meta}</em></span>
                {item.amount ? <b>{yen(item.amount)}</b> : null}
              </div>
            ))}
            <div className="row-actions">
              <button type="button" className="btn small" onClick={() => onOpen("approvals")}>承認を開く</button>
            </div>
          </section>
          {user.role === "consultant" || user.role === "executive" ? (
            <section className="card">
              <h2>導入の工程</h2>
              {state.projects.map((project) => (
                <div className="check" key={project.id}>
                  <span>{project.client}<br /><em className="quiet">{project.name}</em></span>
                  <Pill tone={project.phase === "稼働" ? "pine" : "sea"}>{project.phase}</Pill>
                </div>
              ))}
              <div className="row-actions">
                <button type="button" className="btn small" onClick={() => onOpen("care")}>導入・保守を開く</button>
              </div>
            </section>
          ) : null}
          <section className="card">
            <h2>直近の記録</h2>
            {state.audit.slice(0, 5).map((row) => (
              <div className="check" key={row.id}>
                <span>{state.employees.find((e) => e.id === row.actorId)?.name ?? "台帳"} · {row.text}</span>
                <em className="quiet">{jpStamp(row.at)}</em>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}

function FieldTime({ time, setTime }: { time: string; setTime: (value: string) => void }) {
  return (
    <label className="field">
      <span>時刻</span>
      <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
    </label>
  );
}
