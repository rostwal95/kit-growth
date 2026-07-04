"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Form } from "@/lib/api";
import { mergePageSettings, type PageSettings } from "@/lib/draftStore";
import { buildSubmissionPayload, resolveFormFields } from "@/lib/formFields";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

type PublicFormProps = {
  form: Form;
  settings?: PageSettings;
};

export default function PublicForm({ form, settings }: PublicFormProps) {
  const services = useMemo(() => createBrowserAppServices(), []);
  const resolvedSettings =
    settings ?? mergePageSettings(form.settings as Partial<PageSettings>);
  const [fieldValues, setFieldValues] = useState<
    Record<string, string | string[]>
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const formFields = useMemo(
    () => resolveFormFields(resolvedSettings.editor?.content?.form),
    [resolvedSettings.editor?.content?.form],
  );
  const successAction = resolvedSettings.general?.successAction || "message";
  const successMessage =
    resolvedSettings.general?.successMessage || "Thanks for subscribing!";
  const sendSubscriberData = Boolean(
    resolvedSettings.advanced?.sendSubscriberDataToThankYou,
  );

  const updateFieldValue = (fieldId: string, value: string | string[]) => {
    setFieldValues((prev) => ({ ...prev, [fieldId]: value }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload = buildSubmissionPayload(formFields, fieldValues);
    if (!payload.email) {
      toast.error("Email is required");
      return;
    }
    setIsSubmitting(true);
    try {
      const utmParams: Record<string, string> = {};
      const searchParams = new URLSearchParams(window.location.search);
      ["source", "medium", "campaign", "term", "content"].forEach((key) => {
        const value = searchParams.get(`utm_${key}`);
        if (value) {
          utmParams[key] = value;
        }
      });

      const response = await services.growthContent.submitForm(form.id, {
        email: payload.email,
        first_name: payload.first_name,
        last_name: payload.last_name,
        custom_fields: payload.custom_fields,
        tag_ids: payload.tag_ids,
        referrer: document.referrer || undefined,
        utm: Object.keys(utmParams).length ? utmParams : undefined,
      });
      if (
        successAction === "redirect_external" &&
        resolvedSettings.general.redirectUrl
      ) {
        const url = new URL(
          resolvedSettings.general.redirectUrl,
          window.location.origin,
        );
        if (sendSubscriberData) {
          if (response.subscriber_id) {
            url.searchParams.set("subscriber_id", response.subscriber_id);
          }
          url.searchParams.set("email", payload.email);
          if (payload.first_name) {
            url.searchParams.set("first_name", payload.first_name);
          }
          if (payload.last_name) {
            url.searchParams.set("last_name", payload.last_name);
          }
        }
        window.location.assign(url.toString());
        return;
      }
      setSubmitted(true);
    } catch (error) {
      console.error("Failed to submit form", error);
      toast.error("Submission failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const ctaLabel = resolvedSettings.incentive.button.text || "Subscribe";

  return (
    <div className="rounded-2xl border border-border bg-surface p-8 shadow-sm">
      {submitted ? (
        <div className="text-center text-sm text-text-muted">
          {successMessage}
        </div>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit}>
          {formFields.map((field) => {
            const fieldControlId = `kit-form-${form.id}-${field.id}`.replace(
              /[^a-zA-Z0-9_-]/g,
              "-",
            );
            if (field.type === "tags") {
              const options =
                field.tagOptions ??
                (field.tagIds ?? []).map((id) => ({ id, name: id }));
              const selection = field.selection || "multi";
              const selected = fieldValues[field.id];
              return (
                <div key={field.id} className="space-y-2">
                  <label
                    htmlFor={
                      selection === "single" ? fieldControlId : undefined
                    }
                    className="text-sm font-medium text-text"
                  >
                    {field.label}
                  </label>
                  {options.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border bg-surface-muted px-3 py-2 text-xs text-text-muted">
                      Tag options are not configured yet.
                    </div>
                  ) : selection === "single" ? (
                    <select
                      id={fieldControlId}
                      className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none"
                      value={typeof selected === "string" ? selected : ""}
                      onChange={(event) =>
                        updateFieldValue(field.id, event.target.value)
                      }
                    >
                      <option value="">Select a tag</option>
                      {options.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="space-y-2">
                      {options.map((option) => {
                        const selectedValues = Array.isArray(selected)
                          ? selected
                          : [];
                        const isChecked = selectedValues.includes(option.id);
                        return (
                          <label
                            key={option.id}
                            className="flex items-center gap-2 text-sm text-text"
                          >
                            <input
                              aria-label={`${field.label}: ${option.name}`}
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                const next = isChecked
                                  ? selectedValues.filter(
                                      (value) => value !== option.id,
                                    )
                                  : [...selectedValues, option.id];
                                updateFieldValue(field.id, next);
                              }}
                            />
                            {option.name}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            const value =
              typeof fieldValues[field.id] === "string"
                ? (fieldValues[field.id] as string)
                : "";
            return (
              <div key={field.id} className="space-y-2">
                <label
                  htmlFor={fieldControlId}
                  className="text-sm font-medium text-text"
                >
                  {field.label}
                </label>
                <Input
                  id={fieldControlId}
                  type={field.type === "email" ? "email" : "text"}
                  required={field.required}
                  value={value}
                  onChange={(event) =>
                    updateFieldValue(field.id, event.target.value)
                  }
                  placeholder={field.placeholder || ""}
                />
              </div>
            );
          })}
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Submitting..." : ctaLabel}
          </Button>
          <p className="text-center text-xs text-text-muted">
            We respect your privacy. Unsubscribe at any time.
          </p>
        </form>
      )}
    </div>
  );
}
