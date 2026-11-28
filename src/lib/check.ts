import { cashBalance, health, inventoryValue, monthOvertime, novemberSales, operatingIncome, payslip, shippedTotal } from "./calc";
import { reduce } from "./reducer";
import { buildSeed } from "./seed";

let failed = 0;

function assert(cond: boolean, msg: string) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", msg);
  } else {
    console.log("ok", msg);
  }
}

const seed = buildSeed();
const by = (id: string) => seed.employees.find((e) => e.id === id)!;
const fujita = by("fujita");
const kurokawa = by("kurokawa");
const mori = by("mori");
const aoki = by("aoki");
const shiraishi = by("shiraishi");

assert(health(seed).length === 0, `seed ${health(seed).join(" / ")}`);
assert(cashBalance(seed.journals) > 0, "cash positive");
assert(operatingIncome(seed.journals, "2026-04-01", "2026-11-30") > 0, "profit positive");
assert(monthOvertime(seed.attendance, "inoue") > 45 * 60, "inoue over 45h");
assert(monthOvertime(seed.attendance, "tamura") > 45 * 60, "tamura over 45h");
assert(payslip(by("hayashi"), seed.attendance).net > 0, "hayashi net");
assert(novemberSales(seed.journals) === shippedTotal(seed.salesOrders), "opening sales tie");

let state = seed;
let result = reduce(state, {
  type: "postJournal",
  actor: fujita,
  date: "2026-11-27",
  description: "不一致",
  lines: [
    { account: "540", debit: 100, credit: 0 },
    { account: "110", debit: 0, credit: 50 },
  ],
});
assert(Boolean(result.error), "unbalanced blocked");
assert(result.state === state, "unbalanced keeps state");

result = reduce(state, { type: "ship", actor: mori, id: "SO-2418" });
assert(Boolean(result.error), "staff cannot ship");

result = reduce(state, { type: "ship", actor: fujita, id: "SO-2418" });
assert(!result.error, `ship ${result.error ?? ""}`);
state = result.state;
assert(state.items.find((i) => i.id === "a12")?.qty === 204, "stock after ship");
assert(health(state).length === 0, `health ship ${health(state).join(" / ")}`);

result = reduce(state, { type: "decidePurchase", actor: kurokawa, id: "PO-130", decision: "approved", comment: "" });
assert(!result.error, `approve po ${result.error ?? ""}`);
state = result.state;
result = reduce(state, { type: "receive", actor: fujita, id: "PO-130" });
assert(!result.error, `receive ${result.error ?? ""}`);
state = result.state;
assert(state.items.find((i) => i.id === "a12")?.qty === 254, "stock after receive");
assert(health(state).length === 0, `health receive ${health(state).join(" / ")}`);

const cash = cashBalance(state.journals);
result = reduce(state, { type: "decideExpense", actor: fujita, id: "ex-101", decision: "approved", comment: "" });
assert(!result.error, `expense ${result.error ?? ""}`);
state = result.state;
assert(cashBalance(state.journals) === cash - 12840, "cash moved");
assert(health(state).length === 0, `health expense ${health(state).join(" / ")}`);

result = reduce(state, { type: "decideLeave", actor: aoki, id: "lv-3", decision: "approved", comment: "" });
assert(!result.error, `leave ${result.error ?? ""}`);
state = result.state;
assert(state.attendance.some((a) => a.employeeId === "mori" && a.date === "2026-12-04" && a.kind === "leave"), "leave posted");

result = reduce(state, { type: "decidePersonnel", actor: kurokawa, id: "HR-12", decision: "approved", comment: "" });
assert(!result.error, `personnel ${result.error ?? ""}`);
state = result.state;
assert(state.employees.find((e) => e.id === "kudo")?.title === "品質保証主任", "title changed");

result = reduce(state, { type: "punch", actor: mori, time: "18:30" });
assert(!result.error, `punch ${result.error ?? ""}`);
state = result.state;

result = reduce(state, { type: "confirmPayroll", actor: fujita });
assert(!result.error, `payroll ${result.error ?? ""}`);
state = result.state;
assert(state.journals.filter((j) => j.source === "payroll:2026-11").length === 1, "one payroll journal");
assert(health(state).length === 0, `health payroll ${health(state).join(" / ")}`);
result = reduce(state, { type: "confirmPayroll", actor: fujita });
assert(Boolean(result.error), "double confirm blocked");
result = reduce(state, { type: "unlockPayroll", actor: kurokawa });
state = result.state;
assert(state.payrollStatus === "open" && health(state).length === 0, "unlock");

result = reduce(state, { type: "adjustStock", actor: fujita, itemId: "p1", delta: -1000, reason: "壊す" });
assert(Boolean(result.error), "negative stock blocked");
result = reduce(state, { type: "adjustStock", actor: fujita, itemId: "p1", delta: 5, reason: "実地" });
assert(!result.error, `adjust ${result.error ?? ""}`);
state = result.state;
assert(health(state).length === 0, `health adjust ${health(state).join(" / ")}`);
assert(inventoryValue(state.items) > 0, "inventory");

result = reduce(state, { type: "setTest", actor: shiraishi, id: "ts-4", status: "不合格", note: "" });
assert(Boolean(result.error), "failed test needs note");
result = reduce(state, { type: "createSales", actor: fujita, customerId: "c-sagami", due: "2026-12-20", lines: [{ itemId: "c3", qty: 2, price: 16400 }] });
assert(!result.error, `draft ${result.error ?? ""}`);
state = result.state;
const draftId = state.salesOrders[0].id;
result = reduce(state, { type: "confirmSales", actor: fujita, id: draftId });
state = result.state;
result = reduce(state, { type: "ship", actor: fujita, id: draftId });
state = result.state;
assert(!result.error && health(state).length === 0, `new ship ${result.error ?? ""} ${health(state).join(" / ")}`);
assert(novemberSales(state.journals) === shippedTotal(state.salesOrders), "sales stay tied");

console.log("inoue", monthOvertime(seed.attendance, "inoue"), "tamura", monthOvertime(seed.attendance, "tamura"));
console.log("profit", operatingIncome(seed.journals, "2026-04-01", "2026-11-30"), "cash", cashBalance(seed.journals));
if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log("all checks passed");
