"use client";

import Link from "next/link";
import { ArrowLeft, CircleHelp, Menu } from "lucide-react";
import CommandMenu from "@/components/command/CommandMenu";
import AccountMenu from "@/components/shell/AccountMenu";
import MainNav, { productNavItems } from "@/components/shell/MainNav";
import NotificationsPopover from "@/components/shell/NotificationsPopover";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function ProductTopNav({ demo = false }: { demo?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/96 backdrop-blur supports-[backdrop-filter]:bg-surface/92">
      <div className="mx-auto flex min-h-16 w-full max-w-[1600px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          href="/dashboard"
          className="flex shrink-0 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25"
          aria-label={demo ? "Kit demo dashboard" : "Kit dashboard"}
        >
          <span className="font-[var(--font-display)] text-[32px] font-black leading-none tracking-[-0.08em]">
            Kit
          </span>
          {demo ? (
            <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] font-semibold leading-none text-text-muted">
              Demo
            </span>
          ) : null}
        </Link>

        <div className="ml-4 hidden self-stretch md:flex lg:ml-8">
          <MainNav />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <MobileProductMenu />
          <CommandMenu compact />
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="rounded-full text-text-muted hover:text-text"
          >
            <Link href="/learn/docs" aria-label="Help and documentation">
              <CircleHelp className="size-[19px]" />
            </Link>
          </Button>
          <NotificationsPopover />
          {demo ? (
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="hidden rounded-lg px-2.5 text-text-muted hover:text-text xl:inline-flex"
            >
              <Link href="/">
                <ArrowLeft className="size-4" aria-hidden="true" />
                Exit demo
              </Link>
            </Button>
          ) : null}
          <AccountMenu demo={demo} />
        </div>
      </div>
    </header>
  );
}

function MobileProductMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="rounded-full md:hidden"
          aria-label="Open product navigation"
        >
          <Menu className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 rounded-xl p-2">
        <DropdownMenuLabel className="px-3 py-2 text-xs uppercase tracking-[0.12em] text-text-muted">
          Product
        </DropdownMenuLabel>
        {productNavItems.map((section, sectionIndex) => (
          <div key={section.label}>
            {sectionIndex > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuLabel className="px-3 pt-2 text-sm">
              {section.label}
            </DropdownMenuLabel>
            {section.children.map((item) => (
              <DropdownMenuItem
                key={item.href}
                asChild
                className="rounded-lg p-0"
              >
                <Link
                  href={item.href}
                  className="flex w-full items-center gap-3 px-3 py-2.5"
                >
                  <item.icon
                    className="size-4 text-text-muted"
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              </DropdownMenuItem>
            ))}
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
