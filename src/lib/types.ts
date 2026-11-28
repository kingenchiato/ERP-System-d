export type Role = "executive" | "hr" | "finance" | "staff" | "consultant";

export type Employee = {
  id: string;
  name: string;
  kana: string;
  photo: string;
  role: Role;
  dept: string;
  title: string;
  grade: string;
  hireDate: string;
  email: string;
  location: string;
  managerId: string | null;
  basePay: number;
  commute: number;
  residentTax: number;
  leaveGrant: number;
  skills: string[];
  priorOtMinutes: number;
};

export type Attendance = {
  employeeId: string;
  date: string;
  kind: "work" | "remote" | "leave";
  start?: string;
  end?: string;
};

export type Leave = {
  id: string;
  employeeId: string;
  type: "年次有給" | "慶弔";
  from: string;
  to: string;
  days: number;
  reason: string;
  status: "pending" | "approved" | "rejected";
  approverId: string;
  comment: string;
};

export type PersonnelOrder = {
  id: string;
  employeeId: string;
  requesterId: string;
  kind: "異動" | "昇格";
  effective: string;
  nextDept: string;
  nextTitle: string;
  nextGrade: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  approverId: string;
  comment: string;
};

export type ExpenseCategory = "旅費交通費" | "交際費" | "消耗品費" | "通信費";

export type Expense = {
  id: string;
  employeeId: string;
  date: string;
  category: ExpenseCategory;
  amount: number;
  payee: string;
  description: string;
  status: "pending" | "approved" | "rejected" | "posted";
  approverId: string;
  comment: string;
  journalId?: string;
};

export type JournalLine = { account: string; debit: number; credit: number };

export type Journal = {
  id: string;
  date: string;
  description: string;
  source: string;
  lines: JournalLine[];
};

export type OrderLine = { itemId: string; qty: number; price: number };

export type SalesOrder = {
  id: string;
  customerId: string;
  date: string;
  due: string;
  status: "draft" | "confirmed" | "shipped";
  lines: OrderLine[];
};

export type PurchaseLine = { itemId: string; qty: number; cost: number };

export type PurchaseOrder = {
  id: string;
  vendorId: string;
  requesterId: string;
  date: string;
  due: string;
  status: "pending" | "approved" | "received" | "rejected";
  approverId: string;
  comment: string;
  lines: PurchaseLine[];
};

export type Item = {
  id: string;
  name: string;
  unit: string;
  cost: number;
  price: number;
  qty: number;
  reorder: number;
  place: string;
};

export type StockMove = {
  id: string;
  date: string;
  itemId: string;
  qty: number;
  reason: string;
  ref: string;
};

export type Phase = "要件" | "設計" | "構築" | "テスト" | "移行" | "稼働";

export type Project = {
  id: string;
  name: string;
  client: string;
  phase: Phase;
  leadId: string;
  start: string;
  goLive: string;
  note: string;
};

export type Requirement = {
  id: string;
  projectId: string;
  area: string;
  text: string;
  status: "未着手" | "確認中" | "確定";
};

export type TestCase = {
  id: string;
  projectId: string;
  title: string;
  status: "未実施" | "合格" | "不合格";
  note: string;
};

export type TicketStatus = "起票" | "対応中" | "確認待ち" | "完了";

export type Ticket = {
  id: string;
  title: string;
  module: string;
  priority: "高" | "中" | "低";
  status: TicketStatus;
  requester: string;
  assigneeId: string;
  opened: string;
  detail: string;
};

export type Audit = { id: string; at: string; actorId: string; text: string };

export type Payslip = {
  employeeId: string;
  base: number;
  otMinutes: number;
  otPay: number;
  commute: number;
  gross: number;
  health: number;
  pension: number;
  employ: number;
  income: number;
  resident: number;
  net: number;
};

export type LedgerState = {
  version: number;
  employees: Employee[];
  attendance: Attendance[];
  leaves: Leave[];
  personnelOrders: PersonnelOrder[];
  expenses: Expense[];
  journals: Journal[];
  salesOrders: SalesOrder[];
  purchaseOrders: PurchaseOrder[];
  items: Item[];
  moves: StockMove[];
  projects: Project[];
  requirements: Requirement[];
  tests: TestCase[];
  tickets: Ticket[];
  payrollStatus: "open" | "confirmed";
  payslips: Payslip[] | null;
  audit: Audit[];
};

export type ModuleId =
  | "today"
  | "people"
  | "time"
  | "payroll"
  | "expenses"
  | "books"
  | "sales"
  | "buying"
  | "stock"
  | "approvals"
  | "care"
  | "about";
