import DOMPurify from "dompurify";

const allowedTags = [
  "a",
  "b",
  "blockquote",
  "br",
  "div",
  "em",
  "i",
  "li",
  "ol",
  "p",
  "s",
  "span",
  "strike",
  "strong",
  "u",
  "ul",
];
const textAlignment = /^\s*text-align:\s*(left|center|right|justify)\s*;?\s*$/i;
let sanitizer: typeof DOMPurify | undefined;

export function sanitizeIncentiveEmailHtml(html: string) {
  if (typeof window === "undefined" || !DOMPurify.isSupported) return "";

  if (!sanitizer) {
    sanitizer = DOMPurify(window);
    sanitizer.addHook("uponSanitizeAttribute", (node, attribute) => {
      if (attribute.attrName !== "style") return;
      const alignment = attribute.attrValue.match(textAlignment)?.[1];
      if (alignment) node.setAttribute("align", alignment.toLowerCase());
    });
  }

  return sanitizer.sanitize(html, {
    ALLOWED_TAGS: allowedTags,
    ALLOWED_ATTR: ["align", "href"],
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
  });
}
