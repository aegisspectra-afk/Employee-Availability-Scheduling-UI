"use client";

import { useEffect, useState } from "react";
import type { SessionUser } from "@/lib/workforce/types";

export function useSession() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/auth/session")
      .then(async (response) => {
        if (!response.ok) {
          setUser(null);
          return;
        }
        const data = (await response.json()) as { user: SessionUser };
        setUser(data.user);
      })
      .finally(() => setLoading(false));
  }, []);

  return { user, loading };
}
