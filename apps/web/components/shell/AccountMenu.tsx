"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, HelpCircle, LogOut, Settings, User } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api, getStoredUserName } from "@/lib/api";
import { getInitials } from "@/lib/utils";
import { isDemoRuntime } from "@/lib/runtime";

export default function AccountMenu({ demo = false }: { demo?: boolean }) {
  const router = useRouter();
  const demoRuntime = demo || isDemoRuntime();
  const [label, setLabel] = useState<string>(
    demoRuntime ? "Alex Morgan" : "Account",
  );

  useEffect(() => {
    let isActive = true;

    if (demoRuntime) {
      return () => {
        isActive = false;
      };
    }

    const syncLabel = () => {
      const storedName = getStoredUserName();
      if (storedName) {
        setLabel(storedName);
      }
    };

    syncLabel();

    api
      .getCurrentUser()
      .then((data) => {
        if (!isActive) return;
        const resolved =
          data.user.name?.trim() || data.user.email?.trim() || null;
        if (resolved) {
          setLabel(resolved);
        }
      })
      .catch((error) => {
        const status = (error as { status?: number })?.status;
        if (status === 401 || status === 404) {
          api.logout();
          setLabel("Account");
        }
      });

    const handleStorage = (event: StorageEvent) => {
      if (event.key === "kit.userName" || event.key === "kit.userEmail") {
        syncLabel();
      }
      if (event.key === "kit.userId" && !event.newValue) {
        setLabel("Account");
      }
    };

    window.addEventListener("storage", handleStorage);

    return () => {
      isActive = false;
      window.removeEventListener("storage", handleStorage);
    };
  }, [demoRuntime]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex h-10 items-center gap-2 rounded-full pl-1 pr-2 text-sm font-medium transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25 sm:pr-3"
        >
          <div
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-avatar text-xs font-bold text-text"
          >
            {getInitials(label) || "AC"}
          </div>
          <span className="sr-only text-sm font-medium text-text sm:not-sr-only">
            {label}
          </span>
          <span className="sr-only"> account menu</span>
          <ChevronDown
            className="h-3.5 w-3.5 text-text-muted"
            aria-hidden="true"
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 p-2">
        <DropdownMenuItem asChild className="gap-3 p-3 cursor-pointer">
          <Link href="/grow/profile" className="flex items-center gap-3">
            <User className="h-4 w-4" />
            <span>Profile</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="gap-3 p-3 cursor-pointer">
          <Link href="/settings" className="flex items-center gap-3">
            <Settings className="h-4 w-4" />
            <span>Settings</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="gap-3 p-3 cursor-pointer">
          <Link href="/learn/docs" className="flex items-center gap-3">
            <HelpCircle className="h-4 w-4" />
            <span>Help</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-3 p-3 cursor-pointer text-text-muted"
          onSelect={() => {
            if (demoRuntime) {
              router.push("/");
              return;
            }
            api.logout();
            router.replace("/signup");
            router.refresh();
          }}
        >
          <LogOut className="h-4 w-4" />
          <span>{demoRuntime ? "Exit demo" : "Log out"}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
