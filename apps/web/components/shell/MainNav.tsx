"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Banknote,
  BookOpen,
  Box,
  HandCoins,
  IdCard,
  LayoutTemplate,
  Mails,
  Megaphone,
  Plug,
  Rss,
  Share2,
  ShoppingBag,
  Shuffle,
  Users,
  UsersRound,
  Zap,
} from "lucide-react";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { cn } from "@/lib/utils";

export const productNavItems = [
  {
    label: "Grow",
    activePrefix: "/grow",
    width: "w-[600px]",
    gridCols: "grid-cols-2",
    children: [
      {
        label: "Subscribers",
        href: "/grow/subscribers",
        description: "Browse all your subscribers and customers.",
        icon: Users,
      },
      {
        label: "Creator Profile",
        href: "/grow/profile",
        description: "Your hub on the internet.",
        icon: IdCard,
      },
      {
        label: "Landing Pages & Forms",
        href: "/grow/landing-pages",
        description: "Gather subscribers with a hosted landing page.",
        icon: LayoutTemplate,
      },
      {
        label: "Recommendations",
        href: "/grow/recommendations",
        description: "Join the Creator Network to cross-promote.",
        icon: Share2,
      },
    ],
  },
  {
    label: "Send",
    activePrefix: "/send",
    width: "w-[600px]",
    gridCols: "grid-cols-2",
    children: [
      {
        label: "Broadcasts",
        href: "/send/broadcasts",
        description:
          "Send an email to some, or all, of your audience, and to your public feed.",
        icon: Megaphone,
      },
      {
        label: "Email Templates",
        href: "/send/templates",
        description:
          "Create email templates to use as a starting point in your emails.",
        icon: LayoutTemplate,
      },
      {
        label: "Sequences",
        href: "/automations/sequences",
        description: "Create multiple emails that are sent in order.",
        icon: Mails,
      },
      {
        label: "Snippets",
        href: "/send/snippets",
        description: "Supercharge your emails with reusable blocks of content.",
        icon: Box,
      },
    ],
  },
  {
    label: "Automate",
    activePrefix: "/automations",
    width: "w-[600px]",
    gridCols: "grid-cols-2",
    children: [
      {
        label: "Visual Automations",
        href: "/automations/visual",
        description: "Create powerful, automated funnels for your audience.",
        icon: Zap,
      },
      {
        label: "App Store",
        href: "/automations/integrations",
        description:
          "Power up your account by connecting with your favorite apps and integrations.",
        icon: Plug,
      },
      {
        label: "Rules",
        href: "/automations/rules",
        description: '"If this, then that" automation rules.',
        icon: Shuffle,
      },
      {
        label: "RSS",
        href: "/automations/rss",
        description:
          "Automagically generate emails or digests when RSS feeds update.",
        icon: Rss,
      },
    ],
  },
  {
    label: "Earn",
    activePrefix: "/earn",
    width: "w-[600px]",
    gridCols: "grid-cols-2",
    children: [
      {
        label: "Products",
        href: "/earn/products",
        description: "Digital goods and bundles.",
        icon: ShoppingBag,
      },
      {
        label: "Tip jar",
        href: "/earn/tip-jar",
        description: "Support your work.",
        icon: HandCoins,
      },
      {
        label: "Payouts",
        href: "/earn/payouts",
        description: "Revenue history.",
        icon: Banknote,
      },
    ],
  },
  {
    label: "Learn",
    activePrefix: "/learn",
    width: "w-[600px]",
    gridCols: "grid-cols-2",
    children: [
      {
        label: "Documentation",
        href: "/learn/docs",
        description: "Guides and docs.",
        icon: BookOpen,
      },
      {
        label: "Community",
        href: "/learn/community",
        description: "Workshops and forums.",
        icon: UsersRound,
      },
    ],
  },
];

export default function MainNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Product navigation" className="flex h-full items-stretch">
      <NavigationMenu className="h-full">
        <NavigationMenuList className="h-full space-x-0.5">
          {productNavItems.map((item) => {
            const isActive = pathname?.startsWith(item.activePrefix);
            return (
              <NavigationMenuItem key={item.label}>
                <NavigationMenuTrigger
                  className={cn(
                    "h-full rounded-none border-b-2 border-transparent bg-transparent px-3.5 text-[13px] font-semibold text-text-muted hover:border-border hover:bg-transparent hover:text-text focus:bg-transparent focus:text-text data-[active]:bg-transparent data-[state=open]:bg-transparent lg:px-4",
                    isActive && "border-brand text-text",
                  )}
                  aria-current={isActive ? "page" : undefined}
                >
                  {item.label}
                </NavigationMenuTrigger>
                <NavigationMenuContent>
                  <div className={cn("p-4", item.width)}>
                    <div className={cn("grid gap-2", item.gridCols)}>
                      {item.children.map((child) => {
                        const Icon = "icon" in child ? child.icon : null;
                        return (
                          <NavigationMenuLink key={child.label} asChild>
                            <Link
                              href={child.href}
                              className="group flex select-none items-start gap-3 rounded-lg p-3 leading-none no-underline outline-none transition-colors hover:bg-surface-muted focus:bg-surface-muted focus-visible:ring-2 focus-visible:ring-brand/30"
                            >
                              {Icon && (
                                <div className="mt-0.5 text-text-muted transition-colors group-hover:text-text">
                                  <Icon className="h-5 w-5" />
                                </div>
                              )}
                              <div>
                                <div className="text-sm font-medium leading-none text-text">
                                  {child.label}
                                </div>
                                <p className="line-clamp-2 text-sm leading-snug text-text-muted mt-1">
                                  {child.description}
                                </p>
                              </div>
                            </Link>
                          </NavigationMenuLink>
                        );
                      })}
                    </div>
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>
            );
          })}
        </NavigationMenuList>
      </NavigationMenu>
    </nav>
  );
}
