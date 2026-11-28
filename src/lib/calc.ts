import {
  ACCOUNTS,
  BUSINESS_DATE,
  EMPLOY_RATE,
  HEALTH_RATE,
  INCOME_RATE,
  MONTHLY_HOURS,
  OT_MONTH_LIMIT,
  OT_PREMIUM,
  OT_YEAR_LIMIT,
  PENSION_RATE,
  PERIOD,
  accountName,
} from "./company";
import { isBusinessDay, parseHHMM } from "./format";
import type {
  Attendance,
  Employee,
  Item,
  Journal,
  JournalLine,
  Leave,
  Payslip,
  PurchaseOrder,
  SalesOrder,
  LedgerState,
} from "./types";

export function dayMinutes(a: Attendance): { worked: number; overtime: number } {
  if ((a.kind !== "work" && a.kind !== "remote") || !a.start || !a.end) {
    return { worked: 0, overtime: 0 };
  }
  const s = parseHHMM(a.start);
  const e = parseHHMM(a.end);
  if (s === null || e === null || e <= s) return { worked: 0, overtime: 0 };
  const span = e - s;
  const breakMin = span >= 6 * 60 ? 60 : 0;
  const worked = Math.max(0, span - breakMin);
  return { worked, overtime: Math.max(0, worked - 8 * 60) };
}

export function periodRows(attendance: Attendance[], employeeId: string): Attendance[] {
  return attendance.filter((a) => a.employeeId === employeeId && a.date.startsWith(PERIOD));
}

export function monthOvertime(attendance: Attendance[], employeeId: string): number {
  return periodRows(attendance, employeeId).reduce((sum, row) => sum + dayMinutes(row).overtime, 0);
}

export function yearOvertime(employee: Employee, attendance: Attendance[]): number {
  return employee.priorOtMinutes + monthOvertime(attendance, employee.id);
}

export function payslip(employee: Employee, attendance: Attendance[]): Payslip {
  const otMinutes = monthOvertime(attendance, employee.id);
  const hourly = employee.basePay / MONTHLY_HOURS;
  const otPay = Math.round((otMinutes / 60) * hourly * OT_PREMIUM);
  const commute = employee.commute;
  const gross = employee.basePay + otPay + commute;
  const health = Math.round(employee.basePay * HEALTH_RATE);
  const pension = Math.round(employee.basePay * PENSION_RATE);
  const employ = Math.round((employee.basePay + otPay) * EMPLOY_RATE);
  const social = health + pension + employ;
  const taxable = Math.max(0, gross - commute - social);
  const income = Math.round(taxable * INCOME_RATE);
  const resident = employee.residentTax;
  const net = gross - social - income - resident;
  return {
    employeeId: employee.id,
    base: employee.basePay,
    otMinutes,
    otPay,
    commute,
    gross,
    health,
    pension,
    employ,
    income,
    resident,
    net,
  };
}

export function leaveUsed(leaves: Leave[], employeeId: string): number {
  return leaves
    .filter((l) => l.employeeId === employeeId && l.status === "approved" && l.type === "年次有給")
    .reduce((sum, l) => sum + l.days, 0);
}

export function salesAmount(order: SalesOrder): number {
  return order.lines.reduce((sum, line) => sum + line.qty * line.price, 0);
}

export function salesCogs(order: SalesOrder, items: Item[]): number {
  return order.lines.reduce((sum, line) => {
    const item = items.find((it) => it.id === line.itemId);
    return sum + line.qty * (item?.cost ?? 0);
  }, 0);
}

export function purchaseAmount(order: PurchaseOrder): number {
  return order.lines.reduce((sum, line) => sum + line.qty * line.cost, 0);
}

export function inventoryValue(items: Item[]): number {
  return items.reduce((sum, item) => sum + item.qty * item.cost, 0);
}

export function lineSum(lines: JournalLine[]): { debit: number; credit: number } {
  return lines.reduce(
    (sum, line) => ({ debit: sum.debit + line.debit, credit: sum.credit + line.credit }),
    { debit: 0, credit: 0 },
  );
}

export function journalBalances(journal: Journal): boolean {
  const { debit, credit } = lineSum(journal.lines);
  if (debit !== credit || debit <= 0) return false;
  return journal.lines.every(
    (line) =>
      line.debit >= 0 &&
      line.credit >= 0 &&
      !(line.debit > 0 && line.credit > 0) &&
      (line.debit > 0 || line.credit > 0) &&
      ACCOUNTS.some((a) => a.code === line.account),
  );
}

export type Trial = Map<string, { debit: number; credit: number }>;

export function trial(journals: Journal[]): Trial {
  const map: Trial = new Map();
  for (const account of ACCOUNTS) map.set(account.code, { debit: 0, credit: 0 });
  for (const journal of journals) {
    for (const line of journal.lines) {
      const row = map.get(line.account);
      if (!row) continue;
      row.debit += line.debit;
      row.credit += line.credit;
    }
  }
  return map;
}

export function signedBalance(code: string, books: Trial): number {
  const account = ACCOUNTS.find((a) => a.code === code);
  const row = books.get(code) ?? { debit: 0, credit: 0 };
  if (!account) return 0;
  if (account.type === "asset" || account.type === "expense") return row.debit - row.credit;
  return row.credit - row.debit;
}

export function netIncome(journals: Journal[], from?: string, to?: string): number {
  const books = trial(
    journals.filter((j) => (!from || j.date >= from) && (!to || j.date <= to)),
  );
  let revenue = 0;
  let expense = 0;
  for (const account of ACCOUNTS) {
    const amount = signedBalance(account.code, books);
    if (account.type === "revenue") revenue += amount;
    if (account.type === "expense") expense += amount;
  }
  return revenue - expense;
}

export function operatingIncome(journals: Journal[], from?: string, to?: string): number {
  const books = trial(
    journals.filter((j) => (!from || j.date >= from) && (!to || j.date <= to)),
  );
  const sales = signedBalance("400", books);
  const cogs = signedBalance("500", books);
  const sga = ACCOUNTS.filter((a) => a.type === "expense" && a.code !== "500").reduce(
    (sum, a) => sum + signedBalance(a.code, books),
    0,
  );
  return sales - cogs - sga;
}

export function bsDifference(journals: Journal[]): number {
  const books = trial(journals);
  let assets = 0;
  let liabilities = 0;
  let equity = 0;
  for (const account of ACCOUNTS) {
    const amount = signedBalance(account.code, books);
    if (account.type === "asset") assets += amount;
    if (account.type === "liability") liabilities += amount;
    if (account.type === "equity") equity += amount;
  }
  return assets - liabilities - equity - netIncome(journals);
}

export function monthlySales(journals: Journal[]): { key: string; label: string; amount: number }[] {
  const months = ["04", "05", "06", "07", "08", "09", "10", "11"];
  return months.map((month) => {
    const key = `2026-${month}`;
    const amount = journals
      .filter((j) => j.date.startsWith(key))
      .reduce((sum, j) => {
        return (
          sum +
          j.lines
            .filter((l) => l.account === "400")
            .reduce((inner, l) => inner + l.credit - l.debit, 0)
        );
      }, 0);
    return { key, label: `${Number(month)}月`, amount };
  });
}

export function shippedTotal(orders: SalesOrder[]): number {
  return orders.filter((o) => o.status === "shipped").reduce((sum, o) => sum + salesAmount(o), 0);
}

export function novemberSales(journals: Journal[]): number {
  return journals
    .filter((j) => j.date.startsWith(PERIOD))
    .reduce(
      (sum, j) =>
        sum + j.lines.filter((l) => l.account === "400").reduce((inner, l) => inner + l.credit - l.debit, 0),
      0,
    );
}

export function cashBalance(journals: Journal[]): number {
  return signedBalance("110", trial(journals));
}

export function missingPunch(state: LedgerState): Employee[] {
  return state.employees.filter((employee) =>
    state.attendance.some(
      (row) =>
        row.employeeId === employee.id &&
        row.date < BUSINESS_DATE &&
        isBusinessDay(row.date) &&
        (row.kind === "work" || row.kind === "remote") &&
        (!row.start || !row.end),
    ),
  );
}

export function overtimeWatch(state: LedgerState): { employee: Employee; month: number; year: number; level: "over" | "special" | "year" }[] {
  return state.employees
    .map((employee) => {
      const month = monthOvertime(state.attendance, employee.id);
      const year = yearOvertime(employee, state.attendance);
      const level: "over" | "special" | "year" | null =
        year >= OT_YEAR_LIMIT ? "year" : month >= 60 * 60 ? "special" : month >= OT_MONTH_LIMIT ? "over" : null;
      return level ? { employee, month, year, level } : null;
    })
    .filter((row): row is { employee: Employee; month: number; year: number; level: "over" | "special" | "year" } => row !== null)
    .sort((a, b) => b.month - a.month);
}

export function health(state: LedgerState): string[] {
  const issues: string[] = [];
  for (const journal of state.journals) {
    if (!journalBalances(journal)) issues.push(`仕訳 ${journal.id} の貸借が合いません`);
  }
  if (bsDifference(state.journals) !== 0) issues.push("貸借対照表が一致していません");
  const glInventory = signedBalance("130", trial(state.journals));
  const subledger = inventoryValue(state.items);
  if (glInventory !== subledger) {
    issues.push(`棚卸資産 ${glInventory} と在庫金額 ${subledger} が一致していません`);
  }
  if (state.items.some((item) => item.qty < 0)) issues.push("在庫数量がマイナスです");
  const payroll = state.journals.find((j) => j.source === "payroll:2026-11");
  if (state.payrollStatus === "confirmed") {
    if (!payroll || !state.payslips) issues.push("確定した給与の仕訳がありません");
    else {
      const gross = state.payslips.reduce((sum, slip) => sum + slip.gross, 0);
      const net = state.payslips.reduce((sum, slip) => sum + slip.net, 0);
      const debit = payroll.lines.reduce((sum, line) => sum + line.debit, 0);
      const cash = payroll.lines.filter((l) => l.account === "110").reduce((sum, l) => sum + l.credit, 0);
      if (debit !== gross || cash !== net) issues.push("給与仕訳の金額が見込と違います");
    }
  } else if (payroll) {
    issues.push("未確定なのに給与仕訳が残っています");
  }
  return issues;
}

export function describeAccount(code: string): string {
  return `${code} ${accountName(code)}`;
}
