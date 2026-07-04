"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { getStoredUserEmail, getStoredUserName } from "@/lib/api";

type FormState = {
  subject: string;
  body: string;
  fromAddress: string;
  buttonText: string;
  buttonUrl: string;
  buttonColor: string;
  textColor: string;
  buttonSize: "Small" | "Medium" | "Large";
  buttonRadius: number;
};

const buildInitialState = (name: string | null, email: string | null): FormState => {
  const fromAddress = email
    ? name && name.trim()
      ? `${name.trim()} <${email.trim()}>`
      : email.trim()
    : "hello@kit.com";
  return {
    subject: "Here is your free mini-course",
    body: "Hi there — thanks for signing up. Your first lesson is inside.",
    fromAddress,
    buttonText: "Download the guide",
    buttonUrl: "https://example.com/download",
    buttonColor: "#111111",
    textColor: "#ffffff",
    buttonSize: "Medium",
    buttonRadius: 24,
  };
};

const sizeClassMap: Record<FormState["buttonSize"], string> = {
  Small: "px-4 py-2 text-xs",
  Medium: "px-5 py-2.5 text-sm",
  Large: "px-6 py-3 text-sm",
};

const isValidEmail = (value: string) => /\S+@\S+\.\S+/.test(value);
const isValidUrl = (value: string) => /^https?:\/\//i.test(value);

export default function IncentiveEmailDialog() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(() =>
    buildInitialState(getStoredUserName(), getStoredUserEmail()),
  );
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);

  const errors = useMemo(() => {
    const nextErrors: Record<string, string> = {};
    if (!form.subject.trim()) {
      nextErrors.subject = "Subject is required.";
    }
    if (!form.body.trim()) {
      nextErrors.body = "Email content is required.";
    }
    if (!form.fromAddress.trim()) {
      nextErrors.fromAddress = "From address is required.";
    } else if (!isValidEmail(form.fromAddress)) {
      nextErrors.fromAddress = "Enter a valid email address.";
    }
    if (!form.buttonText.trim()) {
      nextErrors.buttonText = "Button text is required.";
    }
    if (!form.buttonUrl.trim()) {
      nextErrors.buttonUrl = "Button URL is required.";
    } else if (!isValidUrl(form.buttonUrl)) {
      nextErrors.buttonUrl = "URL must start with http:// or https://.";
    }
    return nextErrors;
  }, [form]);

  const showError = (field: keyof FormState) => submitted || touched[field];
  const handleBlur = (field: keyof FormState) =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  const handleSave = () => {
    setSubmitted(true);
    if (Object.keys(errors).length > 0) {
      return;
    }
    setOpen(false);
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Edit incentive email
      </Button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-5xl rounded-2xl border border-border bg-surface p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-text-muted">Incentive email</div>
                <div className="mt-1 text-lg font-semibold">Edit email content</div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full border border-border px-3 py-1 text-xs text-text-muted hover:text-text"
              >
                Close
              </button>
            </div>
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-border bg-surface-muted p-4">
                <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
                  Editor
                </div>
                <div className="mt-4 flex items-center gap-2 text-xs text-text-muted">
                  <button type="button" className="rounded-full border border-border px-3 py-1">
                    Bold
                  </button>
                  <button type="button" className="rounded-full border border-border px-3 py-1">
                    Italic
                  </button>
                  <button type="button" className="rounded-full border border-border px-3 py-1">
                    Link
                  </button>
                </div>
                <div className="mt-4 space-y-4">
                  <label className="block text-xs text-text-muted">
                    Subject line
                    <input
                      className="mt-2 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text"
                      value={form.subject}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, subject: event.target.value }))
                      }
                      onBlur={() => handleBlur("subject")}
                    />
                    {showError("subject") && errors.subject ? (
                      <div className="mt-1 text-xs text-danger">{errors.subject}</div>
                    ) : null}
                  </label>
                  <label className="block text-xs text-text-muted">
                    Email content
                    <textarea
                      className="mt-2 h-40 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text"
                      value={form.body}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, body: event.target.value }))
                      }
                      onBlur={() => handleBlur("body")}
                    />
                    {showError("body") && errors.body ? (
                      <div className="mt-1 text-xs text-danger">{errors.body}</div>
                    ) : null}
                  </label>
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-surface-muted p-4 text-sm">
                <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
                  Settings
                </div>
                <div className="mt-4 space-y-4 text-xs text-text-muted">
                  <label className="block">
                    From address
                    <input
                      className="mt-2 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text"
                      value={form.fromAddress}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, fromAddress: event.target.value }))
                      }
                      onBlur={() => handleBlur("fromAddress")}
                    />
                    {showError("fromAddress") && errors.fromAddress ? (
                      <div className="mt-1 text-xs text-danger">{errors.fromAddress}</div>
                    ) : null}
                  </label>
                  <label className="block">
                    Button text
                    <input
                      className="mt-2 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text"
                      value={form.buttonText}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, buttonText: event.target.value }))
                      }
                      onBlur={() => handleBlur("buttonText")}
                    />
                    {showError("buttonText") && errors.buttonText ? (
                      <div className="mt-1 text-xs text-danger">{errors.buttonText}</div>
                    ) : null}
                  </label>
                  <label className="block">
                    Button URL
                    <input
                      className="mt-2 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text"
                      value={form.buttonUrl}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, buttonUrl: event.target.value }))
                      }
                      onBlur={() => handleBlur("buttonUrl")}
                    />
                    {showError("buttonUrl") && errors.buttonUrl ? (
                      <div className="mt-1 text-xs text-danger">{errors.buttonUrl}</div>
                    ) : null}
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      Button color
                      <input
                        type="color"
                        value={form.buttonColor}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, buttonColor: event.target.value }))
                        }
                        className="mt-2 h-10 w-full rounded-xl border border-border bg-surface p-1"
                      />
                    </label>
                    <label className="block">
                      Text color
                      <input
                        type="color"
                        value={form.textColor}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, textColor: event.target.value }))
                        }
                        className="mt-2 h-10 w-full rounded-xl border border-border bg-surface p-1"
                      />
                    </label>
                  </div>
                  <label className="block">
                    Button size
                    <select
                      value={form.buttonSize}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          buttonSize: event.target.value as FormState["buttonSize"],
                        }))
                      }
                      className="mt-2 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text"
                    >
                      <option>Small</option>
                      <option>Medium</option>
                      <option>Large</option>
                    </select>
                  </label>
                  <label className="block">
                    Button radius
                    <input
                      type="range"
                      min={6}
                      max={32}
                      value={form.buttonRadius}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          buttonRadius: Number(event.target.value),
                        }))
                      }
                      className="mt-3 w-full"
                    />
                  </label>
                </div>
                <div className="mt-6 rounded-2xl border border-border bg-surface p-4">
                  <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
                    Preview
                  </div>
                  <div className="mt-4 rounded-2xl border border-border bg-surface-muted p-4 text-sm">
                    <div className="text-xs text-text-muted">Subject</div>
                    <div className="mt-1 font-semibold text-text">{form.subject}</div>
                    <div className="mt-3 text-xs text-text-muted">Message</div>
                    <div className="mt-1 text-sm text-text">{form.body}</div>
                    <div className="mt-4">
                      <button
                        type="button"
                        className={`rounded-full font-medium ${sizeClassMap[form.buttonSize]}`}
                        style={{
                          backgroundColor: form.buttonColor,
                          color: form.textColor,
                          borderRadius: form.buttonRadius,
                        }}
                      >
                        {form.buttonText}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-end gap-3">
              <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleSave}>
                Save changes
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
