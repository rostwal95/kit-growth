"use client";

import { useState, type ReactNode } from "react";
import {
  Globe,
  Mail,
  Search,
  Settings as SettingsIcon,
  Code,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import IncentiveEmailModal from "@/components/editor/settings/IncentiveEmailModal";
import type { PageSettings, IncentiveSettings } from "@/lib/draftStore";

type SettingsDrawerProps = {
  trigger?: ReactNode;
  title?: string;
  settings?: PageSettings;
  onSettingsChange?: (settings: PageSettings) => void;
};

type SettingsTab = "general" | "domain" | "incentive" | "seo" | "advanced";

export default function SettingsDrawer({
  trigger,
  title = "Page Settings",
  settings,
  onSettingsChange,
}: SettingsDrawerProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const [incentiveModalOpen, setIncentiveModalOpen] = useState(false);

  // Local state for the form
  const [localSettings, setLocalSettings] = useState<PageSettings | undefined>(
    settings,
  );

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) setLocalSettings(settings);
    setOpen(nextOpen);
  };

  const handleSave = () => {
    if (localSettings && onSettingsChange) {
      onSettingsChange(localSettings);
    }
    handleOpenChange(false);
  };

  const updateSettings = (
    section: keyof PageSettings,
    key: string,
    value: unknown,
  ) => {
    if (!localSettings) return;
    setLocalSettings({
      ...localSettings,
      [section]: {
        ...(localSettings[section] as Record<string, unknown>),
        [key]: value,
      },
    } as PageSettings);
  };

  const updateIncentiveSettings = (newIncentiveSettings: IncentiveSettings) => {
    if (!localSettings) return;
    setLocalSettings({
      ...localSettings,
      incentive: newIncentiveSettings,
    });
  };

  const tabs: { id: SettingsTab; label: string; icon: LucideIcon }[] = [
    { id: "general", label: "General", icon: SettingsIcon },
    { id: "domain", label: "Domain Name", icon: Globe },
    { id: "incentive", label: "Incentive", icon: Mail },
    { id: "advanced", label: "Advanced", icon: Code },
    { id: "seo", label: "SEO & Analytics", icon: Search },
  ];

  if (!localSettings) {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger asChild>
          <div onClick={() => handleOpenChange(true)}>
            {trigger || (
              <Button variant="outline" size="sm">
                Settings
              </Button>
            )}
          </div>
        </DialogTrigger>
        <DialogContent className="max-w-4xl p-6 h-[600px] bg-surface flex items-center justify-center">
          <DialogTitle className="sr-only">Loading Settings</DialogTitle>
          <div className="text-text-muted" role="status">
            Loading settings...
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger asChild>
          <div onClick={() => handleOpenChange(true)}>
            {trigger || (
              <Button variant="outline" size="sm">
                Settings
              </Button>
            )}
          </div>
        </DialogTrigger>
        <DialogContent className="block max-w-4xl p-0 gap-0 h-[600px] overflow-hidden bg-surface sm:max-w-4xl">
          <div className="flex h-full">
            {/* Sidebar */}
            <div className="w-64 border-r border-border bg-surface-muted/50 p-6 flex flex-col shrink-0">
              <DialogHeader className="mb-6 px-2 text-left">
                <DialogTitle className="text-lg font-semibold text-text">
                  {title}
                </DialogTitle>
              </DialogHeader>
              <nav className="space-y-1">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      activeTab === tab.id
                        ? "bg-surface text-text shadow-sm ring-1 ring-border"
                        : "text-text-muted hover:bg-surface-muted hover:text-text",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>
            </div>

            {/* Content */}
            <div className="flex-1 flex flex-col bg-surface overflow-hidden">
              <div className="flex-1 overflow-y-auto p-8">
                {activeTab === "general" && (
                  <div className="space-y-8 max-w-2xl">
                    <div className="space-y-6">
                      <p className="text-sm font-medium text-text">
                        When a visitor subscribes to the page:
                      </p>

                      <div className="space-y-4">
                        {/* Success Message Option */}
                        <div className="space-y-3">
                          <label className="flex items-start gap-3 cursor-pointer">
                            <input
                              type="radio"
                              name="success-action"
                              checked={
                                localSettings.general.successAction ===
                                "message"
                              }
                              onChange={() =>
                                updateSettings(
                                  "general",
                                  "successAction",
                                  "message",
                                )
                              }
                              className="mt-1 text-primary focus:ring-brand"
                            />
                            <span className="text-sm font-medium text-text">
                              Show a success message
                            </span>
                          </label>
                          <div className="ml-7">
                            <textarea
                              aria-label="Success message"
                              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none h-24 resize-none"
                              value={localSettings.general.successMessage || ""}
                              onChange={(e) =>
                                updateSettings(
                                  "general",
                                  "successMessage",
                                  e.target.value,
                                )
                              }
                            />
                          </div>
                        </div>

                        {/* Redirect to Thank You Page Option */}
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="radio"
                            name="success-action"
                            checked={
                              localSettings.general.successAction ===
                              "redirect_thank_you"
                            }
                            onChange={() =>
                              updateSettings(
                                "general",
                                "successAction",
                                "redirect_thank_you",
                              )
                            }
                            className="text-primary focus:ring-brand"
                          />
                          <span className="text-sm text-text">
                            Redirect to thank you page
                          </span>
                        </label>

                        {/* Redirect to External Page Option */}
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="radio"
                            name="success-action"
                            checked={
                              localSettings.general.successAction ===
                              "redirect_external"
                            }
                            onChange={() =>
                              updateSettings(
                                "general",
                                "successAction",
                                "redirect_external",
                              )
                            }
                            className="text-primary focus:ring-brand"
                          />
                          <span className="text-sm text-text">
                            Redirect to an external page
                          </span>
                        </label>
                        {localSettings.general.successAction ===
                        "redirect_external" ? (
                          <div className="ml-7">
                            <input
                              type="text"
                              aria-label="External redirect URL"
                              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                              placeholder="https://example.com/thank-you"
                              value={localSettings.general.redirectUrl || ""}
                              onChange={(e) =>
                                updateSettings(
                                  "general",
                                  "redirectUrl",
                                  e.target.value,
                                )
                              }
                            />
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === "domain" && (
                  <div className="space-y-8 max-w-2xl">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label
                          htmlFor="page-custom-domain"
                          className="text-sm font-medium text-text"
                        >
                          Custom Domain
                        </label>
                        <select
                          id="page-custom-domain"
                          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                          value={localSettings.domain.customDomain}
                          onChange={(e) =>
                            updateSettings(
                              "domain",
                              "customDomain",
                              e.target.value,
                            )
                          }
                        >
                          <option>ck.page (Default)</option>
                          <option>pages.robert.com</option>
                          <option>+ Connect new domain</option>
                        </select>
                      </div>

                      <div className="space-y-2">
                        <label
                          htmlFor="page-path"
                          className="text-sm font-medium text-text"
                        >
                          Page Path
                        </label>
                        <div className="flex items-center rounded-lg border border-border bg-surface px-3 py-2 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
                          <span className="text-sm text-text-muted">
                            ck.page/
                          </span>
                          <input
                            id="page-path"
                            type="text"
                            className="flex-1 bg-transparent px-1 text-sm text-text focus:outline-none"
                            value={localSettings.domain.pagePath}
                            onChange={(e) =>
                              updateSettings(
                                "domain",
                                "pagePath",
                                e.target.value,
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === "incentive" && (
                  <div className="space-y-8 max-w-2xl">
                    <div className="space-y-6">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={localSettings.incentive.enabled}
                          onChange={(e) =>
                            updateSettings(
                              "incentive",
                              "enabled",
                              e.target.checked,
                            )
                          }
                          className="mt-1 rounded border-border text-primary focus:ring-brand"
                        />
                        <div>
                          <div className="text-sm font-medium text-text">
                            Send incentive email
                          </div>
                          <div className="text-sm text-text-muted mt-1">
                            This will be sent once to new subscribers from this
                            form.
                          </div>
                        </div>
                      </div>

                      <div className="pl-7 space-y-4">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setIncentiveModalOpen(true)}
                        >
                          Edit Email Contents
                        </Button>
                        <div>
                          <p className="text-sm text-text-muted">
                            Incentive emails deliver the promised resource after
                            a subscriber confirms.
                          </p>
                        </div>
                      </div>

                      <label className="flex items-center gap-3 pt-4 border-t border-border">
                        <input
                          type="checkbox"
                          checked={localSettings.incentive.autoConfirm}
                          onChange={(e) =>
                            updateSettings(
                              "incentive",
                              "autoConfirm",
                              e.target.checked,
                            )
                          }
                          className="rounded border-border text-primary focus:ring-brand"
                        />
                        <span className="text-sm font-medium text-text">
                          Auto-confirm new subscribers
                        </span>
                      </label>

                      <div className="space-y-3 pt-4 border-t border-border">
                        <p className="text-sm font-medium text-text">
                          After confirming redirect to:
                        </p>
                        <div className="flex rounded-lg border border-border p-1 bg-surface-muted w-fit">
                          <button
                            onClick={() =>
                              updateSettings("incentive", "redirectType", "url")
                            }
                            className={cn(
                              "px-4 py-1.5 text-sm font-medium rounded-md transition-all",
                              localSettings.incentive.redirectType === "url"
                                ? "bg-surface shadow-sm text-text"
                                : "text-text-muted hover:text-text",
                            )}
                          >
                            URL
                          </button>
                          <button
                            onClick={() =>
                              updateSettings(
                                "incentive",
                                "redirectType",
                                "download",
                              )
                            }
                            className={cn(
                              "px-4 py-1.5 text-sm font-medium rounded-md transition-all",
                              localSettings.incentive.redirectType ===
                                "download"
                                ? "bg-surface shadow-sm text-text"
                                : "text-text-muted hover:text-text",
                            )}
                          >
                            Download
                          </button>
                        </div>
                        {localSettings.incentive.redirectType === "url" ? (
                          <input
                            type="text"
                            aria-label="Post-confirmation redirect URL"
                            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                            value={localSettings.incentive.redirectUrl || ""}
                            onChange={(e) =>
                              updateSettings(
                                "incentive",
                                "redirectUrl",
                                e.target.value,
                              )
                            }
                          />
                        ) : (
                          <div className="rounded-lg border border-dashed border-border bg-surface-muted p-8 text-center hover:bg-accent transition-colors cursor-pointer">
                            <div className="text-sm text-text-muted">
                              Click to upload a file
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === "seo" && (
                  <div className="space-y-8 max-w-2xl">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label
                          htmlFor="seo-title"
                          className="text-sm font-medium text-text"
                        >
                          SEO Title
                        </label>
                        <input
                          id="seo-title"
                          type="text"
                          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                          placeholder="Page title for search engines"
                          value={localSettings.seo.title}
                          onChange={(e) =>
                            updateSettings("seo", "title", e.target.value)
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <label
                          htmlFor="seo-description"
                          className="text-sm font-medium text-text"
                        >
                          SEO Description
                        </label>
                        <textarea
                          id="seo-description"
                          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none h-24 resize-none"
                          placeholder="Description for search results"
                          value={localSettings.seo.description}
                          onChange={(e) =>
                            updateSettings("seo", "description", e.target.value)
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <label
                          htmlFor="seo-image"
                          className="text-sm font-medium text-text"
                        >
                          Social Image
                        </label>
                        <input
                          id="seo-image"
                          type="text"
                          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                          placeholder="https://cdn.example.com/preview.png"
                          value={localSettings.seo.image || ""}
                          onChange={(e) =>
                            updateSettings("seo", "image", e.target.value)
                          }
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === "advanced" && (
                  <div className="space-y-8 max-w-2xl">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label
                          htmlFor="return-visitor-behavior"
                          className="text-sm font-medium text-text"
                        >
                          Return visitor behavior
                        </label>
                        <select
                          id="return-visitor-behavior"
                          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                          value={
                            localSettings.advanced.returnVisitorBehavior ||
                            "show_form"
                          }
                          onChange={(e) =>
                            updateSettings(
                              "advanced",
                              "returnVisitorBehavior",
                              e.target.value,
                            )
                          }
                        >
                          <option value="show_form">
                            Keep showing the form
                          </option>
                          <option value="hide_form">Hide the form</option>
                          <option value="custom_content">
                            Replace the form with custom content
                          </option>
                        </select>
                        {localSettings.advanced.returnVisitorBehavior ===
                        "custom_content" ? (
                          <textarea
                            aria-label="Returning visitor custom message"
                            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none h-20 resize-none"
                            placeholder="Paste the custom message to show returning visitors."
                            value={
                              localSettings.advanced.returnVisitorMessage || ""
                            }
                            onChange={(e) =>
                              updateSettings(
                                "advanced",
                                "returnVisitorMessage",
                                e.target.value,
                              )
                            }
                          />
                        ) : null}
                      </div>

                      <label className="flex items-center gap-3 text-sm text-text">
                        <input
                          type="checkbox"
                          checked={Boolean(
                            localSettings.advanced.sendSubscriberDataToThankYou,
                          )}
                          onChange={(e) =>
                            updateSettings(
                              "advanced",
                              "sendSubscriberDataToThankYou",
                              e.target.checked,
                            )
                          }
                          className="rounded border-border text-primary focus:ring-brand"
                        />
                        Send subscriber data to the thank you page
                      </label>

                      <label className="flex items-center gap-3 text-sm text-text">
                        <input
                          type="checkbox"
                          checked={Boolean(
                            localSettings.advanced.recaptchaEnabled,
                          )}
                          onChange={(e) =>
                            updateSettings(
                              "advanced",
                              "recaptchaEnabled",
                              e.target.checked,
                            )
                          }
                          className="rounded border-border text-primary focus:ring-brand"
                        />
                        Enable invisible reCAPTCHA (stub)
                      </label>

                      <div className="space-y-2">
                        <label
                          htmlFor="facebook-pixel-id"
                          className="text-sm font-medium text-text"
                        >
                          Facebook Pixel ID
                        </label>
                        <input
                          id="facebook-pixel-id"
                          type="text"
                          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                          placeholder="e.g. 123456789"
                          value={localSettings.advanced.facebookPixelId || ""}
                          onChange={(e) =>
                            updateSettings(
                              "advanced",
                              "facebookPixelId",
                              e.target.value,
                            )
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <label
                          htmlFor="google-analytics-id"
                          className="text-sm font-medium text-text"
                        >
                          Google Analytics ID
                        </label>
                        <input
                          id="google-analytics-id"
                          type="text"
                          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                          placeholder="e.g. UA-123456-7"
                          value={localSettings.advanced.googleAnalyticsId || ""}
                          onChange={(e) =>
                            updateSettings(
                              "advanced",
                              "googleAnalyticsId",
                              e.target.value,
                            )
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <label
                          htmlFor="custom-header-code"
                          className="text-sm font-medium text-text"
                        >
                          Custom Header Code
                        </label>
                        <textarea
                          id="custom-header-code"
                          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm font-mono text-text focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none h-32 resize-none"
                          placeholder="<script>...</script>"
                          value={localSettings.advanced.customHeaderCode || ""}
                          onChange={(e) =>
                            updateSettings(
                              "advanced",
                              "customHeaderCode",
                              e.target.value,
                            )
                          }
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-border bg-surface p-6">
                <Button variant="ghost" onClick={() => handleOpenChange(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSave}>Save</Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <IncentiveEmailModal
        open={incentiveModalOpen}
        onOpenChange={setIncentiveModalOpen}
        settings={localSettings.incentive}
        onSettingsChange={updateIncentiveSettings}
      />
    </>
  );
}
