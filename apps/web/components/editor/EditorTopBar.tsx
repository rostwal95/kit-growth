import {
  ArrowLeft,
  BarChart2,
  Eye,
  MoreVertical,
  Pencil,
  Plus,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ReactNode } from "react";
import PublishPopover from "@/components/editor/publish/PublishPopover";
import ReportsDrawer from "@/components/editor/reports/ReportsDrawer";
import SettingsDrawer from "@/components/editor/settings/SettingsDrawer";
import EmbedDialog from "@/components/share/EmbedDialog";
import type { PageSettings } from "@/lib/draftStore";

type EditorTopBarProps = {
  eyebrow?: string;
  pageName: string;
  onNameChange: (value: string) => void;
  tabs?: string[];
  activeTab?: string;
  onTabChange?: (value: string) => void;
  onAddPage?: () => void;
  reportsTitle?: string;
  reportsContext?: { type: "form" | "landing_page"; id?: string | null };
  onSave?: () => void;
  previewContent?: ReactNode;
  onBack?: () => void;
  isSaving?: boolean;
  settings?: PageSettings;
  settingsTitle?: string;
  onSettingsChange?: (settings: PageSettings) => void;
  onPublish?: () => Promise<{ shareUrl?: string } | void>;
  onUnpublish?: () => Promise<void>;
  shareUrl?: string | null;
  embedCode?: string | null;
  published?: boolean;
  localPreview?: boolean;
};

export default function EditorTopBar({
  pageName,
  onAddPage,
  reportsTitle,
  reportsContext,
  onSave,
  previewContent,
  onBack,
  isSaving,
  settings,
  settingsTitle,
  onSettingsChange,
  onPublish,
  onUnpublish,
  shareUrl,
  embedCode,
  published,
  localPreview,
}: EditorTopBarProps) {
  return (
    <div className="border-b border-border bg-surface px-6 py-3">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Back + Title + Add Page */}
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="text-text-muted hover:text-text transition"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2">
            <span className="text-lg font-medium text-text">{pageName}</span>
            <button className="text-text-muted hover:text-text transition">
              <Pencil className="h-4 w-4" />
            </button>
          </div>

          <div className="h-6 w-px bg-border" />

          {onAddPage && (
            <button
              onClick={onAddPage}
              className="flex items-center gap-2 rounded-lg bg-surface-muted px-3 py-1.5 text-sm font-medium text-text hover:bg-border transition"
            >
              <Plus className="h-4 w-4" />
              Add Page
            </button>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {previewContent && (
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-2 text-text-muted hover:text-text"
                >
                  <Eye className="h-4 w-4" />
                  Preview
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90dvh] overflow-auto sm:max-w-5xl">
                <DialogHeader>
                  <DialogTitle>Draft preview</DialogTitle>
                  <DialogDescription>
                    Your current edits. Signup is available after publication.
                  </DialogDescription>
                </DialogHeader>
                {previewContent}
              </DialogContent>
            </Dialog>
          )}

          <ReportsDrawer
            title={reportsTitle}
            contentType={reportsContext?.type}
            contentId={reportsContext?.id}
            trigger={
              <div className="flex items-center gap-2 text-sm font-medium text-text-muted hover:text-text cursor-pointer px-3 py-2 rounded-lg hover:bg-surface-muted transition">
                <BarChart2 className="h-4 w-4" />
                Reports
              </div>
            }
          />

          <SettingsDrawer
            title={settingsTitle}
            settings={settings}
            onSettingsChange={onSettingsChange}
            trigger={
              <Button
                variant="ghost"
                size="sm"
                className="gap-2 text-text-muted hover:text-text"
              >
                <Settings className="h-4 w-4" />
                Settings
              </Button>
            }
          />

          {!localPreview && (
            <EmbedDialog
              shareUrl={shareUrl}
              embedCode={embedCode}
              trigger={
                <button
                  className="p-2 text-text-muted hover:text-text transition"
                  type="button"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
              }
            />
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={onSave}
            disabled={isSaving}
          >
            {isSaving ? "Saving..." : "Save"}
          </Button>

          <PublishPopover
            onPublish={onPublish}
            onUnpublish={onUnpublish}
            published={published}
            previewUrl={shareUrl}
            localPreview={localPreview}
          />
        </div>
      </div>
    </div>
  );
}
