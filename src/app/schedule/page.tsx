import type { Metadata } from "next";
import { SchedulePage } from "@/components/schedule/SchedulePage";

export const metadata: Metadata = {
  title: "סידור עבודה – G1 SmartShift",
  description:
    "לוח סידור עבודה שבועי עם בדיקת התאמה לשיבוץ, מנוחה ושעות עבודה — דמו",
};

export default function Page() {
  return <SchedulePage />;
}
