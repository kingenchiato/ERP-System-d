"use client";

import { useState } from "react";
import { canDecideExpense, seeAllExpenses } from "@/lib/access";
import { yen } from "@/lib/format";
import type { ExpenseCategory } from "@/lib/types";
import { useLedger } from "./store";
import { ModuleHeader, Pill, statusLabel, statusTone } from "./ui";

const CATEGORIES: ExpenseCategory[] = ["旅費交通費", "交際費", "消耗品費", "通信費"];

export function Expenses() {
  const { state, user, act } = useLedger();
  const [date, setDate] = useState("2026-11-27");
  const [category, setCategory] = useState<ExpenseCategory>("旅費交通費");
  const [amount, setAmount] = useState("");
  const [payee, setPayee] = useState("");
  const [description, setDescription] = useState("");
  const [comment, setComment] = useState("");
  if (!user) return null;
  const rows = seeAllExpenses(user.role) ? state.expenses : state.expenses.filter((row) => row.employeeId === user.id);

  return (
    <div>
      <ModuleHeader kicker="経費" title="経費" sub="承認すると、預金と費用の仕訳になります。10万円以上は代表、それ以外は経理部長が判断します。" />
      <div className="cols">
        <section className="card">
          <div className="table-wrap">
            <table>
              <thead><tr><th>日付</th><th>内容</th><th>状態</th><th className="num">金額</th></tr></thead>
              <tbody>
                {rows.map((row) => {
                  const who = state.employees.find((e) => e.id === row.employeeId);
                  const approver = state.employees.find((e) => e.id === row.approverId);
                  return (
                    <tr key={row.id}>
                      <td>{row.date}<br /><span className="quiet">{who?.name}</span></td>
                      <td>{row.category}<br /><span className="quiet">{row.description} / {row.payee}</span>{row.comment ? <><br /><span className="quiet">{row.comment}</span></> : null}</td>
                      <td><Pill tone={statusTone(row.status)}>{statusLabel(row.status)}</Pill><br /><span className="quiet">判断 {approver?.name}</span></td>
                      <td className="num">{yen(row.amount)}
                        {row.status === "pending" && canDecideExpense(user, row.approverId) ? (
                          <div className="row-actions">
                            <button type="button" className="btn small primary" onClick={() => act({ type: "decideExpense", actor: user, id: row.id, decision: "approved", comment })}>承認</button>
                            <button type="button" className="btn small danger" onClick={() => act({ type: "decideExpense", actor: user, id: row.id, decision: "rejected", comment })}>差し戻す</button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {user.role === "finance" || user.role === "executive" ? (
            <label className="field" style={{ marginTop: 12 }}><span>差し戻しの理由（承認時は空でよい）</span><input value={comment} onChange={(e) => setComment(e.target.value)} /></label>
          ) : null}
        </section>
        <section className="card">
          <h2>経費を申請</h2>
          <form onSubmit={(e) => {
            e.preventDefault();
            act({ type: "requestExpense", actor: user, category, amount: Number(amount), date, payee, description });
            setAmount(""); setPayee(""); setDescription("");
          }}>
            <div className="form-grid">
              <label className="field"><span>日付</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
              <label className="field"><span>区分</span>
                <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
            </div>
            <label className="field"><span>金額（円）</span><input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
            <label className="field"><span>支払先</span><input value={payee} onChange={(e) => setPayee(e.target.value)} required /></label>
            <label className="field"><span>内容</span><input value={description} onChange={(e) => setDescription(e.target.value)} required /></label>
            <button className="btn primary" type="submit">申請する</button>
          </form>
        </section>
      </div>
    </div>
  );
}
