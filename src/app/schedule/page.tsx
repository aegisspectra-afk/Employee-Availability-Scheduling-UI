import type { Metadata } from "next";
import { RosterPage } from "@/components/roster/RosterPage";

export const metadata: Metadata = {
  title: "סידור עבודה | G1",
  description:
    "לוח סידור עבודה שבועי לתשע יחידות סיור — משמרות, חוסרים ושיבוץ ידני",
};

export default function Page() {
  return <RosterPage />;
}
