import type { BlockContent, FormField } from "@/lib/draftStore";

export const DEFAULT_FORM_FIELDS: FormField[] = [
  {
    id: "first_name",
    label: "First name",
    type: "first_name",
    required: false,
    placeholder: "Jane",
  },
  {
    id: "email",
    label: "Email address",
    type: "email",
    required: true,
    placeholder: "jane@example.com",
  },
];

const EMAIL_FIELD = DEFAULT_FORM_FIELDS.find((field) => field.type === "email")!;

export const resolveFormFields = (form?: BlockContent["form"]): FormField[] => {
  const fields = form?.fields && form.fields.length > 0 ? form.fields : DEFAULT_FORM_FIELDS;
  const hasEmail = fields.some((field) => field.type === "email");
  if (hasEmail) {
    return fields;
  }
  return [...fields, { ...EMAIL_FIELD }];
};

export const createFieldId = (prefix: string) => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
};

export const normalizeCustomFieldKey = (label: string) =>
  label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

export type FormSubmissionPayload = {
  email: string;
  first_name?: string;
  last_name?: string;
  custom_fields?: Record<string, string>;
  tag_ids?: string[];
};

export const buildSubmissionPayload = (
  fields: FormField[],
  values: Record<string, string | string[]>,
): FormSubmissionPayload => {
  let email = "";
  let firstName: string | undefined;
  let lastName: string | undefined;
  const customFields: Record<string, string> = {};
  const tagIds = new Set<string>();

  fields.forEach((field) => {
    const value = values[field.id];
    if (field.type === "email") {
      email = typeof value === "string" ? value : "";
    } else if (field.type === "first_name") {
      firstName = typeof value === "string" ? value : firstName;
    } else if (field.type === "last_name") {
      lastName = typeof value === "string" ? value : lastName;
    } else if (field.type === "custom") {
      if (field.key && typeof value === "string" && value.trim()) {
        customFields[field.key] = value.trim();
      }
    } else if (field.type === "tags") {
      if (typeof value === "string" && value) {
        tagIds.add(value);
      } else if (Array.isArray(value)) {
        value.forEach((tagId) => {
          if (tagId) {
            tagIds.add(tagId);
          }
        });
      }
    }
  });

  return {
    email: email.trim(),
    first_name: firstName?.trim() || undefined,
    last_name: lastName?.trim() || undefined,
    custom_fields: Object.keys(customFields).length ? customFields : undefined,
    tag_ids: tagIds.size ? Array.from(tagIds) : undefined,
  };
};
