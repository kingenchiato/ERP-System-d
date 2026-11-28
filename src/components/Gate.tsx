"use client";

import { COMPANY } from "@/lib/company";
import { ROLE_LABEL, businessLabel } from "@/lib/format";
import { useLedger } from "./store";
import { Seal } from "./ui";

const ORDER = ["kurokawa", "fujita", "aoki", "shiraishi", "mori"];

export function Gate({ onEnter }: { onEnter: (id: string) => void }) {
  const { state } = useLedger();
  const people = ORDER.map((id) => state.employees.find((e) => e.id === id)).filter((e) => e !== undefined);

  return (
    <section className="gate">
      <div className="gate-inner">
        <Seal />
        <p className="kicker">今日の台帳を開く人</p>
        <h1>誰として見るか。</h1>
        <p className="module-sub">
          {COMPANY.name}の業務日付は{businessLabel()}です。見える範囲は人によって違います。あとから切り替えられます。
        </p>
        <div className="gate-grid">
          {people.map((person) => (
            <button key={person.id} type="button" className="who" onClick={() => onEnter(person.id)}>
              <img src={person.photo} alt={person.name} />
              <strong>{person.name}</strong>
              <span>{person.title}</span>
              <small>{ROLE_LABEL[person.role]}</small>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
