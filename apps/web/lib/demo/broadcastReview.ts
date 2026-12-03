import type { BroadcastAudience, BroadcastReview } from "@/lib/api";
import { resolveDemoBroadcastAudience } from "@/lib/demo/broadcastAudience";
import type { DemoState } from "@/lib/demo/seed";

const escapes: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const escape = (value: unknown) =>
  (typeof value === "string" ? value : "").replace(
    /[&<>"']/g,
    (character) => escapes[character]!,
  );

const blocks: Record<string, string> = {
  paragraph: "p",
  blockquote: "blockquote",
  bulletList: "ul",
  listItem: "li",
};
const marks: Record<string, string> = {
  bold: "strong",
  italic: "em",
  strike: "s",
  underline: "u",
  code: "code",
};

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
const wrap = (tag: string, inner: string) => `<${tag}>${inner}</${tag}>`;

function safeUrl(value: unknown, image: boolean) {
  if (typeof value !== "string" || /\s|\\|[\u0000-\u001f\u007f]/.test(value))
    return null;
  if (/^https?:\/\/[^/]/i.test(value)) return value;
  if (
    image &&
    /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/]+={0,2}$/i.test(value)
  )
    return value;
  if (!image && /^mailto:[^?@]+@[^?@]+$/i.test(value)) return value;
  return null;
}

function renderText(value: Record<string, unknown>) {
  const text = escape(value.text);
  if (!text || !Array.isArray(value.marks)) return text;

  return value.marks.reduce<string>((formatted, input: unknown) => {
    const mark = record(input);
    const type = mark.type;
    if (typeof type === "string" && Object.hasOwn(marks, type))
      return wrap(marks[type]!, formatted);
    const href = type === "link" && safeUrl(record(mark.attrs).href, false);
    return href ? `<a href="${escape(href)}">${formatted}</a>` : formatted;
  }, text);
}

function renderNode(input: unknown, depth = 0): string {
  if (depth >= 32) return "";
  const value = record(input);
  const attrs = record(value.attrs);
  const children = Array.isArray(value.content)
    ? value.content.map((child) => renderNode(child, depth + 1)).join("")
    : "";
  if (typeof value.type === "string" && Object.hasOwn(blocks, value.type)) {
    return wrap(blocks[value.type]!, children);
  }
  switch (value.type) {
    case "text":
      return renderText(value);
    case "heading": {
      const level =
        typeof attrs.level === "number" && attrs.level >= 1 && attrs.level <= 6
          ? Math.trunc(attrs.level)
          : 2;
      return wrap(`h${level}`, children);
    }
    case "image": {
      const src = safeUrl(attrs.src, true);
      return src
        ? `<img src="${escape(src)}" alt="${escape(attrs.alt)}" style="max-width:100%;height:auto">`
        : "";
    }
    case "orderedList": {
      const start =
        typeof attrs.start === "number" &&
        Number.isSafeInteger(attrs.start) &&
        attrs.start > 0
          ? ` start="${attrs.start}"`
          : "";
      return `<ol${start}>${children}</ol>`;
    }
    case "codeBlock":
      return wrap("pre", wrap("code", children));
    case "hardBreak":
      return "<br>";
    case "horizontalRule":
      return "<hr>";
    default:
      return children;
  }
}

export function demoBroadcastReview(
  state: DemoState,
  id: string,
  audience: BroadcastAudience,
) {
  const broadcast = state.broadcasts.find((item) => item.id === id);
  if (!broadcast) throw new Error("Broadcast not found.");
  const legacySchedule =
    broadcast.status === "scheduled" && !state.broadcastSchedules?.[id];
  if (broadcast.status !== "draft" && !legacySchedule) {
    throw new Error("Broadcast is already sending or has finished.");
  }
  if (!broadcast.subject?.trim())
    throw new Error("Broadcast subject is required.");
  if (!broadcast.document || !Object.keys(broadcast.document).length) {
    throw new Error("Broadcast content is required.");
  }

  const selected = resolveDemoBroadcastAudience(state, audience);
  const { document } = broadcast;
  const subject = broadcast.subject.replace(/[\r\n]+/g, " ").trim();
  const from_name = broadcast.from_name?.replace(/[\r\n]+/g, " ").trim();
  const from_email = broadcast.from_email?.trim() || "no-reply@kit.local";
  const preview_text = broadcast.preview_text;
  const preheader = preview_text
    ? `<span style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escape(preview_text)}</span>`
    : "";
  const footer =
    '<footer style="margin-top:32px;font-size:14px"><p>The Sunday Dispatch (sample)<br>100 Sample Lane<br>Demo City, NY 00000</p><p>Unsubscribe</p></footer>';
  const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>${escape(subject)}</title></head>
  <body style="font-family:Arial,sans-serif;line-height:1.5">
    ${preheader}${renderNode(document)}${footer}
  </body>
</html>
`;
  const review: Omit<BroadcastReview, "revision"> = {
    html,
    subject,
    from_name,
    from_email,
    preview_text,
    recipient_count: selected.recipients.length,
    audience_label: selected.audience.label,
  };
  const recipients = selected.recipients
    .map(({ id: recipientId, email, updated_at }) => [
      recipientId,
      email,
      updated_at,
    ])
    .sort(([left], [right]) => String(left).localeCompare(String(right)));
  const fingerprint = JSON.stringify([
    id,
    broadcast.workspace_id,
    broadcast.updated_at,
    document,
    review,
    selected.audience,
    recipients,
  ]);

  return { broadcast, selected, review, fingerprint };
}

export class BroadcastReviewChangedError extends Error {
  constructor() {
    super("The broadcast or audience changed. Review again before sending.");
  }
}
