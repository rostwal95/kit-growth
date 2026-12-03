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
  Link as LinkIcon,
  Zap,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  useId,
} from "react";
import {
  defaultIncentiveSettings,
  type IncentiveSettings,
} from "@/lib/draftStore";
import { getStoredUserEmail, getStoredUserName } from "@/lib/api";
import { sanitizeIncentiveEmailHtml } from "@/lib/incentiveEmailHtml";
import { publicLink } from "@/lib/publicContentUrls";

const FOOTER = "<p>It's good to have you!</p>";
const FORMAT_GROUPS = [
  [
    { label: "Bold", command: "bold", Icon: Bold },
    { label: "Italic", command: "italic", Icon: Italic },
    { label: "Underline", command: "underline", Icon: Underline },
    { label: "Strikethrough", command: "strikethrough", Icon: Strikethrough },
  ],
  [
    { label: "Align left", command: "justifyLeft", Icon: AlignLeft },
    { label: "Align center", command: "justifyCenter", Icon: AlignCenter },
    { label: "Align right", command: "justifyRight", Icon: AlignRight },
    { label: "Justify", command: "justifyFull", Icon: AlignJustify },
  ],
];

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
  const fieldId = useId();
  const editorBody = typeof settings.body === "string" ? settings.body : "";
  const setEditor = useCallback(
    (node: HTMLDivElement | null) => {
      editorRef.current = node;
      if (node) {
        const body = editorBody.endsWith(FOOTER)
          ? editorBody.slice(0, -FOOTER.length)
          : editorBody;
        node.innerHTML = sanitizeIncentiveEmailHtml(body);
      }
    },
    [editorBody],
  );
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
    const body = editorRef.current
      ? `${sanitizeIncentiveEmailHtml(editorRef.current.innerHTML)}${FOOTER}`
      : sanitizeIncentiveEmailHtml(editorBody);
    onSettingsChange({
      ...localSettings,
      body,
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
      <DialogContent className="flex h-[85dvh] w-[calc(100%-2rem)] max-w-6xl flex-col gap-0 overflow-hidden bg-surface-muted p-0 motion-reduce:animate-none sm:max-w-6xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-surface border-b border-border shrink-0">
          <DialogTitle className="text-lg font-semibold text-text">
            Incentive email
          </DialogTitle>
          <DialogDescription className="sr-only">
            Customize the confirmation email for this capture.
          </DialogDescription>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
          {/* Main Content - Editor */}
          <div className="min-w-0 flex-1 p-4 sm:p-8 md:overflow-y-auto">
            <div className="max-w-3xl mx-auto space-y-6">
              {/* Subject Line */}
              <div className="space-y-2">
                <label
                  htmlFor={`${fieldId}-subject`}
                  className="text-xs font-bold text-text-muted uppercase tracking-wider"
                >
                  Subject line
                </label>
                <input
                  id={`${fieldId}-subject`}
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
                  {FORMAT_GROUPS.map((group) => (
                    <div
                      key={group[0].command}
                      className="flex items-center border-r border-border pr-2 mr-2 gap-1"
                    >
                      {group.map(({ label, command, Icon }) => (
                        <button
                          key={command}
                          type="button"
                          aria-label={label}
                          className="p-1.5 text-text-muted hover:bg-surface-muted rounded"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            editorRef.current?.focus();
                            document.execCommand(command);
                          }}
                        >
                          <Icon className="w-4 h-4" />
                        </button>
                      ))}
                    </div>
                  ))}
                  <button
                    type="button"
                    aria-label="Insert link"
                    className="p-1.5 text-text-muted hover:bg-surface-muted rounded"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      const url = publicLink(window.prompt("Enter a link URL"));
                      if (url) {
                        editorRef.current?.focus();
                        document.execCommand("createLink", false, url);
                      }
                    }}
                  >
                    <LinkIcon className="w-4 h-4" />
                  </button>
                </div>

                {/* Editor Body */}
                <div className="flex-1 p-4 font-sans leading-relaxed text-text sm:p-8">
                  <div
                    ref={setEditor}
                    className="outline-none focus:ring-2 focus:ring-brand/20 rounded p-1 -m-1"
                    contentEditable
                    role="textbox"
                    aria-label="Email body"
                    aria-multiline="true"
                    onPaste={(event) => {
                      event.preventDefault();
                      const html = event.clipboardData.getData("text/html");
                      if (html) {
                        document.execCommand(
                          "insertHTML",
                          false,
                          sanitizeIncentiveEmailHtml(html),
                        );
                      } else {
                        document.execCommand(
                          "insertText",
                          false,
                          event.clipboardData.getData("text/plain"),
                        );
                      }
                    }}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => event.preventDefault()}
                  />

                  <div className="my-6">
                    <span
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
                      className="inline-block text-center font-medium"
                    >
                      {localSettings.button.text}
                    </span>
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
          <div className="flex w-full shrink-0 flex-col border-t border-border bg-surface md:w-80 md:overflow-y-auto md:border-t-0 md:border-l">
            <div className="p-6 space-y-8">
              {/* From Address */}
              <div className="space-y-2">
                <label
                  htmlFor={`${fieldId}-from`}
                  className="text-xs font-bold text-text-muted uppercase tracking-wider"
                >
                  From address
                </label>
                <select
                  id={`${fieldId}-from`}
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
                    <label
                      htmlFor={`${fieldId}-button-url`}
                      className="text-xs font-medium text-text"
                    >
                      URL
                    </label>
                    <div className="relative">
                      <input
                        id={`${fieldId}-button-url`}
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
                      <label
                        htmlFor={`${fieldId}-background-color`}
                        className="text-xs font-medium text-text"
                      >
                        Background color
                      </label>
                      <div className="flex items-center gap-2 border border-border rounded-md p-1">
                        <input
                          id={`${fieldId}-background-color`}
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
                      <label
                        htmlFor={`${fieldId}-text-color`}
                        className="text-xs font-medium text-text"
                      >
                        Text color
                      </label>
                      <div className="flex items-center gap-2 border border-border rounded-md p-1">
                        <input
                          id={`${fieldId}-text-color`}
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
