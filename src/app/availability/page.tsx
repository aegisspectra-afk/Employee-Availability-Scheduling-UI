import type { Metadata } from "next";
import { AvailabilityPage } from "@/components/availability/AvailabilityPage";

export const metadata: Metadata = {
  title: "הגשת זמינות שבועית | G1",
};

export default function Page() {
  return <AvailabilityPage />;
}
