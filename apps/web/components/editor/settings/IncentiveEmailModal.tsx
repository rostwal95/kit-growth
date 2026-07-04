"use client";

import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Type,
  Droplet,
  Link as LinkIcon,
  Zap,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  defaultIncentiveSettings,
  type IncentiveSettings,
} from "@/lib/draftStore";
import { getStoredUserEmail, getStoredUserName } from "@/lib/api";

type IncentiveEmailModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: IncentiveSettings;
  onSettingsChange: (settings: IncentiveSettings) => void;
};

export default function IncentiveEmailModal({
  open,
  onOpenChange,
  settings,
  onSettingsChange,
}: IncentiveEmailModalProps) {
  const [localSettings, setLocalSettings] =
    useState<IncentiveSettings>(settings);
  const editorRef = useRef<HTMLDivElement>(null);
  const storedName = getStoredUserName();
  const storedEmail = getStoredUserEmail();

  const userFromAddress = useMemo(() => {
    if (!storedEmail) {
      return storedName ? storedName.trim() : "";
    }
    if (storedName && storedName.trim()) {
      return `${storedName.trim()} <${storedEmail.trim()}>`;
    }
    return storedEmail.trim();
  }, [storedEmail, storedName]);

  useEffect(() => {
    queueMicrotask(() => setLocalSettings(settings));
  }, [settings, open]);

  useEffect(() => {
    if (!open || !userFromAddress) {
      return;
    }
    queueMicrotask(() => {
      setLocalSettings((prev) => {
        const currentAddress = prev.fromAddress?.trim() ?? "";
        const isDefault =
          !currentAddress ||
          currentAddress === defaultIncentiveSettings.fromAddress;
        return isDefault ? { ...prev, fromAddress: userFromAddress } : prev;
      });
    });
  }, [open, userFromAddress]);

  const handleSave = () => {
    let currentBody = localSettings.body;
    if (editorRef.current) {
      currentBody =
        editorRef.current.innerHTML + "<p>It's good to have you!</p>";
    }
    onSettingsChange({
      ...localSettings,
      body: currentBody,
    });
    onOpenChange(false);
  };

  const updateButton = <Key extends keyof IncentiveSettings["button"]>(
    key: Key,
    value: IncentiveSettings["button"][Key],
  ) => {
    setLocalSettings({
      ...localSettings,
      button: {
        ...localSettings.button,
        [key]: value,
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col max-w-[90vw] w-full max-w-6xl h-[85vh] p-0 gap-0 overflow-hidden bg-surface-muted sm:max-w-6xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-surface border-b border-border shrink-0">
          <DialogTitle className="text-lg font-semibold text-text">
            Incentive email
          </DialogTitle>
        </div>

        <div className="flex flex-1 overflow-hidden min-h-0">
          {/* Main Content - Editor */}
          <div className="flex-1 p-8 overflow-y-auto">
            <div className="max-w-3xl mx-auto space-y-6">
              {/* Subject Line */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-text-muted uppercase tracking-wider">
                  Subject line
                </label>
                <input
                  type="text"
                  value={localSettings.subject}
                  onChange={(e) =>
                    setLocalSettings({
                      ...localSettings,
                      subject: e.target.value,
                    })
                  }
                  className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                />
              </div>

              {/* Email Editor */}
              <div className="bg-surface rounded-lg border border-border shadow-sm min-h-[500px] flex flex-col">
                {/* Toolbar */}
                <div className="flex items-center gap-1 p-2 border-b border-border flex-wrap">
                  <div className="flex items-center border-r border-border pr-2 mr-2 gap-1">
                    <button className="p-1.5 text-text-muted hover:bg-surface-muted rounded">
                      <Type className="w-4 h-4" />
                    </button>
                    <button className="p-1.5 text-text-muted hover:bg-surface-muted rounded">
                      <Droplet className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center border-r border-border pr-2 mr-2 gap-1">
                    <button
                      className="p-1.5 text-text-muted hover:bg-surface-muted rounded"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        document.execCommand("bold");
                      }}
                    >
                      <Bold className="w-4 h-4" />
                    </button>
                    <button
                      className="p-1.5 text-text-muted hover:bg-surface-muted rounded"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        document.execCommand("italic");
                      }}
                    >
                      <Italic className="w-4 h-4" />
                    </button>
                    <button
                      className="p-1.5 text-text-muted hover:bg-surface-muted rounded"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        document.execCommand("underline");
                      }}
                    >
                      <Underline className="w-4 h-4" />
                    </button>
                    <button
                      className="p-1.5 text-text-muted hover:bg-surface-muted rounded"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        document.execCommand("strikethrough");
                      }}
                    >
                      <Strikethrough className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center border-r border-border pr-2 mr-2 gap-1">
                    <button
                      className="p-1.5 text-text-muted hover:bg-surface-muted rounded"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        document.execCommand("justifyLeft");
                      }}
                    >
                      <AlignLeft className="w-4 h-4" />
                    </button>
                    <button
                      className="p-1.5 text-text-muted hover:bg-surface-muted rounded"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        document.execCommand("justifyCenter");
                      }}
                    >
                      <AlignCenter className="w-4 h-4" />
                    </button>
                    <button
                      className="p-1.5 text-text-muted hover:bg-surface-muted rounded"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        document.execCommand("justifyRight");
                      }}
                    >
                      <AlignRight className="w-4 h-4" />
                    </button>
                    <button
                      className="p-1.5 text-text-muted hover:bg-surface-muted rounded"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        document.execCommand("justifyFull");
                      }}
                    >
                      <AlignJustify className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    className="p-1.5 text-text-muted hover:bg-surface-muted rounded"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      const url = prompt("Enter URL:");
                      if (url) document.execCommand("createLink", false, url);
                    }}
                  >
                    <LinkIcon className="w-4 h-4" />
                  </button>
                </div>

                {/* Editor Body */}
                <div className="p-8 flex-1 font-sans text-text leading-relaxed">
                  <div
                    ref={editorRef}
                    className="outline-none focus:ring-2 focus:ring-brand/20 rounded p-1 -m-1"
                    contentEditable
                    suppressContentEditableWarning
                    dangerouslySetInnerHTML={{
                      __html: localSettings.body.split(
                        "<p>It's good to have you!</p>",
                      )[0],
                    }}
                    onBlur={() => {
                      if (editorRef.current) {
                        setLocalSettings((prev) => ({
                          ...prev,
                          body:
                            editorRef.current!.innerHTML +
                            "<p>It's good to have you!</p>",
                        }));
                      }
                    }}
                  />

                  <div className="my-6">
                    <button
                      style={{
                        backgroundColor: localSettings.button.backgroundColor,
                        color: localSettings.button.textColor,
                        borderRadius:
                          localSettings.button.radius === "none"
                            ? "0"
                            : localSettings.button.radius === "small"
                              ? "4px"
                              : localSettings.button.radius === "large"
                                ? "8px"
                                : "9999px",
                        width:
                          localSettings.button.width === "full"
                            ? "100%"
                            : "auto",
                        padding:
                          localSettings.button.size === "small"
                            ? "8px 16px"
                            : localSettings.button.size === "medium"
                              ? "12px 24px"
                              : "16px 32px",
                        fontSize:
                          localSettings.button.size === "small"
                            ? "14px"
                            : localSettings.button.size === "medium"
                              ? "16px"
                              : "18px",
                      }}
                      className="font-medium transition-opacity hover:opacity-90"
                    >
                      {localSettings.button.text}
                    </button>
                  </div>

                  <p className="mb-8">It&apos;s good to have you!</p>

                  <div className="mt-12 pt-6 border-t border-border text-xs text-text-muted">
                    <p className="mb-2">
                      You&apos;re receiving this email because you signed up on{" "}
                      <a href="#" className="underline">
                        my site
                      </a>
                      , downloaded one of my free resources, or perhaps
                      purchased one of my products. To stop receiving emails
                      like this,{" "}
                      <a href="#" className="underline">
                        update your preferences
                      </a>{" "}
                      or{" "}
                      <a href="#" className="underline">
                        unsubscribe
                      </a>
                      .
                    </p>
                    <p>113 Cherry St #92768, Seattle, WA 98104-2205</p>
                  </div>
                </div>

                <div className="px-4 py-2 bg-surface-muted border-t border-border text-right text-xs text-text-muted">
                  23 words
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar - Settings */}
          <div className="w-80 bg-surface border-l border-border flex flex-col overflow-y-auto">
            <div className="p-6 space-y-8">
              {/* From Address */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-text-muted uppercase tracking-wider">
                  From address
                </label>
                <select
                  className="w-full px-3 py-2 bg-surface border border-border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-brand"
                  value={localSettings.fromAddress}
                  onChange={(e) =>
                    setLocalSettings({
                      ...localSettings,
                      fromAddress: e.target.value,
                    })
                  }
                >
                  {[userFromAddress, localSettings.fromAddress]
                    .filter(
                      (value, index, self) =>
                        value && self.indexOf(value) === index,
                    )
                    .map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                </select>
              </div>

              {/* Button Settings */}
              <div className="border rounded-lg border-border overflow-hidden">
                <div className="bg-surface-muted px-4 py-2 border-b border-border text-sm font-medium text-text">
                  Email &gt; Button
                </div>
                <div className="p-4 space-y-6">
                  {/* URL */}
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-text">URL</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={localSettings.button.url}
                        onChange={(e) => updateButton("url", e.target.value)}
                        className="w-full pl-3 pr-10 py-2 border border-border rounded-md text-sm bg-surface-muted text-text-muted"
                        readOnly
                      />
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted">
                        <Zap className="w-4 h-4" />
                      </div>
                    </div>
                  </div>

                  {/* Colors */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-text">
                        Background color
                      </label>
                      <div className="flex items-center gap-2 border border-border rounded-md p-1">
                        <input
                          type="color"
                          value={localSettings.button.backgroundColor}
                          onChange={(e) =>
                            updateButton("backgroundColor", e.target.value)
                          }
                          className="w-6 h-6 rounded cursor-pointer border-none p-0"
                        />
                        <span className="text-xs text-text-muted uppercase">
                          {localSettings.button.backgroundColor}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-text">
                        Text color
                      </label>
                      <div className="flex items-center gap-2 border border-border rounded-md p-1">
                        <input
                          type="color"
                          value={localSettings.button.textColor}
                          onChange={(e) =>
                            updateButton("textColor", e.target.value)
                          }
                          className="w-6 h-6 rounded cursor-pointer border-none p-0"
                        />
                        <span className="text-xs text-text-muted uppercase">
                          {localSettings.button.textColor}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Size */}
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-text">
                      Size
                    </label>
                    <div className="flex rounded-md border border-border overflow-hidden">
                      {(["small", "medium", "large"] as const).map((size) => (
                        <button
                          key={size}
                          onClick={() => updateButton("size", size)}
                          className={`flex-1 py-1.5 text-xs font-medium capitalize ${
                            localSettings.button.size === size
                              ? "bg-surface-muted text-text"
                              : "bg-surface text-text-muted hover:bg-surface-muted"
                          } ${size !== "large" ? "border-r border-border" : ""}`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Rounded Corners */}
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-text">
                      Rounded corners
                    </label>
                    <div className="flex rounded-md border border-border overflow-hidden">
                      {(["none", "small", "large", "full"] as const).map(
                        (radius) => (
                          <button
                            key={radius}
                            onClick={() => updateButton("radius", radius)}
                            className={`flex-1 py-1.5 text-xs font-medium capitalize ${
                              localSettings.button.radius === radius
                                ? "bg-surface-muted text-text"
                                : "bg-surface text-text-muted hover:bg-surface-muted"
                            } ${radius !== "full" ? "border-r border-border" : ""}`}
                          >
                            {radius === "none"
                              ? "None"
                              : radius === "small"
                                ? "Small"
                                : radius === "large"
                                  ? "Large"
                                  : "Full"}
                          </button>
                        ),
                      )}
                    </div>
                  </div>

                  {/* Width */}
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-text">
                      Width
                    </label>
                    <div className="flex rounded-md border border-border overflow-hidden">
                      {(["auto", "full"] as const).map((width) => (
                        <button
                          key={width}
                          onClick={() => updateButton("width", width)}
                          className={`flex-1 py-1.5 text-xs font-medium capitalize ${
                            localSettings.button.width === width
                              ? "bg-surface-muted text-text"
                              : "bg-surface text-text-muted hover:bg-surface-muted"
                          } ${width !== "full" ? "border-r border-border" : ""}`}
                        >
                          {width}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-surface border-t border-border shrink-0">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
