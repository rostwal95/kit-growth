"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { isDemoRuntime } from "@/lib/runtime";

export default function WelcomeGreeting() {
  const demoRuntime = isDemoRuntime();
  const [name, setName] = useState<string | null>(demoRuntime ? "Alex" : null);

  useEffect(() => {
    let isActive = true;

    if (demoRuntime) {
      return () => {
        isActive = false;
      };
    }

    api
      .getCurrentUser()
      .then((data) => {
        if (!isActive) return;
        const resolved = data.user.name || data.user.email || null;
        setName(resolved);
      })
      .catch((error) => {
        const status = (error as { status?: number })?.status;
        if (!isActive) return;
        if (status === 401 || status === 404) {
          api.logout();
          setName(null);
        }
      });

    return () => {
      isActive = false;
    };
  }, [demoRuntime]);

  const label = name || "";
  const greeting = label ? `Welcome back, ${label}` : "Welcome back";

  return <h1 className="text-3xl font-bold tracking-tight">{greeting}</h1>;
}
