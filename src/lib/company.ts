import type { AccountType } from "./account-types";

export type { AccountType };

export const VERSION = 1;
export const BUSINESS_DATE = "2026-11-27";
export const PERIOD = "2026-11";
export const FISCAL_START = "2026-04-01";

export const COMPANY = {
  name: "株式会社青嶺製作所",
  kana: "せいりょうせいさくしょ",
  hq: "東京都港区芝浦三丁目",
  plant: "埼玉県川口市",
  fiscal: "2026年4月1日〜2027年3月31日",
};

export const HOLIDAYS = new Set(["2026-11-03", "2026-11-23"]);

export const OT_MONTH_LIMIT = 45 * 60;
export const OT_MONTH_SPECIAL = 60 * 60;
export const OT_YEAR_LIMIT = 360 * 60;
export const MONTHLY_HOURS = 160;
export const OT_PREMIUM = 1.25;
export const HEALTH_RATE = 0.04985;
export const PENSION_RATE = 0.0915;
export const EMPLOY_RATE = 0.0055;
export const INCOME_RATE = 0.05;

export const PHASES = ["要件", "設計", "構築", "テスト", "移行", "稼働"] as const;
export const DEPTS = ["経営", "人事総務", "経理", "業務改革", "営業", "購買", "製造", "品質保証"] as const;
export const GRADES = ["S1", "S2", "M1", "M2", "部長", "役員"] as const;

export const CUSTOMERS = [
  { id: "c-hokushin", name: "株式会社北辰機工", terms: "月末締め翌月末" },
  { id: "c-toto", name: "東都精機株式会社", terms: "月末締め翌々月10日" },
  { id: "c-sagami", name: "相模計測株式会社", terms: "月末締め翌月末" },
];

export const VENDORS = [
  { id: "v-shinano", name: "信濃金属株式会社", terms: "月末締め翌月末" },
  { id: "v-musashi", name: "武蔵電子株式会社", terms: "20日締め翌月末" },
];

export type Account = { code: string; name: string; type: AccountType };

export const ACCOUNTS: Account[] = [
  { code: "110", name: "普通預金", type: "asset" },
  { code: "120", name: "売掛金", type: "asset" },
  { code: "130", name: "棚卸資産", type: "asset" },
  { code: "150", name: "建物", type: "asset" },
  { code: "160", name: "工具器具備品", type: "asset" },
  { code: "200", name: "買掛金", type: "liability" },
  { code: "210", name: "未払金", type: "liability" },
  { code: "230", name: "未払法人税等", type: "liability" },
  { code: "240", name: "預り金", type: "liability" },
  { code: "300", name: "資本金", type: "equity" },
  { code: "310", name: "利益剰余金", type: "equity" },
  { code: "400", name: "売上高", type: "revenue" },
  { code: "500", name: "売上原価", type: "expense" },
  { code: "510", name: "給料手当", type: "expense" },
  { code: "520", name: "旅費交通費", type: "expense" },
  { code: "530", name: "減価償却費", type: "expense" },
  { code: "540", name: "支払手数料", type: "expense" },
  { code: "550", name: "交際費", type: "expense" },
  { code: "560", name: "棚卸差異", type: "expense" },
  { code: "570", name: "消耗品費", type: "expense" },
  { code: "580", name: "通信費", type: "expense" },
];

export const EXPENSE_ACCOUNT: Record<string, string> = {
  旅費交通費: "520",
  交際費: "550",
  消耗品費: "570",
  通信費: "580",
};

export function accountName(code: string): string {
  return ACCOUNTS.find((a) => a.code === code)?.name ?? code;
}
