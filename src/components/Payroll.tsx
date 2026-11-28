"use client";

import { useState } from "react";
import { canConfirmPayroll, seeAllPay } from "@/lib/access";
import { payslip as calcSlip } from "@/lib/calc";
import { EMPLOY_RATE, HEALTH_RATE, INCOME_RATE, OT_PREMIUM, PENSION_RATE } from "@/lib/company";
import { hoursLabel, yen } from "@/lib/format";
import type { Employee, Payslip } from "@/lib/types";
import { useLedger } from "./store";
import { ModuleHeader } from "./ui";

export function Payroll() {
  const { state, user, act } = useLedger();
  const [selected, setSelected] = useState(user?.id ?? "");
  const [ask, setAsk] = useState<"confirm" | "unlock" | null>(null);
  if (!user) return null;
  const people = seeAllPay(user.role) ? state.employees : [user];
  const current = people.find((p) => p.id === selected) ?? people[0];
  const slip = current ? slipOf(state.payrollStatus, state.payslips, current, state.attendance) : null;

  return (
    <div>
      <ModuleHeader
        kicker="給与"
        title="給与"
        sub={state.payrollStatus === "confirmed"
          ? "11月度は確定済みです。表示は確定時の金額で、仕訳が一つ立っています。"
          : "11月27日時点の見込です。確定すると、仕訳が一度だけ立ちます。社会保険と所得税はデモ用の簡便率です。"}
      />
      <div className="cols">
        <section className="card">
          <div className="table-wrap">
            <table>
              <thead><tr><th>社員</th><th className="num">時間外</th><th className="num">差引支給</th></tr></thead>
              <tbody>
                {people.map((person) => {
                  const row = slipOf(state.payrollStatus, state.payslips, person, state.attendance);
                  return (
                    <tr key={person.id} className="click" onClick={() => setSelected(person.id)}>
                      <td><span className="person"><img src={person.photo} alt="" />{person.name}</span></td>
                      <td className="num">{hoursLabel(row.otMinutes)}</td>
                      <td className="num">{yen(row.net)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {canConfirmPayroll(user.role) ? (
            <div className="row-actions">
              {state.payrollStatus === "open" ? (
                <button type="button" className="btn primary" onClick={() => setAsk("confirm")}>11月度の給与を確定</button>
              ) : (
                <button type="button" className="btn danger" onClick={() => setAsk("unlock")}>確定を解除</button>
              )}
            </div>
          ) : null}
        </section>
        {current && slip ? <Slip person={current} slip={slip} confirmed={state.payrollStatus === "confirmed"} /> : null}
      </div>
      {ask ? (
        <div className="modal-back" onClick={() => setAsk(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{ask === "confirm" ? "給与を確定する" : "確定を解除する"}</h2>
            <p>{ask === "confirm"
              ? "12人分の見込を確定し、給料手当・預金・預り金の仕訳を一度だけ起票します。"
              : "仕訳を取り消します。その後の勤怠と通勤手当は、見込に反映されます。"}</p>
            <div className="row-actions">
              <button type="button" className="btn primary" onClick={() => { act(ask === "confirm" ? { type: "confirmPayroll", actor: user } : { type: "unlockPayroll", actor: user }); setAsk(null); }}>実行する</button>
              <button type="button" className="btn" onClick={() => setAsk(null)}>やめる</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function slipOf(status: "open" | "confirmed", saved: Payslip[] | null, person: Employee, attendance: Parameters<typeof calcSlip>[1]): Payslip {
  if (status === "confirmed" && saved) return saved.find((row) => row.employeeId === person.id) ?? calcSlip(person, attendance);
  return calcSlip(person, attendance);
}

function Slip({ person, slip, confirmed }: { person: Employee; slip: Payslip; confirmed: boolean }) {
  return (
    <section className="card">
      <h2>{person.name}の明細</h2>
      <p className="quiet">{confirmed ? "確定額" : "見込"} · {person.dept}</p>
      <div className="slip">
        <div><span>基本給</span><span>{yen(slip.base)}</span></div>
        <div><span>時間外 {hoursLabel(slip.otMinutes)} × {OT_PREMIUM}</span><span>{yen(slip.otPay)}</span></div>
        <div><span>通勤手当</span><span>{yen(slip.commute)}</span></div>
        <div className="total"><span>総支給</span><span>{yen(slip.gross)}</span></div>
        <div><span>健康保険料 {HEALTH_RATE * 100}%</span><span>{yen(slip.health)}</span></div>
        <div><span>厚生年金 {PENSION_RATE * 100}%</span><span>{yen(slip.pension)}</span></div>
        <div><span>雇用保険 {EMPLOY_RATE * 100}%</span><span>{yen(slip.employ)}</span></div>
        <div><span>所得税 {INCOME_RATE * 100}%</span><span>{yen(slip.income)}</span></div>
        <div><span>住民税</span><span>{yen(slip.resident)}</span></div>
        <div className="total"><span>差引支給額</span><span>{yen(slip.net)}</span></div>
      </div>
      <p className="quiet">保険料は基本給を標準報酬の代わりにし、所得税は課税対象の5%です。等級表と源泉税額表は使っていません。時間外の基礎は月160時間です。</p>
    </section>
  );
}
