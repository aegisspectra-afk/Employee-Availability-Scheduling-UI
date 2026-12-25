export const PATROL_BODY = "סיור גוש דן והשפלה";

export const QUALIFICATIONS = [
  "מוקדן מוסמך לילה",
  "מוקדן בכיר",
  "אחמ\"ש",
  "מוקד רואה",
  "סייר רכב",
  "סייר אופנוע",
  "סייר חמוש",
  "מוסמך דיסקונט",
  "מוסמך פועלים",
  "בנקים בסיסי",
  "רמת השרון",
  "נתניה",
  "בני ציון",
  "כפר שמריהו",
  "הרצליה פיתוח",
  "גבעת הלבונה",
  "נווה רום",
  "קרית גנים - רעננה",
  "רעננה",
  "הרצליה",
  "השרון",
  "עמדה 1",
  "בנק ירושלים/מכבי",
  "מנהל משמרת",
  "דוונטיס",
  "אנליטיקה",
  "תצפיתנים",
  "דיספץ'",
  "דוונטיס + אנליטיקה",
  "ארצי",
  "בנק ירושלים",
  "מכבי",
  "עמדה 2",
] as const;

export const AUTHORIZED_VEHICLES = [
  "ג\"ד 5 אופנוע",
  "חפיפות / הדרכות / מטווחים",
  "שפלה 2 ניידת",
  "שפלה 3 ניידת",
  "אבטחת צפון ניידת",
  "אבטחת דרום ניידת",
  "ג\"ד 1 אופנוע",
  "ג\"ד 3 אופנוע",
  "ג\"ד 4 ניידת",
  "ג\"ד 6 אופנוע",
] as const;

export const WEEKDAY_LABELS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

export const MONTH_LABELS = [
  "ינואר",
  "פברואר",
  "מרץ",
  "אפריל",
  "מאי",
  "יוני",
  "יולי",
  "אוגוסט",
  "ספטמבר",
  "אוקטובר",
  "נובמבר",
  "דצמבר",
];

export function splitDate(value: string | null | undefined): { day: string; month: string; year: string } {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { day: "", month: "", year: "" };
  const [year, month, day] = value.split("-");
  return { day: String(Number(day)), month: String(Number(month)), year };
}

export const NEW_PERSONNEL_DEFAULTS = {
  minShifts: 3,
  minWeekendShifts: 0,
  targetShifts: 5,
  maxShifts: 6,
  maxHours: 45,
};

export function composeDate(day: string, month: string, year: string): string | null {
  if (!day || !month || !year) return null;
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (!Number.isInteger(d) || !Number.isInteger(m) || !Number.isInteger(y)) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function missingRequiredFields(input: { fullName: string; phone: string; startDate: string | null }): string[] {
  const missing: string[] = [];
  if (!input.fullName.trim()) missing.push("שם מלא");
  if (!input.phone.trim()) missing.push("טלפון");
  if (!input.startDate) missing.push("תאריך תחילת עבודה");
  return missing;
}
