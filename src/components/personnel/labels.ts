export const EMPLOYMENT_LABELS: Record<string, string> = {
  ACTIVE: "ACTIVE · פעיל",
  INACTIVE: "INACTIVE · לא פעיל",
  ON_LEAVE: "ON LEAVE · בחופשה",
  SUSPENDED: "SUSPENDED · מושהה",
  TERMINATED: "TERMINATED · סיים העסקה",
};

export const OPERATIONAL_LABELS: Record<string, string> = {
  AVAILABLE: "AVAILABLE · זמין",
  ASSIGNED: "ASSIGNED · משובץ",
  ON_DUTY: "ON DUTY · במשמרת",
  UNAVAILABLE: "UNAVAILABLE · לא זמין",
  UNKNOWN: "UNKNOWN · לא ידוע",
};

export function displayValue(value: string | null | undefined, empty = "לא הוזן") {
  return value && value.trim() ? value : empty;
}

export const ACTIVITY_LABELS: Record<string, string> = {
  employee_create: "יצירת עובד",
  employee_update: "עדכון פרטים",
  employee_status: "שינוי סטטוס",
  employee_unit: "שינוי אזור",
  employee_archive: "ארכוב עובד",
  employee_restore: "החזרה מארכיון",
};
