import type { Worker } from "./types";

/**
 * Names from the delivered employee list, in file order.
 * Trailing spaces from the CSV are trimmed. No phones, units, or scope were supplied.
 */
const APPROVED_WORKER_NAMES = [
  "אבי אביב",
  "אברהם בזה",
  "אברהם גודו",
  "אדם אבו נאצר",
  "אופיר אדוט",
  "אור פנטה",
  "אושרי וולף",
  "איגור ציגרינוב",
  "איליה קרנר",
  "אילן מוללם",
  "אליאס סאבא",
  "אנס וחידי",
  "אריאל איליאייב",
  "דניאל טימופייב",
  "וודיע אלטורי",
  "חיים בן זאב",
  'יובל לוי - קב"ט',
  "יוסי חוני",
  "יוסי יברקן",
  "ינון הררי",
  "יניב יעקב",
  "לאוניד סוכוביצקי",
  "ליאור לחיאני",
  "ליאור שוקר",
  "לירן לקאי",
  "מאשה צרפין",
  "מוחמד ח'אלדי",
  "מוסטפה מרעי",
  "מייק בסין",
  "משה שרגאי",
  "נאדר דיפאללה",
  "נאיל אסעיד",
  "נדב מחרר",
  "סולומון וורטאו",
  "סמי אבו קשק",
  "סרגיי קלינין",
  "עבד אלטורי",
  "עבד כעדאן",
  "עומרי שמואל",
  "עלי דסוקי",
  "קובי פיטוסי",
  "שלו נגטו",
  "שמעון אלבז",
  "ששון חביב",
] as const;

export function seedWorkers(): Worker[] {
  return APPROVED_WORKER_NAMES.map((displayName, index) => ({
    id: `worker-${String(index + 1).padStart(2, "0")}`,
    displayName,
    active: true,
    role: "",
    unit: "",
  }));
}

export function approvedWorkerIds(): Set<string> {
  return new Set(seedWorkers().map((worker) => worker.id));
}
