"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BellRing, X } from "lucide-react";
import type { ChangeNotice } from "@/lib/scheduling/service";

type ChangeNoticeToastProps = {
  notice: ChangeNotice | null;
  onDismiss: () => void;
};

/**
 * Visual illustration of the update message — only shown AFTER the final
 * approval. Nothing is really sent (demo).
 */
export function ChangeNoticeToast({ notice, onDismiss }: ChangeNoticeToastProps) {
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(onDismiss, 9000);
    return () => window.clearTimeout(id);
  }, [notice, onDismiss]);

  return (
    <div
      className="pointer-events-none fixed bottom-4 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
      aria-live="polite"
    >
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="pointer-events-auto rounded-xl border border-slate-200 bg-white p-3 shadow-lg"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                <BellRing className="h-4 w-4" aria-hidden />
                השיבוץ עודכן · {notice.slotLabel}
              </p>
              <button
                type="button"
                onClick={onDismiss}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="סגור הודעה"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="space-y-1.5">
              {notice.messages.map((m) => (
                <li
                  key={m.employeeName}
                  className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <span className="font-semibold text-slate-900">
                    הודעה ל{m.employeeName}:
                  </span>{" "}
                  {m.text}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[10px] text-slate-400">
              המחשה בלבד — לא נשלחה הודעה אמיתית.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
