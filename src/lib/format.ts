import { BUSINESS_DATE, HOLIDAYS } from "./company";

export function yen(n: number): string {
  return new Intl.NumberFormat("ja-JP", {
    style: "currency",
    currency: "JPY",
    maximumFractionDigits: 0,
  }).format(n);
}

export function num(n: number): string {
  return new Intl.NumberFormat("ja-JP").format(n);
}

export function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function isoOf(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = parseDate(value);
  return isoOf(d.getFullYear(), d.getMonth() + 1, d.getDate()) === value;
}

export function weekday(iso: string): string {
  return "日月火水木金土"[parseDate(iso).getDay()];
}

export function jpDate(iso: string): string {
  const d = parseDate(iso);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${weekday(iso)}）`;
}

export function jpStamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("ja-JP", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function isWeekend(iso: string): boolean {
  const day = parseDate(iso).getDay();
  return day === 0 || day === 6;
}

export function isBusinessDay(iso: string): boolean {
  return isIsoDate(iso) && !isWeekend(iso) && !HOLIDAYS.has(iso);
}

export function eachDate(from: string, to: string): string[] {
  const out: string[] = [];
  const cursor = parseDate(from);
  const end = parseDate(to);
  while (cursor <= end) {
    out.push(isoOf(cursor.getFullYear(), cursor.getMonth() + 1, cursor.getDate()));
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

export function businessDays(from: string, to: string): string[] {
  return eachDate(from, to).filter(isBusinessDay);
}

export function hoursLabel(min: number): string {
  const sign = min < 0 ? "-" : "";
  const abs = Math.abs(min);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m ? `${sign}${h}時間${m}分` : `${sign}${h}時間`;
}

export function monthLimitLabel(min: number): string {
  const diff = 45 * 60 - min;
  if (diff >= 0) return `月45時間まで残り ${hoursLabel(diff)}`;
  return `月45時間を ${hoursLabel(-diff)} 超過`;
}

export function parseHHMM(value: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function normTime(value: string): string | null {
  const v = value.slice(0, 5);
  return parseHHMM(v) === null ? null : v;
}

export function rid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`;
}

export const ROLE_LABEL = {
  executive: "経営",
  hr: "人事",
  finance: "経理",
  staff: "社員",
  consultant: "導入・保守",
} as const;

export function businessLabel(): string {
  return jpDate(BUSINESS_DATE);
}
