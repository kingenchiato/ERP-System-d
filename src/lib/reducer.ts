import {
  canAdjust,
  canConfirmPayroll,
  canDecideExpense,
  canDecideLeave,
  canDecidePersonnel,
  canDecidePurchase,
  canEditCare,
  canEditPeople,
  canPostJournal,
  canTrade,
} from "./access";
import {
  journalBalances,
  leaveUsed,
  payslip,
  purchaseAmount,
  salesAmount,
  salesCogs,
} from "./calc";
import {
  BUSINESS_DATE,
  CUSTOMERS,
  DEPTS,
  EXPENSE_ACCOUNT,
  GRADES,
  PHASES,
  VENDORS,
} from "./company";
import { businessDays, isIsoDate, normTime, parseHHMM, rid } from "./format";
import type {
  Employee,
  ExpenseCategory,
  JournalLine,
  LedgerState,
  OrderLine,
  Phase,
  PurchaseLine,
  TicketStatus,
} from "./types";

export type Result = { state: LedgerState; toast?: string; error?: string };

export type Action =
  | { type: "punch"; actor: Employee; time: string }
  | { type: "requestLeave"; actor: Employee; leaveType: "年次有給" | "慶弔"; from: string; to: string; reason: string }
  | { type: "decideLeave"; actor: Employee; id: string; decision: "approved" | "rejected"; comment: string }
  | { type: "requestExpense"; actor: Employee; category: ExpenseCategory; amount: number; date: string; payee: string; description: string }
  | { type: "decideExpense"; actor: Employee; id: string; decision: "approved" | "rejected"; comment: string }
  | { type: "postJournal"; actor: Employee; date: string; description: string; lines: JournalLine[] }
  | { type: "reverseJournal"; actor: Employee; id: string }
  | { type: "createSales"; actor: Employee; customerId: string; due: string; lines: OrderLine[] }
  | { type: "confirmSales"; actor: Employee; id: string }
  | { type: "ship"; actor: Employee; id: string }
  | { type: "createPurchase"; actor: Employee; vendorId: string; due: string; lines: PurchaseLine[] }
  | { type: "decidePurchase"; actor: Employee; id: string; decision: "approved" | "rejected"; comment: string }
  | { type: "receive"; actor: Employee; id: string }
  | { type: "adjustStock"; actor: Employee; itemId: string; delta: number; reason: string }
  | { type: "confirmPayroll"; actor: Employee }
  | { type: "unlockPayroll"; actor: Employee }
  | { type: "patchEmployee"; actor: Employee; id: string; commute?: number; skill?: string }
  | { type: "createPersonnel"; actor: Employee; employeeId: string; kind: "異動" | "昇格"; effective: string; nextDept: string; nextTitle: string; nextGrade: string; reason: string }
  | { type: "decidePersonnel"; actor: Employee; id: string; decision: "approved" | "rejected"; comment: string }
  | { type: "setPhase"; actor: Employee; id: string; phase: Phase }
  | { type: "setRequirement"; actor: Employee; id: string; status: "未着手" | "確認中" | "確定" }
  | { type: "setTest"; actor: Employee; id: string; status: "未実施" | "合格" | "不合格"; note: string }
  | { type: "createTicket"; actor: Employee; title: string; module: string; priority: "高" | "中" | "低"; detail: string }
  | { type: "moveTicket"; actor: Employee; id: string; direction: "next" | "back" };

const TICKET_FLOW: TicketStatus[] = ["起票", "対応中", "確認待ち", "完了"];

function bad(state: LedgerState, error: string): Result {
  return { state, error };
}

function commit(state: LedgerState, actorId: string, text: string, patch: Partial<LedgerState>, toast: string): Result {
  const audit = [{ id: rid("log"), at: new Date().toISOString(), actorId, text }, ...state.audit].slice(0, 40);
  return { state: { ...state, ...patch, audit }, toast };
}

function posInt(n: number): boolean {
  return Number.isInteger(n) && n > 0;
}

function nameOf(state: LedgerState, id: string): string {
  return state.employees.find((e) => e.id === id)?.name ?? "社員";
}

export function reduce(state: LedgerState, action: Action): Result {
  switch (action.type) {
    case "punch": {
      const time = normTime(action.time);
      if (!time) return bad(state, "時刻を確認してください");
      const row = state.attendance.find((a) => a.employeeId === action.actor.id && a.date === BUSINESS_DATE);
      if (row?.kind === "leave") return bad(state, "本日は休暇です");
      if (row?.start && row.end) return bad(state, "本日の勤怠は記録済みです");
      const next = state.attendance.filter((a) => !(a.employeeId === action.actor.id && a.date === BUSINESS_DATE));
      if (!row?.start) {
        next.push({ employeeId: action.actor.id, date: BUSINESS_DATE, kind: row?.kind === "remote" ? "remote" : "work", start: time });
        return commit(state, action.actor.id, "出勤を記録した", { attendance: next }, "出勤を記録しました");
      }
      const start = parseHHMM(row.start);
      const end = parseHHMM(time);
      if (start === null || end === null || end <= start || end - start > 16 * 60) {
        return bad(state, "退勤は出勤より後、16時間以内にしてください");
      }
      next.push({ ...row, end: time });
      return commit(state, action.actor.id, "退勤を記録した", { attendance: next }, "退勤を記録しました。時間外は給与の見込に入ります");
    }
    case "requestLeave": {
      const reason = action.reason.trim();
      if (!isIsoDate(action.from) || !isIsoDate(action.to) || action.from > action.to) {
        return bad(state, "日付を確認してください");
      }
      if (!reason) return bad(state, "理由を書いてください");
      const days = businessDays(action.from, action.to);
      if (!days.length) return bad(state, "営業日が含まれていません");
      const hit = new Set(days);
      for (const leave of state.leaves) {
        if (leave.employeeId !== action.actor.id || leave.status === "rejected") continue;
        if (businessDays(leave.from, leave.to).some((d) => hit.has(d))) {
          return bad(state, "同じ日に、別の休暇があります");
        }
      }
      if (action.leaveType === "年次有給" && leaveUsed(state.leaves, action.actor.id) + days.length > action.actor.leaveGrant) {
        return bad(state, "年次有給の残り日数を超えています");
      }
      let approverId = action.actor.managerId ?? "aoki";
      if (approverId === action.actor.id) approverId = action.actor.id === "aoki" ? "kurokawa" : "aoki";
      const id = rid("lv");
      return commit(
        state,
        action.actor.id,
        "休暇を申請した",
        {
          leaves: [
            { id, employeeId: action.actor.id, type: action.leaveType, from: action.from, to: action.to, days: days.length, reason, status: "pending", approverId, comment: "" },
            ...state.leaves,
          ],
        },
        "休暇を申請しました",
      );
    }
    case "decideLeave": {
      const leave = state.leaves.find((l) => l.id === action.id);
      if (!leave || leave.status !== "pending") return bad(state, "この休暇はすでに処理されています");
      if (!canDecideLeave(action.actor, leave.approverId)) return bad(state, "この休暇を判断できる人ではありません");
      if (action.decision === "rejected" && !action.comment.trim()) return bad(state, "差し戻す理由を書いてください");
      if (action.decision === "approved" && leave.type === "年次有給") {
        const who = state.employees.find((e) => e.id === leave.employeeId);
        const used = leaveUsed(state.leaves, leave.employeeId);
        if (who && used + leave.days > who.leaveGrant) return bad(state, "年次有給の残りが足りません");
      }
      let attendance = state.attendance;
      if (action.decision === "approved") {
        attendance = state.attendance.map((row) => ({ ...row }));
        for (const date of businessDays(leave.from, leave.to)) {
          const index = attendance.findIndex((row) => row.employeeId === leave.employeeId && row.date === date);
          const next = { employeeId: leave.employeeId, date, kind: "leave" as const };
          if (index >= 0) attendance[index] = next;
          else attendance.push(next);
        }
      }
      return commit(
        state,
        action.actor.id,
        action.decision === "approved" ? "休暇を承認した" : "休暇を差し戻した",
        {
          attendance,
          leaves: state.leaves.map((row) => row.id === leave.id ? { ...row, status: action.decision, comment: action.comment.trim() } : row),
        },
        action.decision === "approved" ? "休暇を承認し、勤怠へ反映しました" : "休暇を差し戻しました",
      );
    }
    case "requestExpense": {
      if (!posInt(action.amount) || action.amount > 9_999_999) return bad(state, "金額を確認してください");
      if (!isIsoDate(action.date)) return bad(state, "日付を確認してください");
      const payee = action.payee.trim();
      const description = action.description.trim();
      if (!payee || !description) return bad(state, "支払先と内容を書いてください");
      let approverId = action.amount >= 100000 ? "kurokawa" : "fujita";
      if (approverId === action.actor.id) approverId = action.actor.id === "kurokawa" ? "fujita" : "kurokawa";
      return commit(
        state,
        action.actor.id,
        "経費を申請した",
        {
          expenses: [
            { id: rid("ex"), employeeId: action.actor.id, date: action.date, category: action.category, amount: action.amount, payee, description, status: "pending", approverId, comment: "" },
            ...state.expenses,
          ],
        },
        "経費を申請しました",
      );
    }
    case "decideExpense": {
      const expense = state.expenses.find((e) => e.id === action.id);
      if (!expense || expense.status !== "pending") return bad(state, "この経費はすでに処理されています");
      if (!canDecideExpense(action.actor, expense.approverId)) return bad(state, "この経費を判断できる人ではありません");
      if (action.decision === "rejected") {
        if (!action.comment.trim()) return bad(state, "差し戻す理由を書いてください");
        return commit(
          state,
          action.actor.id,
          "経費を差し戻した",
          { expenses: state.expenses.map((row) => row.id === expense.id ? { ...row, status: "rejected", comment: action.comment.trim() } : row) },
          "経費を差し戻しました",
        );
      }
      const account = EXPENSE_ACCOUNT[expense.category];
      const journalId = rid("J");
      return commit(
        state,
        action.actor.id,
        "経費を承認し仕訳した",
        {
          expenses: state.expenses.map((row) => row.id === expense.id ? { ...row, status: "posted", comment: action.comment.trim(), journalId } : row),
          journals: [
            { id: journalId, date: expense.date, description: `${expense.category} ${nameOf(state, expense.employeeId)} ${expense.description}`, source: `expense:${expense.id}`, lines: [{ account, debit: expense.amount, credit: 0 }, { account: "110", debit: 0, credit: expense.amount }] },
            ...state.journals,
          ],
        },
        "承認し、預金と費用の仕訳を起票しました",
      );
    }
    case "postJournal": {
      if (!canPostJournal(action.actor.role)) return bad(state, "仕訳を起票できる人ではありません");
      const description = action.description.trim();
      if (!description || !isIsoDate(action.date)) return bad(state, "日付と摘要を確認してください");
      if (action.lines.some((line) => line.account === "130")) {
        return bad(state, "棚卸資産は、出荷・入庫・棚卸調整から動きます");
      }
      const entry = { id: rid("J"), date: action.date, description, source: "manual", lines: action.lines.map((line) => ({ ...line })) };
      if (!journalBalances(entry)) return bad(state, "貸借が一致していません");
      return commit(state, action.actor.id, "仕訳を起票した", { journals: [entry, ...state.journals] }, "仕訳を起票しました");
    }
    case "reverseJournal": {
      if (!canPostJournal(action.actor.role)) return bad(state, "仕訳を起票できる人ではありません");
      const original = state.journals.find((j) => j.id === action.id);
      if (!original || original.source !== "manual") return bad(state, "手入力の仕訳だけ、逆仕訳を切れます");
      const entry = {
        id: rid("J"),
        date: BUSINESS_DATE,
        description: `逆仕訳 ${original.description}`,
        source: "manual",
        lines: original.lines.map((line) => ({ account: line.account, debit: line.credit, credit: line.debit })),
      };
      return commit(state, action.actor.id, "逆仕訳を起票した", { journals: [entry, ...state.journals] }, "逆仕訳を起票しました");
    }
    case "createSales": {
      if (!canTrade(action.actor.role)) return bad(state, "受注を登録できる人ではありません");
      if (!CUSTOMERS.some((c) => c.id === action.customerId) || !isIsoDate(action.due)) return bad(state, "得意先と納期を確認してください");
      if (!action.lines.length) return bad(state, "明細を一行以上入れてください");
      for (const line of action.lines) {
        if (!state.items.some((item) => item.id === line.itemId) || !posInt(line.qty) || !posInt(line.price)) {
          return bad(state, "品目・数量・単価を確認してください");
        }
      }
      const id = `SO-${rid("n").slice(-4).toUpperCase()}`;
      return commit(
        state,
        action.actor.id,
        "受注を下書きした",
        { salesOrders: [{ id, customerId: action.customerId, date: BUSINESS_DATE, due: action.due, status: "draft", lines: action.lines.map((l) => ({ ...l })) }, ...state.salesOrders] },
        "受注の下書きを作りました",
      );
    }
    case "confirmSales": {
      if (!canTrade(action.actor.role)) return bad(state, "受注を確定できる人ではありません");
      const order = state.salesOrders.find((o) => o.id === action.id);
      if (!order || order.status !== "draft") return bad(state, "下書きの受注だけ確定できます");
      return commit(
        state,
        action.actor.id,
        `${order.id} を受注確定した`,
        { salesOrders: state.salesOrders.map((o) => o.id === order.id ? { ...o, status: "confirmed" } : o) },
        "受注を確定しました。出荷すると在庫と売上が動きます",
      );
    }
    case "ship": {
      if (!canTrade(action.actor.role)) return bad(state, "出荷できる人ではありません");
      const order = state.salesOrders.find((o) => o.id === action.id);
      if (!order || order.status !== "confirmed") return bad(state, "確定済みの受注だけ出荷できます");
      const need = new Map<string, number>();
      for (const line of order.lines) need.set(line.itemId, (need.get(line.itemId) ?? 0) + line.qty);
      for (const [itemId, qty] of need) {
        const item = state.items.find((it) => it.id === itemId);
        if (!item || item.qty < qty) return bad(state, `${item?.name ?? "品目"}の在庫が足りません`);
      }
      const items = state.items.map((item) => ({ ...item }));
      const moves = [...state.moves];
      for (const [itemId, qty] of need) {
        const item = items.find((it) => it.id === itemId)!;
        item.qty -= qty;
        moves.unshift({ id: rid("mv"), date: BUSINESS_DATE, itemId, qty: -qty, reason: "出荷", ref: order.id });
      }
      const amount = salesAmount(order);
      const cogs = salesCogs(order, state.items);
      const journalId = rid("J");
      return commit(
        state,
        action.actor.id,
        `${order.id} を出荷した`,
        {
          items,
          moves,
          salesOrders: state.salesOrders.map((o) => o.id === order.id ? { ...o, status: "shipped" } : o),
          journals: [{ id: journalId, date: BUSINESS_DATE, description: `出荷 ${order.id}`, source: `ship:${order.id}`, lines: [{ account: "120", debit: amount, credit: 0 }, { account: "400", debit: 0, credit: amount }, { account: "500", debit: cogs, credit: 0 }, { account: "130", debit: 0, credit: cogs }] }, ...state.journals],
        },
        "出荷しました。在庫、売掛、売上、売上原価を更新しています",
      );
    }
    case "createPurchase": {
      if (!canTrade(action.actor.role)) return bad(state, "発注を登録できる人ではありません");
      if (!VENDORS.some((v) => v.id === action.vendorId) || !isIsoDate(action.due)) return bad(state, "仕入先と納期を確認してください");
      if (!action.lines.length) return bad(state, "明細を一行以上入れてください");
      for (const line of action.lines) {
        if (!state.items.some((item) => item.id === line.itemId) || !posInt(line.qty) || !posInt(line.cost)) {
          return bad(state, "品目・数量・単価を確認してください");
        }
      }
      const draft = { id: "", vendorId: action.vendorId, requesterId: action.actor.id, date: BUSINESS_DATE, due: action.due, status: "pending" as const, approverId: "", comment: "", lines: action.lines };
      const amount = purchaseAmount(draft);
      let approverId = amount >= 200000 ? "kurokawa" : "fujita";
      if (approverId === action.actor.id) approverId = action.actor.id === "kurokawa" ? "fujita" : "kurokawa";
      const id = `PO-${rid("n").slice(-4).toUpperCase()}`;
      return commit(
        state,
        action.actor.id,
        "発注を申請した",
        { purchaseOrders: [{ ...draft, id, approverId, lines: action.lines.map((l) => ({ ...l })) }, ...state.purchaseOrders] },
        "発注を申請しました",
      );
    }
    case "decidePurchase": {
      const order = state.purchaseOrders.find((o) => o.id === action.id);
      if (!order || order.status !== "pending") return bad(state, "この発注はすでに処理されています");
      if (!canDecidePurchase(action.actor, order.approverId)) return bad(state, "この発注を判断できる人ではありません");
      if (action.decision === "rejected" && !action.comment.trim()) return bad(state, "差し戻す理由を書いてください");
      return commit(
        state,
        action.actor.id,
        action.decision === "approved" ? "発注を承認した" : "発注を差し戻した",
        { purchaseOrders: state.purchaseOrders.map((o) => o.id === order.id ? { ...o, status: action.decision, comment: action.comment.trim() } : o) },
        action.decision === "approved" ? "発注を承認しました。入庫できます" : "発注を差し戻しました",
      );
    }
    case "receive": {
      if (!canTrade(action.actor.role)) return bad(state, "入庫できる人ではありません");
      const order = state.purchaseOrders.find((o) => o.id === action.id);
      if (!order || order.status !== "approved") return bad(state, "承認済みの発注だけ入庫できます");
      const items = state.items.map((item) => ({ ...item }));
      const moves = [...state.moves];
      let ap = 0;
      let inventory = 0;
      for (const line of order.lines) {
        const item = items.find((it) => it.id === line.itemId);
        if (!item) return bad(state, "品目が見つかりません");
        item.qty += line.qty;
        ap += line.qty * line.cost;
        inventory += line.qty * item.cost;
        moves.unshift({ id: rid("mv"), date: BUSINESS_DATE, itemId: item.id, qty: line.qty, reason: "入庫", ref: order.id });
      }
      const variance = ap - inventory;
      const lines: JournalLine[] = [{ account: "130", debit: inventory, credit: 0 }];
      if (variance > 0) lines.push({ account: "560", debit: variance, credit: 0 });
      if (variance < 0) lines.push({ account: "560", debit: 0, credit: -variance });
      lines.push({ account: "200", debit: 0, credit: ap });
      return commit(
        state,
        action.actor.id,
        `${order.id} を入庫した`,
        {
          items,
          moves,
          purchaseOrders: state.purchaseOrders.map((o) => o.id === order.id ? { ...o, status: "received" } : o),
          journals: [{ id: rid("J"), date: BUSINESS_DATE, description: `入庫 ${order.id}`, source: `receipt:${order.id}`, lines }, ...state.journals],
        },
        "入庫しました。在庫と買掛を更新しています",
      );
    }
    case "adjustStock": {
      if (!canAdjust(action.actor.role)) return bad(state, "棚卸調整できる人ではありません");
      const reason = action.reason.trim();
      if (!Number.isInteger(action.delta) || action.delta === 0 || !reason) return bad(state, "増減数と理由を確認してください");
      const current = state.items.find((item) => item.id === action.itemId);
      if (!current) return bad(state, "品目が見つかりません");
      if (current.qty + action.delta < 0) return bad(state, "在庫がマイナスになります");
      const items = state.items.map((item) => item.id === current.id ? { ...item, qty: item.qty + action.delta } : item);
      const amount = Math.abs(action.delta) * current.cost;
      const lines: JournalLine[] = action.delta > 0
        ? [{ account: "130", debit: amount, credit: 0 }, { account: "560", debit: 0, credit: amount }]
        : [{ account: "560", debit: amount, credit: 0 }, { account: "130", debit: 0, credit: amount }];
      return commit(
        state,
        action.actor.id,
        "棚卸を調整した",
        {
          items,
          moves: [{ id: rid("mv"), date: BUSINESS_DATE, itemId: current.id, qty: action.delta, reason: "調整", ref: reason }, ...state.moves],
          journals: [{ id: rid("J"), date: BUSINESS_DATE, description: `棚卸調整 ${current.name} ${reason}`, source: "adjust", lines }, ...state.journals],
        },
        "在庫と棚卸資産を、同じ金額だけ動かしました",
      );
    }
    case "confirmPayroll": {
      if (!canConfirmPayroll(action.actor.role)) return bad(state, "給与を確定できる人ではありません");
      if (state.payrollStatus === "confirmed") return bad(state, "11月度はすでに確定しています");
      const slips = state.employees.map((employee) => payslip(employee, state.attendance));
      if (slips.some((slip) => slip.net <= 0 || slip.gross !== slip.net + slip.health + slip.pension + slip.employ + slip.income + slip.resident)) {
        return bad(state, "給与の計算結果を確認してください");
      }
      const gross = slips.reduce((sum, slip) => sum + slip.gross, 0);
      const net = slips.reduce((sum, slip) => sum + slip.net, 0);
      const withheld = gross - net;
      const lines: JournalLine[] = [{ account: "510", debit: gross, credit: 0 }, { account: "110", debit: 0, credit: net }];
      if (withheld > 0) lines.push({ account: "240", debit: 0, credit: withheld });
      return commit(
        state,
        action.actor.id,
        "11月度の給与を確定した",
        {
          payrollStatus: "confirmed",
          payslips: slips,
          journals: [{ id: rid("J"), date: BUSINESS_DATE, description: "11月度給与", source: "payroll:2026-11", lines }, ...state.journals],
        },
        "給与を確定し、仕訳を一度だけ起票しました",
      );
    }
    case "unlockPayroll": {
      if (!canConfirmPayroll(action.actor.role)) return bad(state, "給与の確定を解除できる人ではありません");
      if (state.payrollStatus !== "confirmed") return bad(state, "11月度は確定されていません");
      return commit(
        state,
        action.actor.id,
        "給与の確定を解除した",
        { payrollStatus: "open", payslips: null, journals: state.journals.filter((j) => j.source !== "payroll:2026-11") },
        "確定を解除しました。勤怠を直すと見込が変わります",
      );
    }
    case "patchEmployee": {
      if (!canEditPeople(action.actor.role)) return bad(state, "人事情報を変更できる人ではありません");
      const target = state.employees.find((e) => e.id === action.id);
      if (!target) return bad(state, "社員が見つかりません");
      let next = target;
      let text = "";
      if (action.commute !== undefined) {
        if (!Number.isInteger(action.commute) || action.commute < 0 || action.commute > 200000) return bad(state, "通勤手当を確認してください");
        if (state.payrollStatus === "confirmed") return bad(state, "給与が確定中です。解除してから変更してください");
        next = { ...next, commute: action.commute };
        text = "通勤手当を変更した";
      }
      if (action.skill !== undefined) {
        const skill = action.skill.trim();
        if (!skill) return bad(state, "資格名を書いてください");
        if (next.skills.includes(skill)) return bad(state, "すでに登録されています");
        next = { ...next, skills: [...next.skills, skill] };
        text = text || "資格を追加した";
      }
      if (!text) return bad(state, "変更内容がありません");
      return commit(
        state,
        action.actor.id,
        text,
        { employees: state.employees.map((e) => e.id === target.id ? next : e) },
        text === "通勤手当を変更した" ? "通勤手当を変えました。未確定の給与見込に反映されます" : "資格を追加しました",
      );
    }
    case "createPersonnel": {
      if (!canEditPeople(action.actor.role)) return bad(state, "発令を起案できる人ではありません");
      const target = state.employees.find((e) => e.id === action.employeeId);
      if (!target) return bad(state, "社員が見つかりません");
      if (!isIsoDate(action.effective) || !action.reason.trim() || !action.nextTitle.trim()) return bad(state, "発令日、役職、理由を確認してください");
      if (!DEPTS.includes(action.nextDept as (typeof DEPTS)[number]) || !GRADES.includes(action.nextGrade as (typeof GRADES)[number])) {
        return bad(state, "部署と等級を確認してください");
      }
      return commit(
        state,
        action.actor.id,
        "発令を起案した",
        {
          personnelOrders: [{
            id: rid("HR"),
            employeeId: target.id,
            requesterId: action.actor.id,
            kind: action.kind,
            effective: action.effective,
            nextDept: action.nextDept,
            nextTitle: action.nextTitle.trim(),
            nextGrade: action.nextGrade,
            reason: action.reason.trim(),
            status: "pending",
            approverId: "kurokawa",
            comment: "",
          }, ...state.personnelOrders],
        },
        "発令を起案しました。承認は代表が行います",
      );
    }
    case "decidePersonnel": {
      const order = state.personnelOrders.find((o) => o.id === action.id);
      if (!order || order.status !== "pending") return bad(state, "この発令はすでに処理されています");
      if (!canDecidePersonnel(action.actor.role)) return bad(state, "発令を承認できる人ではありません");
      if (action.decision === "rejected" && !action.comment.trim()) return bad(state, "差し戻す理由を書いてください");
      const employees = action.decision === "approved"
        ? state.employees.map((e) => e.id === order.employeeId ? { ...e, dept: order.nextDept, title: order.nextTitle, grade: order.nextGrade } : e)
        : state.employees;
      return commit(
        state,
        action.actor.id,
        action.decision === "approved" ? "発令を承認した" : "発令を差し戻した",
        {
          employees,
          personnelOrders: state.personnelOrders.map((o) => o.id === order.id ? { ...o, status: action.decision, comment: action.comment.trim() } : o),
        },
        action.decision === "approved" ? "発令を承認し、所属と役職を更新しました" : "発令を差し戻しました",
      );
    }
    case "setPhase": {
      if (!canEditCare(action.actor.role)) return bad(state, "工程を変更できる人ではありません");
      if (!PHASES.includes(action.phase)) return bad(state, "工程を確認してください");
      if (!state.projects.some((p) => p.id === action.id)) return bad(state, "案件が見つかりません");
      return commit(
        state,
        action.actor.id,
        "導入工程を更新した",
        { projects: state.projects.map((p) => p.id === action.id ? { ...p, phase: action.phase } : p) },
        "工程を更新しました",
      );
    }
    case "setRequirement": {
      if (!canEditCare(action.actor.role)) return bad(state, "要件を変更できる人ではありません");
      if (!state.requirements.some((r) => r.id === action.id)) return bad(state, "要件が見つかりません");
      return commit(
        state,
        action.actor.id,
        "要件の状態を更新した",
        { requirements: state.requirements.map((r) => r.id === action.id ? { ...r, status: action.status } : r) },
        "要件を更新しました",
      );
    }
    case "setTest": {
      if (!canEditCare(action.actor.role)) return bad(state, "テスト結果を記録できる人ではありません");
      if (action.status === "不合格" && !action.note.trim()) return bad(state, "不合格の理由を書いてください");
      if (!state.tests.some((t) => t.id === action.id)) return bad(state, "テストが見つかりません");
      return commit(
        state,
        action.actor.id,
        "テスト結果を記録した",
        { tests: state.tests.map((t) => t.id === action.id ? { ...t, status: action.status, note: action.note.trim() } : t) },
        "テスト結果を記録しました",
      );
    }
    case "createTicket": {
      if (!canEditCare(action.actor.role)) return bad(state, "障害を起票できる人ではありません");
      const title = action.title.trim();
      const detail = action.detail.trim();
      if (!title || !detail) return bad(state, "件名と内容を書いてください");
      return commit(
        state,
        action.actor.id,
        "障害を起票した",
        {
          tickets: [{ id: rid("tk"), title, module: action.module, priority: action.priority, status: "起票", requester: action.actor.name, assigneeId: "shiraishi", opened: BUSINESS_DATE, detail }, ...state.tickets],
        },
        "障害を起票しました",
      );
    }
    case "moveTicket": {
      if (!canEditCare(action.actor.role)) return bad(state, "障害の状態を変えられる人ではありません");
      const ticket = state.tickets.find((t) => t.id === action.id);
      if (!ticket) return bad(state, "障害が見つかりません");
      const index = TICKET_FLOW.indexOf(ticket.status);
      const nextIndex = index + (action.direction === "next" ? 1 : -1);
      if (nextIndex < 0 || nextIndex >= TICKET_FLOW.length) return bad(state, "これ以上は動かせません");
      const status = TICKET_FLOW[nextIndex];
      return commit(
        state,
        action.actor.id,
        "障害の状態を更新した",
        { tickets: state.tickets.map((t) => t.id === ticket.id ? { ...t, status } : t) },
        `状態を「${status}」にしました`,
      );
    }
    default:
      return bad(state, "未対応の操作です");
  }
}
