"use client";

import { useEffect, useState } from "react";
import { KanbanBoard } from "@/components/KanbanBoard";
import { LoginPage } from "@/components/LoginPage";
import { apiGet, apiPost } from "@/lib/api";

export default function Home() {
  const [user, setUser] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiGet("/api/me");
        if (res.ok) {
          const data = await res.json();
          setUser(data.username);
        }
      } catch {
        // Network error -- show login page
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleLogout = async () => {
    await apiPost("/api/logout");
    setUser(null);
  };

  if (loading) return null;

  if (!user) {
    return <LoginPage onLogin={(username) => setUser(username)} />;
  }

  return <KanbanBoard username={user} onLogout={handleLogout} />;
}
