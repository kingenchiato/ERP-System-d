import { purchaseAmount } from "./calc";
import type { Employee, LedgerState, ModuleId, Role } from "./types";

export function modulesFor(role: Role): ModuleId[] {
  if (role === "executive" || role === "finance") {
    return ["today", "people", "time", "payroll", "expenses", "books", "sales", "buying", "stock", "approvals", "care", "about"];
  }
  if (role === "consultant") {
    return ["today", "people", "time", "payroll", "approvals", "care", "about"];
  }
  return ["today", "people", "time", "payroll", "expenses", "approvals", "care", "about"];
}

export function canSeePay(viewer: Employee, target: Employee): boolean {
  if (viewer.id === target.id) return true;
  return viewer.role === "executive" || viewer.role === "hr" || viewer.role === "finance";
}

export function canEditPeople(role: Role): boolean {
  return role === "executive" || role === "hr";
}

export function canPostJournal(role: Role): boolean {
  return role === "executive" || role === "finance";
}

export function canTrade(role: Role): boolean {
  return role === "executive" || role === "finance";
}

export function canAdjust(role: Role): boolean {
  return role === "executive" || role === "finance";
}

export function canConfirmPayroll(role: Role): boolean {
  return role === "executive" || role === "finance";
}

export function canEditCare(role: Role): boolean {
  return role === "executive" || role === "consultant";
}

export function canDecideLeave(actor: Employee, approverId: string): boolean {
  return actor.role === "executive" || actor.role === "hr" || actor.id === approverId;
}

export function canDecideExpense(actor: Employee, approverId: string): boolean {
  if (actor.role === "executive") return true;
  return actor.role === "finance" && actor.id === approverId;
}

export function canDecidePurchase(actor: Employee, approverId: string): boolean {
  if (actor.role === "executive") return true;
  return actor.role === "finance" && actor.id === approverId;
}

export function canDecidePersonnel(role: Role): boolean {
  return role === "executive";
}

export function seeAllTime(role: Role): boolean {
  return role !== "staff";
}

export function seeAllPay(role: Role): boolean {
  return role === "executive" || role === "hr" || role === "finance";
}

export function seeAllExpenses(role: Role): boolean {
  return role === "executive" || role === "hr" || role === "finance";
}

export type InboxItem = {
  key: string;
  kind: "休暇" | "経費" | "発注" | "発令";
  id: string;
  title: string;
  meta: string;
  amount?: number;
};

export function inbox(state: LedgerState, actor: Employee): InboxItem[] {
  const items: InboxItem[] = [];
  for (const leave of state.leaves) {
    if (leave.status !== "pending" || !canDecideLeave(actor, leave.approverId)) continue;
    const who = state.employees.find((e) => e.id === leave.employeeId);
    items.push({
      key: `leave-${leave.id}`,
      kind: "休暇",
      id: leave.id,
      title: `${who?.name ?? "社員"}の${leave.type}`,
      meta: `${leave.from} から ${leave.to} · ${leave.days}日 · ${leave.reason}`,
    });
  }
  for (const expense of state.expenses) {
    if (expense.status !== "pending" || !canDecideExpense(actor, expense.approverId)) continue;
    const who = state.employees.find((e) => e.id === expense.employeeId);
    items.push({
      key: `expense-${expense.id}`,
      kind: "経費",
      id: expense.id,
      title: `${who?.name ?? "社員"}の${expense.category}`,
      meta: `${expense.date} · ${expense.payee} · ${expense.description}`,
      amount: expense.amount,
    });
  }
  for (const order of state.purchaseOrders) {
    if (order.status !== "pending" || !canDecidePurchase(actor, order.approverId)) continue;
    const who = state.employees.find((e) => e.id === order.requesterId);
    items.push({
      key: `po-${order.id}`,
      kind: "発注",
      id: order.id,
      title: `${order.id} の発注`,
      meta: `申請 ${who?.name ?? ""} · 納期 ${order.due}`,
      amount: purchaseAmount(order),
    });
  }
  for (const order of state.personnelOrders) {
    if (order.status !== "pending" || !canDecidePersonnel(actor.role)) continue;
    const who = state.employees.find((e) => e.id === order.employeeId);
    items.push({
      key: `hr-${order.id}`,
      kind: "発令",
      id: order.id,
      title: `${who?.name ?? "社員"}の${order.kind}`,
      meta: `${order.effective} 付 ${order.nextDept} ${order.nextTitle}（${order.nextGrade}）`,
    });
  }
  return items;
}

export function myRequests(state: LedgerState, actor: Employee): InboxItem[] {
  const items: InboxItem[] = [];
  for (const leave of state.leaves.filter((l) => l.employeeId === actor.id)) {
    items.push({
      key: `mine-leave-${leave.id}`,
      kind: "休暇",
      id: leave.id,
      title: leave.type,
      meta: `${leave.from} · ${leave.days}日 · ${statusWord(leave.status)}`,
    });
  }
  for (const expense of state.expenses.filter((e) => e.employeeId === actor.id)) {
    items.push({
      key: `mine-ex-${expense.id}`,
      kind: "経費",
      id: expense.id,
      title: expense.category,
      meta: `${expense.date} · ${statusWord(expense.status)}`,
      amount: expense.amount,
    });
  }
  for (const order of state.personnelOrders.filter((o) => o.employeeId === actor.id || o.requesterId === actor.id)) {
    items.push({
      key: `mine-hr-${order.id}`,
      kind: "発令",
      id: order.id,
      title: order.kind,
      meta: `${order.effective} · ${statusWord(order.status)}`,
    });
  }
  return items;
}

function statusWord(status: string): string {
  if (status === "pending") return "判断待ち";
  if (status === "approved") return "承認済み";
  if (status === "rejected") return "差し戻し";
  if (status === "posted") return "仕訳済み";
  return status;
}
