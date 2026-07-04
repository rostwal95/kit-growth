import { cn } from "@/lib/utils";
import { Compass, Inbox, Send, Sparkles } from "lucide-react";

interface RecommendationsTabsProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export default function RecommendationsTabs({
  activeTab,
  onTabChange,
}: RecommendationsTabsProps) {
  const tabs = [
    { id: "matches", label: "Matches for you", icon: Sparkles },
    { id: "incoming", label: "Incoming", icon: Inbox },
    { id: "outgoing", label: "Outgoing", icon: Send },
    { id: "discover", label: "Discover", icon: Compass },
  ];

  return (
    <div className="border-b border-border">
      <div className="flex items-center gap-6">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            aria-pressed={activeTab === tab.id}
            className={cn(
              "flex items-center gap-2 border-b-2 px-1 py-4 text-sm font-medium transition-colors",
              activeTab === tab.id
                ? "border-text text-text"
                : "border-transparent text-text-muted hover:text-text",
            )}
          >
            <tab.icon className="size-4" aria-hidden="true" />
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
}
