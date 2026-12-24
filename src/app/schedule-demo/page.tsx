import type { Metadata } from "next";
import { SchedulePage } from "@/components/schedule/SchedulePage";

export const metadata: Metadata = {
  title: "דמו SmartShift | G1",
  description:
    "לוח דמו ישן לסידור יחידה אחת — אינו לוח הסידור המבצעי",
};

export default function Page() {
  return <SchedulePage />;
}
