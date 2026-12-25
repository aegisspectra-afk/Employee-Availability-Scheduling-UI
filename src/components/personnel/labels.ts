export const EMPLOYMENT_LABELS: Record<string, string> = {
  ACTIVE: "פעיל",
  INACTIVE: "לא פעיל",
  ON_LEAVE: "בחופשה",
  SUSPENDED: "מושהה",
  TERMINATED: "סיים העסקה",
};

export const OPERATIONAL_LABELS: Record<string, string> = {
  AVAILABLE: "זמין",
  ASSIGNED: "משובץ",
  ON_DUTY: "במשמרת",
  UNAVAILABLE: "לא זמין",
  UNKNOWN: "לא ידוע",
};

export const LEAVE_KIND_LABELS: Record<string, string> = {
  annual: "חופשה שנתית",
  sick: "מחלה",
  reserve: "מילואים",
  holiday: "חג",
  other: "היעדרות",
};

export const LEAVE_STATUS_LABELS: Record<string, string> = {
  pending: "ממתין",
  approved: "אושר",
  rejected: "נדחה",
};

export const SWAP_STATUS_LABELS: Record<string, string> = {
  pending_peer: "ממתין לאישור העמית",
  pending_manager: "ממתין לאישור מנהל",
  approved: "אושר",
  rejected: "נדחה",
};

export const AVAILABILITY_STATUS_LABELS: Record<string, string> = {
  available: "זמין",
  preferred: "מועדף",
  unavailable: "לא זמין",
  approved_constraint: "מגבלה מאושרת",
};

export const COMPLIANCE_OUTCOME_LABELS: Record<string, string> = {
  BLOCK: "חסימה",
  WARNING: "אזהרה",
  APPROVAL: "נדרש אישור",
  PASS: "עבר",
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  login: "התחברות",
  login_failed: "התחברות נכשלה",
  logout: "יציאה",
  assign: "שיבוץ",
  unassign: "הסרת שיבוץ",
  publish: "פרסום",
  leave_submit: "הגשת חופשה",
  leave_decide: "החלטת חופשה",
  swap_request: "בקשת החלפה",
  swap_peer_accept: "אישור עמית להחלפה",
  swap_approve: "אישור החלפה",
  swap_reject: "דחיית החלפה",
  attendance: "נוכחות",
  availability_submit: "הגשת זמינות",
  availability_draft: "שמירת טיוטת זמינות",
  availability_manager_submit: "הגשת זמינות בשם עובד",
  availability_manager_edit: "שינוי הגשת זמינות",
  availability_reopen: "פתיחת הגשת זמינות מחדש",
  availability_constraint: "מגבלה מאושרת",
  employee_create: "יצירת עובד",
  employee_update: "עדכון כרטיס עובד",
  employee_status: "שינוי סטטוס",
  employee_unit: "שינוי אזור",
  employee_archive: "ארכוב עובד",
  employee_restore: "החזרה מארכיון",
  employee_join_message: "הודעת הצטרפות",
  profile_update: "עדכון פרופיל",
  account_provision: "יצירת חשבון",
  password_reset: "איפוס סיסמה",
  labor_rules: "עדכון חוקי עבודה",
  day_structure: "שינוי מבנה יום",
  unit_address: "עדכון כתובת מבצעית",
  cancel_published_shift: "ביטול משמרת שפורסמה",
  delete_draft_shift: "מחיקת טיוטת משמרת",
};

export function displayValue(value: string | null | undefined, empty = "לא הוזן") {
  return value && value.trim() ? value : empty;
}

export function labelOf(map: Record<string, string>, value: string | null | undefined, empty = "לא הוגדר") {
  if (!value) return empty;
  return map[value] ?? empty;
}

export function formatWhen(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    return day ? `${Number(day[3])}.${Number(day[2])}.${day[1]}` : value;
  }
  return date.toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" });
}

export function personnelNumber(code: string) {
  const match = /^P-(\d+)$/.exec(code);
  return match ? `מספר ${match[1]}` : code;
}

export const ACTIVITY_LABELS: Record<string, string> = {
  employee_create: "יצירת עובד",
  employee_update: "עדכון פרטים",
  employee_status: "שינוי סטטוס",
  employee_unit: "שינוי אזור",
  employee_archive: "ארכוב עובד",
  employee_restore: "החזרה מארכיון",
};
