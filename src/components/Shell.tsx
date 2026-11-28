"use client";

import { useEffect, useState } from "react";
import { inbox, modulesFor } from "@/lib/access";
import { COMPANY } from "@/lib/company";
import { ROLE_LABEL, businessLabel } from "@/lib/format";
import type { Employee, ModuleId } from "@/lib/types";
import { About } from "./About";
import { Approvals } from "./Approvals";
import { Books } from "./Books";
import { Care } from "./Care";
import { Expenses } from "./Expenses";
import { Payroll } from "./Payroll";
import { People } from "./People";
import { Time } from "./Time";
import { Today } from "./Today";
import { Trade } from "./Trade";
import { useLedger } from "./store";
import { Seal } from "./ui";

const LABEL: Record<ModuleId, string> = {
  today: "今日",
  people: "人事",
  time: "勤怠",
  payroll: "給与",
  expenses: "経費",
  books: "会計",
  sales: "販売",
  buying: "購買",
  stock: "在庫",
  approvals: "承認",
  care: "導入・保守",
  about: "設計",
};

export function Shell({ user, onSwitch }: { user: Employee; onSwitch: () => void }) {
  const { state, reset } = useLedger();
  const modules = modulesFor(user.role);
  const [module, setModule] = useState<ModuleId>("today");
  const [confirmReset, setConfirmReset] = useState(false);
  const waiting = inbox(state, user).length;

  useEffect(() => {
    if (!modules.includes(module)) setModule("today");
  }, [modules, module]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setConfirmReset(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <Seal light />
          <div>
            <strong>清和</strong>
            <em>統合基幹</em>
          </div>
        </div>
        <nav className="nav" aria-label="台帳">
          {modules.map((id, index) => (
            <button key={id} type="button" className={module === id ? "nav-btn active" : "nav-btn"} onClick={() => setModule(id)}>
              <small>{String(index + 1).padStart(2, "0")}</small>
              {LABEL[id]}
              {id === "approvals" && waiting > 0 ? <span className="badge">{waiting}</span> : null}
            </button>
          ))}
        </nav>
        <div className="side-user">
          <img src={user.photo} alt="" />
          <div>
            <strong>{user.name}</strong>
            <span>{ROLE_LABEL[user.role]}</span>
          </div>
        </div>
        <div className="side-foot">
          <button type="button" className="btn ghost small" onClick={onSwitch}>人を切り替える</button>
          <button type="button" className="btn ghost small" onClick={() => setConfirmReset(true)}>初期化</button>
        </div>
      </aside>
      <div className="workspace">
        <div className="topbar">
          <span><strong>{COMPANY.name}</strong> · {COMPANY.hq}</span>
          <span>業務日付 {businessLabel()} · {COMPANY.fiscal}</span>
        </div>
        <main className="content">
          {module === "today" && <Today onOpen={setModule} />}
          {module === "people" && <People />}
          {module === "time" && <Time />}
          {module === "payroll" && <Payroll />}
          {module === "expenses" && <Expenses />}
          {module === "books" && <Books />}
          {module === "sales" && <Trade mode="sales" />}
          {module === "buying" && <Trade mode="buying" />}
          {module === "stock" && <Trade mode="stock" />}
          {module === "approvals" && <Approvals />}
          {module === "care" && <Care />}
          {module === "about" && <About />}
        </main>
      </div>
      {confirmReset ? (
        <div className="modal-back" onClick={() => setConfirmReset(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>台帳を初期状態に戻す</h2>
            <p>いま加えた申請、出荷、仕訳は消えます。最初の11月27日に戻ります。</p>
            <div className="row-actions">
              <button type="button" className="btn danger" onClick={() => { reset(); setConfirmReset(false); }}>戻す</button>
              <button type="button" className="btn" onClick={() => setConfirmReset(false)}>やめる</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
