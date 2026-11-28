import { health, inventoryValue, purchaseAmount, salesAmount, salesCogs } from "./calc";
import { BUSINESS_DATE, VERSION } from "./company";
import { isBusinessDay } from "./format";
import type {
  Attendance,
  Employee,
  Journal,
  JournalLine,
  LedgerState,
  StockMove,
} from "./types";

const ENDS: Record<string, string> = {
  tamura: "21:10",
  inoue: "21:00",
  takanashi: "19:40",
  kudo: "19:10",
  shiraishi: "18:50",
};

const WORK_DAYS = [2, 4, 5, 6, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 24, 25, 26, 27];
const LEAVE = new Set(["mori:2026-11-12", "hayashi:2026-11-16", "hayashi:2026-11-17"]);
const REMOTE = new Set(["mori", "shiraishi"]);

function dayStr(day: number): string {
  return `2026-11-${String(day).padStart(2, "0")}`;
}

function journal(id: string, date: string, description: string, source: string, lines: JournalLine[]): Journal {
  return { id, date, description, source, lines };
}

export function buildSeed(): LedgerState {
  const employees: Employee[] = [
    { id: "kurokawa", name: "黒川 律", kana: "くろかわ りつ", photo: "/people/kurokawa.jpg", role: "executive", dept: "経営", title: "代表取締役", grade: "役員", hireDate: "2004-04-01", email: "r.kurokawa@aorei.example", location: "本社", managerId: null, basePay: 850000, commute: 15000, residentTax: 78000, leaveGrant: 20, skills: ["中小企業診断士"], priorOtMinutes: 2400 },
    { id: "aoki", name: "青木 紗英", kana: "あおき さえ", photo: "/people/aoki.jpg", role: "hr", dept: "人事総務", title: "人事総務部長", grade: "部長", hireDate: "2008-04-01", email: "s.aoki@aorei.example", location: "本社", managerId: "kurokawa", basePay: 560000, commute: 15000, residentTax: 42000, leaveGrant: 20, skills: ["社会保険労務士", "第一種衛生管理者"], priorOtMinutes: 2160 },
    { id: "fujita", name: "藤田 蓮", kana: "ふじた れん", photo: "/people/fujita.jpg", role: "finance", dept: "経理", title: "経理部長", grade: "部長", hireDate: "2009-07-01", email: "r.fujita@aorei.example", location: "本社", managerId: "kurokawa", basePay: 580000, commute: 14800, residentTax: 45000, leaveGrant: 20, skills: ["日商簿記1級"], priorOtMinutes: 3000 },
    { id: "shiraishi", name: "白石 航", kana: "しらいし わたる", photo: "/people/shiraishi.jpg", role: "consultant", dept: "業務改革", title: "業務改革リード", grade: "M2", hireDate: "2024-06-01", email: "w.shiraishi@aorei.example", location: "本社", managerId: "kurokawa", basePay: 520000, commute: 16000, residentTax: 38000, leaveGrant: 20, skills: ["応用情報技術者", "ERP導入（人事給与・会計）"], priorOtMinutes: 5400 },
    { id: "takanashi", name: "高梨 恵", kana: "たかなし めぐみ", photo: "/people/takanashi.jpg", role: "staff", dept: "製造", title: "製造部長", grade: "部長", hireDate: "2006-04-01", email: "m.takanashi@aorei.example", location: "埼玉工場", managerId: "kurokawa", basePay: 540000, commute: 22400, residentTax: 40000, leaveGrant: 20, skills: ["第一種衛生管理者"], priorOtMinutes: 10800 },
    { id: "inoue", name: "井上 大輔", kana: "いのうえ だいすけ", photo: "/people/inoue.jpg", role: "staff", dept: "営業", title: "営業課長", grade: "M1", hireDate: "2016-04-01", email: "d.inoue@aorei.example", location: "本社", managerId: "kurokawa", basePay: 420000, commute: 15200, residentTax: 24000, leaveGrant: 20, skills: ["普通自動車免許"], priorOtMinutes: 13800 },
    { id: "okada", name: "岡田 圭吾", kana: "おかだ けいご", photo: "/people/okada.jpg", role: "staff", dept: "購買", title: "購買課長", grade: "M1", hireDate: "2015-10-01", email: "k.okada@aorei.example", location: "本社", managerId: "fujita", basePay: 400000, commute: 13600, residentTax: 22000, leaveGrant: 20, skills: ["調達・購買"], priorOtMinutes: 4200 },
    { id: "nishimura", name: "西村 真緒", kana: "にしむら まお", photo: "/people/nishimura.jpg", role: "staff", dept: "経理", title: "経理主任", grade: "S2", hireDate: "2018-04-01", email: "m.nishimura@aorei.example", location: "本社", managerId: "fujita", basePay: 380000, commute: 14200, residentTax: 20000, leaveGrant: 20, skills: ["日商簿記2級"], priorOtMinutes: 1800 },
    { id: "tamura", name: "田村 修", kana: "たむら おさむ", photo: "/people/tamura.jpg", role: "staff", dept: "製造", title: "製造係長", grade: "S2", hireDate: "2001-04-01", email: "o.tamura@aorei.example", location: "埼玉工場", managerId: "takanashi", basePay: 370000, commute: 22400, residentTax: 18000, leaveGrant: 20, skills: ["技能検定 機械加工"], priorOtMinutes: 15000 },
    { id: "kudo", name: "工藤 誠", kana: "くどう まこと", photo: "/people/kudo.jpg", role: "staff", dept: "品質保証", title: "品質保証", grade: "S2", hireDate: "2017-04-01", email: "m.kudo@aorei.example", location: "埼玉工場", managerId: "takanashi", basePay: 390000, commute: 18000, residentTax: 21000, leaveGrant: 20, skills: ["QC検定2級"], priorOtMinutes: 7200 },
    { id: "mori", name: "森 陽菜", kana: "もり はるな", photo: "/people/mori.jpg", role: "staff", dept: "人事総務", title: "人事総務", grade: "S1", hireDate: "2021-04-01", email: "h.mori@aorei.example", location: "本社", managerId: "aoki", basePay: 320000, commute: 13800, residentTax: 14000, leaveGrant: 18, skills: ["日商簿記3級"], priorOtMinutes: 1200 },
    { id: "hayashi", name: "林 彩", kana: "はやし あや", photo: "/people/hayashi.jpg", role: "staff", dept: "営業", title: "営業事務", grade: "S1", hireDate: "2024-04-01", email: "a.hayashi@aorei.example", location: "本社", managerId: "inoue", basePay: 280000, commute: 12000, residentTax: 10000, leaveGrant: 12, skills: ["MOS"], priorOtMinutes: 600 },
  ];

  const attendance: Attendance[] = [];
  for (const employee of employees) {
    for (const day of WORK_DAYS) {
      const date = dayStr(day);
      if (LEAVE.has(`${employee.id}:${date}`)) {
        attendance.push({ employeeId: employee.id, date, kind: "leave" });
        continue;
      }
      const dow = new Date(2026, 10, day).getDay();
      const open = date === BUSINESS_DATE;
      attendance.push({
        employeeId: employee.id,
        date,
        kind: REMOTE.has(employee.id) && dow === 2 ? "remote" : "work",
        start: "09:00",
        end: open ? undefined : ENDS[employee.id] ?? "18:20",
      });
    }
  }

  const items = [
    { id: "a12", name: "精密シャフト A-12", unit: "個", cost: 4800, price: 9200, qty: 220, reorder: 80, place: "埼玉工場" },
    { id: "h7", name: "ハウジング H-7", unit: "個", cost: 12600, price: 24800, qty: 64, reorder: 24, place: "埼玉工場" },
    { id: "c3", name: "制御基板 C-3", unit: "枚", cost: 8600, price: 16400, qty: 90, reorder: 40, place: "本社" },
    { id: "p1", name: "パッキンセット P-1", unit: "組", cost: 640, price: 1500, qty: 70, reorder: 120, place: "埼玉工場" },
  ];

  const salesOrders: LedgerState["salesOrders"] = [
    {
      id: "SO-2411",
      customerId: "c-hokushin",
      date: "2026-11-06",
      due: "2026-12-28",
      status: "shipped",
      lines: [
        { itemId: "a12", qty: 30, price: 9200 },
        { itemId: "p1", qty: 40, price: 1500 },
      ],
    },
    {
      id: "SO-2414",
      customerId: "c-toto",
      date: "2026-11-18",
      due: "2027-01-10",
      status: "shipped",
      lines: [
        { itemId: "h7", qty: 6, price: 24800 },
        { itemId: "c3", qty: 10, price: 16400 },
      ],
    },
    {
      id: "SO-2418",
      customerId: "c-hokushin",
      date: "2026-11-25",
      due: "2026-12-15",
      status: "confirmed",
      lines: [{ itemId: "a12", qty: 16, price: 9200 }],
    },
    {
      id: "SO-2420",
      customerId: "c-sagami",
      date: "2026-11-26",
      due: "2026-12-28",
      status: "draft",
      lines: [{ itemId: "h7", qty: 4, price: 24800 }],
    },
  ];

  const purchaseOrders: LedgerState["purchaseOrders"] = [
    {
      id: "PO-118",
      vendorId: "v-shinano",
      requesterId: "okada",
      date: "2026-11-04",
      due: "2026-11-04",
      status: "received",
      approverId: "fujita",
      comment: "",
      lines: [{ itemId: "a12", qty: 40, cost: 4800 }],
    },
    {
      id: "PO-121",
      vendorId: "v-musashi",
      requesterId: "okada",
      date: "2026-11-20",
      due: "2026-11-20",
      status: "received",
      approverId: "fujita",
      comment: "",
      lines: [{ itemId: "c3", qty: 20, cost: 8600 }],
    },
    {
      id: "PO-130",
      vendorId: "v-shinano",
      requesterId: "okada",
      date: "2026-11-26",
      due: "2026-12-08",
      status: "pending",
      approverId: "kurokawa",
      comment: "",
      lines: [{ itemId: "a12", qty: 50, cost: 4800 }],
    },
  ];

  const shipSales = salesOrders.filter((o) => o.status === "shipped").reduce((sum, o) => sum + salesAmount(o), 0);
  const shipCogs = salesOrders.filter((o) => o.status === "shipped").reduce((sum, o) => sum + salesCogs(o, items), 0);
  const received = purchaseOrders.filter((o) => o.status === "received");
  const purchaseTotal = received.reduce((sum, o) => sum + purchaseAmount(o), 0);
  const currentInv = inventoryValue(items);
  const openingInv = currentInv - purchaseTotal + shipCogs;

  const months: { date: string; sales: number; cogs: number; overhead: number }[] = [
    { date: "2026-04-30", sales: 15200000, cogs: 7900000, overhead: 380000 },
    { date: "2026-05-31", sales: 16100000, cogs: 8400000, overhead: 410000 },
    { date: "2026-06-30", sales: 17400000, cogs: 9000000, overhead: 360000 },
    { date: "2026-07-31", sales: 15800000, cogs: 8200000, overhead: 440000 },
    { date: "2026-08-31", sales: 14900000, cogs: 7800000, overhead: 390000 },
    { date: "2026-09-30", sales: 18200000, cogs: 9500000, overhead: 420000 },
    { date: "2026-10-31", sales: 19100000, cogs: 9900000, overhead: 450000 },
  ];
  const payroll = employees.reduce((sum, e) => sum + e.basePay, 0);
  const dep = 80000;
  let cashIn = 0;
  let cashOut = 24000;
  for (const month of months) {
    cashIn += month.sales;
    cashOut += month.cogs + payroll + month.overhead;
  }
  const openingCash = 24000000 - cashIn + cashOut;
  const openingAR = 9800000;
  const openingTools = 2400000 + dep * months.length;
  const building = 18000000;
  const openingAP = 1860000;
  const openingTax = 980000;
  const capital = 30000000;
  const assets = openingCash + openingAR + openingInv + building + openingTools;
  const retained = assets - openingAP - openingTax - capital;

  if (openingCash <= 0 || openingInv <= 0 || retained <= 0) {
    throw new Error(`期首残高が組めません cash=${openingCash} inv=${openingInv} retained=${retained}`);
  }

  const journals: Journal[] = [
    journal("J-OPEN", "2026-04-01", "期首残高", "opening", [
      { account: "110", debit: openingCash, credit: 0 },
      { account: "120", debit: openingAR, credit: 0 },
      { account: "130", debit: openingInv, credit: 0 },
      { account: "150", debit: building, credit: 0 },
      { account: "160", debit: openingTools, credit: 0 },
      { account: "200", debit: 0, credit: openingAP },
      { account: "230", debit: 0, credit: openingTax },
      { account: "300", debit: 0, credit: capital },
      { account: "310", debit: 0, credit: retained },
    ]),
  ];

  months.forEach((month, index) => {
    const n = String(index + 1).padStart(2, "0");
    journals.push(
      journal(`J-S${n}`, month.date, `${month.date.slice(0, 7)} 月次売上（概算）`, "month", [
        { account: "120", debit: month.sales, credit: 0 },
        { account: "400", debit: 0, credit: month.sales },
      ]),
      journal(`J-C${n}`, month.date, `${month.date.slice(0, 7)} 売掛の入金`, "month", [
        { account: "110", debit: month.sales, credit: 0 },
        { account: "120", debit: 0, credit: month.sales },
      ]),
      journal(`J-G${n}`, month.date, `${month.date.slice(0, 7)} 売上原価（支払済・概算）`, "month", [
        { account: "500", debit: month.cogs, credit: 0 },
        { account: "110", debit: 0, credit: month.cogs },
      ]),
      journal(`J-P${n}`, month.date, `${month.date.slice(0, 7)} 給与（基本給総額で締め）`, "month", [
        { account: "510", debit: payroll, credit: 0 },
        { account: "110", debit: 0, credit: payroll },
      ]),
      journal(`J-O${n}`, month.date, `${month.date.slice(0, 7)} 支払手数料`, "month", [
        { account: "540", debit: month.overhead, credit: 0 },
        { account: "110", debit: 0, credit: month.overhead },
      ]),
      journal(`J-D${n}`, month.date, `${month.date.slice(0, 7)} 減価償却`, "month", [
        { account: "530", debit: dep, credit: 0 },
        { account: "160", debit: 0, credit: dep },
      ]),
    );
  });

  journals.push(
    journal("J-1118", "2026-11-18", "11月出荷 SO-2411・SO-2414", "ship:nov", [
      { account: "120", debit: shipSales, credit: 0 },
      { account: "400", debit: 0, credit: shipSales },
      { account: "500", debit: shipCogs, credit: 0 },
      { account: "130", debit: 0, credit: shipCogs },
    ]),
    journal("J-1104", "2026-11-04", "入庫 PO-118 精密シャフト", "receipt:PO-118", [
      { account: "130", debit: purchaseAmount(received[0]), credit: 0 },
      { account: "200", debit: 0, credit: purchaseAmount(received[0]) },
    ]),
    journal("J-1121", "2026-11-20", "入庫 PO-121 制御基板", "receipt:PO-121", [
      { account: "130", debit: purchaseAmount(received[1]), credit: 0 },
      { account: "200", debit: 0, credit: purchaseAmount(received[1]) },
    ]),
    journal("J-1110", "2026-11-10", "交際費 北辰機工 来社会食", "expense:ex-100", [
      { account: "550", debit: 24000, credit: 0 },
      { account: "110", debit: 0, credit: 24000 },
    ]),
  );

  const moves: StockMove[] = [
    { id: "mv-1", date: "2026-11-04", itemId: "a12", qty: 40, reason: "入庫", ref: "PO-118" },
    { id: "mv-2", date: "2026-11-06", itemId: "a12", qty: -30, reason: "出荷", ref: "SO-2411" },
    { id: "mv-3", date: "2026-11-06", itemId: "p1", qty: -40, reason: "出荷", ref: "SO-2411" },
    { id: "mv-4", date: "2026-11-18", itemId: "h7", qty: -6, reason: "出荷", ref: "SO-2414" },
    { id: "mv-5", date: "2026-11-18", itemId: "c3", qty: -10, reason: "出荷", ref: "SO-2414" },
    { id: "mv-6", date: "2026-11-20", itemId: "c3", qty: 20, reason: "入庫", ref: "PO-121" },
  ];

  const state: LedgerState = {
    version: VERSION,
    employees,
    attendance,
    leaves: [
      { id: "lv-1", employeeId: "mori", type: "年次有給", from: "2026-11-12", to: "2026-11-12", days: 1, reason: "私用", status: "approved", approverId: "aoki", comment: "" },
      { id: "lv-2", employeeId: "hayashi", type: "年次有給", from: "2026-11-16", to: "2026-11-17", days: 2, reason: "帰省", status: "approved", approverId: "inoue", comment: "" },
      { id: "lv-3", employeeId: "mori", type: "年次有給", from: "2026-12-04", to: "2026-12-04", days: 1, reason: "通院", status: "pending", approverId: "aoki", comment: "" },
      { id: "lv-4", employeeId: "hayashi", type: "年次有給", from: "2026-12-02", to: "2026-12-02", days: 1, reason: "私用", status: "pending", approverId: "inoue", comment: "" },
    ],
    personnelOrders: [
      {
        id: "HR-12",
        employeeId: "kudo",
        requesterId: "aoki",
        kind: "昇格",
        effective: "2026-12-01",
        nextDept: "品質保証",
        nextTitle: "品質保証主任",
        nextGrade: "M1",
        reason: "是正処置の完了を見て、検査の主担当にする",
        status: "pending",
        approverId: "kurokawa",
        comment: "",
      },
    ],
    expenses: [
      { id: "ex-100", employeeId: "kurokawa", date: "2026-11-10", category: "交際費", amount: 24000, payee: "芝浦 藤むら", description: "北辰機工 来社時の会食", status: "posted", approverId: "fujita", comment: "", journalId: "J-1110" },
      { id: "ex-101", employeeId: "inoue", date: "2026-11-18", category: "旅費交通費", amount: 12840, payee: "JR東日本", description: "北辰機工 訪問（新幹線・タクシー）", status: "pending", approverId: "fujita", comment: "" },
      { id: "ex-102", employeeId: "okada", date: "2026-11-21", category: "消耗品費", amount: 6380, payee: "川口機工商会", description: "工場の測定用消耗品", status: "pending", approverId: "fujita", comment: "" },
    ],
    journals,
    salesOrders,
    purchaseOrders,
    items,
    moves,
    projects: [
      { id: "pj-aorei", name: "青嶺 統合台帳の本稼働", client: "株式会社青嶺製作所", phase: "稼働", leadId: "shiraishi", start: "2026-04-01", goLive: "2026-06-01", note: "人事・勤怠・給与・会計・在庫を、転記なしで一つの台帳に置いた。" },
      { id: "pj-hokushin", name: "北辰機工 人事給与の刷新", client: "株式会社北辰機工", phase: "要件", leadId: "shiraishi", start: "2026-10-01", goLive: "2027-04-01", note: "雇用形態ごとの計算と、グループ2社の会社コード分けが論点。" },
      { id: "pj-toto", name: "東都精機 勤怠と36協定", client: "東都精機株式会社", phase: "テスト", leadId: "shiraishi", start: "2026-08-01", goLive: "2027-01-15", note: "交替勤務と協定超過の見え方を、現場長の画面で確認している。" },
    ],
    requirements: [
      { id: "rq-1", projectId: "pj-hokushin", area: "給与", text: "正社員・嘱託・パートで計算式を分ける", status: "確認中" },
      { id: "rq-2", projectId: "pj-hokushin", area: "勤怠", text: "特別条項は月80時間・年720時間で警報を出す", status: "未着手" },
      { id: "rq-3", projectId: "pj-hokushin", area: "人事", text: "発令の翌月給与に等級を反映する", status: "確認中" },
      { id: "rq-4", projectId: "pj-hokushin", area: "組織", text: "子会社2社を会社コードで分け、人のマスタは一つにする", status: "未着手" },
      { id: "rq-5", projectId: "pj-aorei", area: "会計", text: "出荷と入庫は、在庫と仕訳を同じ操作で更新する", status: "確定" },
      { id: "rq-6", projectId: "pj-aorei", area: "給与", text: "36協定は月45時間、年360時間で見えるようにする", status: "確定" },
    ],
    tests: [
      { id: "ts-1", projectId: "pj-aorei", title: "出荷で在庫が減り、売上と原価の仕訳が立つ", status: "合格", note: "SO-2411 で確認" },
      { id: "ts-2", projectId: "pj-aorei", title: "貸借が一致しない仕訳は保存できない", status: "合格", note: "" },
      { id: "ts-3", projectId: "pj-aorei", title: "給与確定で仕訳が一つだけ立つ", status: "合格", note: "" },
      { id: "ts-4", projectId: "pj-toto", title: "退勤漏れは、過ぎた営業日だけを数える", status: "未実施", note: "" },
      { id: "ts-5", projectId: "pj-toto", title: "月45時間を超えると朱で出る", status: "未実施", note: "" },
      { id: "ts-6", projectId: "pj-toto", title: "夜勤が日をまたいだときの日付の付け方", status: "未実施", note: "" },
    ],
    tickets: [
      { id: "tk-14", title: "通勤経路の変更を、未確定の給与見込へ反映する", module: "給与", priority: "中", status: "対応中", requester: "青木 紗英", assigneeId: "shiraishi", opened: "2026-11-18", detail: "経路が変わった月の通勤手当が、確定前の見込に残るか確認する。" },
      { id: "tk-15", title: "36協定の超過を、工場長の朝の画面に出す", module: "勤怠", priority: "高", status: "起票", requester: "高梨 恵", assigneeId: "shiraishi", opened: "2026-11-25", detail: "埼玉工場は退勤が遅い日がある。超過した人を、製造の朝会の前に見たい。" },
      { id: "tk-16", title: "棚卸金額と会計の突合を、月次点検に固定する", module: "会計", priority: "中", status: "確認待ち", requester: "藤田 蓮", assigneeId: "shiraishi", opened: "2026-11-12", detail: "数量×標準原価と、棚卸資産の残高がズレたときに画面へ出す。" },
      { id: "tk-9", title: "入社時の社会保険案内を手順に残す", module: "人事", priority: "低", status: "完了", requester: "森 陽菜", assigneeId: "shiraishi", opened: "2026-10-02", detail: "資格取得届の担当と期限を、導入手順へ書いた。" },
    ],
    payrollStatus: "open",
    payslips: null,
    audit: [
      { id: "au-1", at: "2026-11-26T18:10:00+09:00", actorId: "inoue", text: "受注 SO-2418 を登録した" },
      { id: "au-2", at: "2026-11-20T15:40:00+09:00", actorId: "okada", text: "制御基板を入庫した" },
      { id: "au-3", at: "2026-11-10T13:05:00+09:00", actorId: "fujita", text: "会食の経費を仕訳した" },
    ],
  };

  for (const row of attendance) {
    if ((row.kind === "work" || row.kind === "remote") && row.date < BUSINESS_DATE && isBusinessDay(row.date)) {
      if (!row.start || !row.end) throw new Error(`退勤漏れが初期データにあります ${row.employeeId} ${row.date}`);
    }
  }

  const issues = health(state);
  if (issues.length) throw new Error(issues.join("\n"));
  return state;
}
