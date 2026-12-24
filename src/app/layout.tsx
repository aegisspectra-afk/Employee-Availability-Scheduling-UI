import type { Metadata } from "next";
import { Heebo } from "next/font/google";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

const heebo = Heebo({
  variable: "--font-heebo",
  subsets: ["hebrew", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "הגשת זמינות שבועית | G1",
  description:
    "ממשק הגשת זמינות עובדים — אב־טיפוס מקצועי לפלטפורמת תזמון כוח אדם",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl" className={`${heebo.variable} h-full antialiased`}>
      <body className="min-h-full bg-background font-sans text-foreground">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
