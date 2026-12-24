import type { Metadata } from "next";
import { EmptyPage } from "@/components/layout/EmptyPage";

export const metadata: Metadata = {
  title: "דשבורד | G1",
};

export default function Home() {
  return <EmptyPage title="דשבורד" />;
}
