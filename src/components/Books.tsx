"use client";

import { useState } from "react";
import { canPostJournal } from "@/lib/access";
import { bsDifference, netIncome, operatingIncome, signedBalance, trial } from "@/lib/calc";
import { ACCOUNTS } from "@/lib/company";
import { accountName } from "@/lib/company";
import { yen } from "@/lib/format";
import type { JournalLine } from "@/lib/types";
import { useLedger } from "./store";
import { ModuleHeader, Pill } from "./ui";

export function Books() {
  const { state, user } = useLedger();
  const [mode, setMode] = useState<"year" | "month">("year");
  const [open, setOpen] = useState(false);
  if (!user) return null;
  const from = mode === "year" ? "2026-04-01" : "2026-11-01";
  const to = "2026-11-30";
  const pl = state.journals.filter((j) => j.date >= from && j.date <= to);
  const books = trial(pl);
  const all = trial(state.journals);
  const sales = signedBalance("400", books);
  const cogs = signedBalance("500", books);
  const sga = ACCOUNTS.filter((a) => a.type === "expense" && a.code !== "500");
  const profit = operatingIncome(pl);
  const diff = bsDifference(state.journals);
  const income = netIncome(state.journals);

  return (
    <div>
      <ModuleHeader kicker="会計" title="会計" sub="仕訳から試算表を組んでいます。貸借が合わない仕訳は置けません。棚卸資産は、出荷・入庫・棚卸調整だけが動かします。" />
      <div className="row-actions" style={{ marginBottom: 12 }}>
        <button type="button" className={mode === "year" ? "btn primary" : "btn"} onClick={() => setMode("year")}>年度（4–11月）</button>
        <button type="button" className={mode === "month" ? "btn primary" : "btn"} onClick={() => setMode("month")}>11月だけ</button>
        {canPostJournal(user.role) ? <button type="button" className="btn" onClick={() => setOpen(true)}>仕訳を起票</button> : null}
        <Pill tone={diff === 0 ? "pine" : "shu"}>{diff === 0 ? "貸借一致" : `貸借差額 ${yen(diff)}`}</Pill>
      </div>
      {mode === "month" ? <p className="quiet">11月の売上は、出荷済みの受注と連動しています。4月から10月は月次の概算です。</p> : null}
      <div className="split">
        <section className="card">
          <h2>損益</h2>
          <Line label="売上高" amount={sales} />
          <Line label="売上原価" amount={cogs} />
          <Line label="売上総利益" amount={sales - cogs} strong />
          {sga.map((account) => {
            const amount = signedBalance(account.code, books);
            return amount ? <Line key={account.code} label={account.name} amount={amount} /> : null;
          })}
          <Line label="営業利益" amount={profit} strong />
        </section>
        <section className="card">
          <h2>財政状態（全仕訳）</h2>
          {ACCOUNTS.filter((a) => a.type === "asset").map((a) => <Maybe key={a.code} label={a.name} amount={signedBalance(a.code, all)} />)}
          <Line label="資産合計" amount={sumType(all, "asset")} strong />
          {ACCOUNTS.filter((a) => a.type === "liability").map((a) => <Maybe key={a.code} label={a.name} amount={signedBalance(a.code, all)} />)}
          {ACCOUNTS.filter((a) => a.type === "equity").map((a) => <Maybe key={a.code} label={a.name} amount={signedBalance(a.code, all)} />)}
          <Line label="当期純利益" amount={income} />
          <Line label="負債・純資産・当期利益" amount={sumType(all, "liability") + sumType(all, "equity") + income} strong />
        </section>
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <h2>仕訳</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>日付</th><th>摘要</th><th className="num">金額</th><th></th></tr></thead>
            <tbody>
              {state.journals.slice(0, 20).map((journal) => (
                <JournalRow key={journal.id} id={journal.id} />
              ))}
            </tbody>
          </table>
        </div>
        {state.journals.length > 20 ? <p className="quiet">新しい20件を表示しています。</p> : null}
      </section>
      {open ? <JournalForm onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

function sumType(books: ReturnType<typeof trial>, type: "asset" | "liability" | "equity"): number {
  return ACCOUNTS.filter((a) => a.type === type).reduce((sum, a) => sum + signedBalance(a.code, books), 0);
}

function Line({ label, amount, strong }: { label: string; amount: number; strong?: boolean }) {
  return <div className="check"><span>{strong ? <strong>{label}</strong> : label}</span><span>{yen(amount)}</span></div>;
}

function Maybe({ label, amount }: { label: string; amount: number }) {
  if (!amount) return null;
  return <Line label={label} amount={amount} />;
}

function JournalRow({ id }: { id: string }) {
  const { state, user, act } = useLedger();
  const journal = state.journals.find((j) => j.id === id);
  const [open, setOpen] = useState(false);
  if (!journal || !user) return null;
  const amount = journal.lines.reduce((sum, line) => sum + line.debit, 0);
  return (
    <>
      <tr className="click" onClick={() => setOpen((v) => !v)}>
        <td>{journal.date}</td>
        <td>{journal.description}<br /><span className="quiet">{journal.source}</span></td>
        <td className="num">{yen(amount)}</td>
        <td>{journal.source === "manual" && canPostJournal(user.role) ? <button type="button" className="btn small" onClick={(e) => { e.stopPropagation(); act({ type: "reverseJournal", actor: user, id: journal.id }); }}>逆仕訳</button> : null}</td>
      </tr>
      {open ? (
        <tr>
          <td colSpan={4}>
            {journal.lines.map((line, index) => (
              <div key={index} className="check"><span>{line.account} {accountName(line.account)}</span><span>{line.debit ? `借方 ${yen(line.debit)}` : `貸方 ${yen(line.credit)}`}</span></div>
            ))}
          </td>
        </tr>
      ) : null}
    </>
  );
}

function JournalForm({ onClose }: { onClose: () => void }) {
  const { user, act } = useLedger();
  const [date, setDate] = useState("2026-11-27");
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<JournalLine[]>([
    { account: "540", debit: 0, credit: 0 },
    { account: "110", debit: 0, credit: 0 },
  ]);
  if (!user) return null;
  const debit = lines.reduce((sum, line) => sum + line.debit, 0);
  const credit = lines.reduce((sum, line) => sum + line.credit, 0);
  const choices = ACCOUNTS.filter((a) => a.code !== "130");
  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); const result = act({ type: "postJournal", actor: user, date, description, lines }); if (!result.error) onClose(); }}>
        <h2>仕訳を起票</h2>
        <div className="form-grid">
          <label className="field"><span>日付</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
          <label className="field"><span>摘要</span><input value={description} onChange={(e) => setDescription(e.target.value)} required /></label>
        </div>
        {lines.map((line, index) => (
          <div className="form-grid" key={index}>
            <label className="field"><span>勘定</span>
              <select value={line.account} onChange={(e) => setLines(lines.map((row, i) => i === index ? { ...row, account: e.target.value } : row))}>
                {choices.map((a) => <option key={a.code} value={a.code}>{a.code} {a.name}</option>)}
              </select>
            </label>
            <label className="field"><span>借方</span><input inputMode="numeric" value={line.debit || ""} onChange={(e) => setLines(lines.map((row, i) => i === index ? { ...row, debit: Number(e.target.value || 0), credit: Number(e.target.value || 0) > 0 ? 0 : row.credit } : row))} /></label>
            <label className="field"><span>貸方</span><input inputMode="numeric" value={line.credit || ""} onChange={(e) => setLines(lines.map((row, i) => i === index ? { ...row, credit: Number(e.target.value || 0), debit: Number(e.target.value || 0) > 0 ? 0 : row.debit } : row))} /></label>
          </div>
        ))}
        <p className={debit === credit && debit > 0 ? "quiet" : "warn"}>借方 {yen(debit)} / 貸方 {yen(credit)} / 差額 {yen(debit - credit)}</p>
        <div className="row-actions">
          <button type="button" className="btn small" onClick={() => setLines([...lines, { account: "540", debit: 0, credit: 0 }])}>行を足す</button>
          <button type="submit" className="btn primary" disabled={debit !== credit || debit <= 0}>起票する</button>
          <button type="button" className="btn" onClick={onClose}>閉じる</button>
        </div>
      </form>
    </div>
  );
}
