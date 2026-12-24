"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/workforce/PageFrame";
import { api } from "@/components/workforce/api";

export default function Page() {
  const [text, setText] = useState("");
  useEffect(() => {
    api<{ user: { displayName: string; role: string } }>("/api/v1/me").then((data) => {
      setText(`${data.user.displayName} · ${data.user.role}`);
    });
  }, []);
  return (
    <PageFrame title="פרופיל">
      <p>{text}</p>
    </PageFrame>
  );
}
