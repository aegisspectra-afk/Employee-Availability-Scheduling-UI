import type { Metadata } from "next";
import { Suspense } from "react";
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
  title: "G1 Workforce",
  description: "מערכת לניהול כוח אדם, משמרות ותפעול",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl" className={`${heebo.variable} h-full antialiased`}>
      <body className="min-h-full bg-background font-sans text-foreground">
        <Suspense fallback={null}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </body>
    </html>
  );
}
