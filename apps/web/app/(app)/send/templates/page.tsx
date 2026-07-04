"use client";

import { useEffect, useMemo, useState } from "react";
import type { Editor } from "@tiptap/react";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import PageHeader from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import EmailEditor from "@/components/editor/email/EmailEditor";
import EditorSidebar from "@/components/editor/email/EditorSidebar";
import EmailFormattingToolbar from "@/components/editor/email/EmailFormattingToolbar";
import SubjectLineInput from "@/components/editor/email/SubjectLineInput";
import type { Template as ApiTemplate } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { cn } from "@/lib/utils";
import { FONT_FAMILIES } from "@/lib/fonts";

type EmailTemplate = {
  id: string;
  name: string;
  category: string;
  description: string;
  tags: string[];
  accent: string;
  subject: string;
  document: Record<string, unknown>;
};

const EMAIL_TEMPLATE_TYPE = "email";

const normalizeDocument = (document: unknown) => {
  if (!document || typeof document !== "object") {
    return { subject: "", body: { type: "doc", content: [] } };
  }
  const candidate = document as Record<string, unknown>;
  if ("body" in document) {
    return {
      subject: typeof candidate.subject === "string" ? candidate.subject : "",
      body:
        candidate.body && typeof candidate.body === "object"
          ? (candidate.body as Record<string, unknown>)
          : { type: "doc", content: [] },
    };
  }
  return { subject: "", body: candidate };
};

const mapApiTemplate = (template: ApiTemplate): EmailTemplate => {
  const normalized = normalizeDocument(template.document);
  return {
    id: template.id,
    name: template.name,
    category: template.category || "Saved",
    description: template.category
      ? `${template.category} template`
      : "Saved template",
    tags: ["Saved"],
    accent: "from-slate-100 via-white to-white",
    subject: normalized.subject || template.name,
    document: normalized.body,
  };
};

export default function TemplatesPage() {
  const router = useRouter();
  const services = useMemo(() => createBrowserAppServices(), []);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState<Record<string, unknown>>({
    type: "doc",
    content: [],
  });
  const [editor, setEditor] = useState<Editor | null>(null);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  const [isCreatingDraft, setIsCreatingDraft] = useState(false);
  const [canvasBackground, setCanvasBackground] = useState("#ffffff");
  const [fontFamily, setFontFamily] = useState(FONT_FAMILIES.inter);
  const [fontSize, setFontSize] = useState(16);

  const categories = useMemo(() => {
    const unique = new Set(templates.map((template) => template.category));
    return ["All", ...Array.from(unique)];
  }, [templates]);

  const activeTemplate = useMemo(
    () =>
      templates.find((template) => template.id === activeTemplateId) ??
      templates[0] ??
      null,
    [activeTemplateId, templates],
  );

  const filteredTemplates = useMemo(() => {
    const search = query.trim().toLowerCase();
    return templates.filter((template) => {
      const matchesQuery =
        !search ||
        template.name.toLowerCase().includes(search) ||
        template.description.toLowerCase().includes(search);
      const matchesCategory =
        activeCategory === "All" || template.category === activeCategory;
      return matchesQuery && matchesCategory;
    });
  }, [query, activeCategory, templates]);

  useEffect(() => {
    let isMounted = true;
    const loadTemplates = async () => {
      try {
        const remoteTemplates = await services.templates.list({
          type: EMAIL_TEMPLATE_TYPE,
        });
        if (!isMounted) {
          return;
        }
        const mapped = remoteTemplates.map(mapApiTemplate);
        setTemplates(mapped);
        if (mapped.length) {
          setActiveTemplateId(mapped[0].id);
          setSubject(mapped[0].subject);
          setContent(mapped[0].document);
        }
      } catch {
        if (!isMounted) {
          return;
        }
        setTemplates([]);
        toast.error("Email templates are unavailable right now");
      }
    };
    loadTemplates();
    return () => {
      isMounted = false;
    };
  }, [services]);

  const activateTemplate = (template: EmailTemplate) => {
    setActiveTemplateId(template.id);
    setSubject(template.subject);
    setContent(template.document);
    editor?.commands.setContent(template.document);
  };

  const handleInsertImage = () => {
    if (!editor) {
      return;
    }
    const url = window.prompt("Image URL");
    if (!url) {
      return;
    }
    const alt = window.prompt("Alt text") || "";
    editor.chain().focus().setImage({ src: url, alt }).run();
  };

  const handleSaveTemplate = async () => {
    if (isSavingTemplate || !activeTemplate) {
      return;
    }
    const name = window.prompt("Template name", `${activeTemplate.name} copy`);
    if (!name) {
      return;
    }
    setIsSavingTemplate(true);
    const payloadDocument = {
      subject,
      body: content || activeTemplate.document,
    };
    try {
      const created = await services.templates.create({
        type: EMAIL_TEMPLATE_TYPE,
        category: "Saved",
        name,
        document: payloadDocument,
      });
      const mapped = mapApiTemplate(created);
      setTemplates((prev) => [...prev, mapped]);
      activateTemplate(mapped);
      toast.success("Template saved");
    } catch {
      toast.error("Failed to save template");
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const handleUseTemplate = async () => {
    if (isCreatingDraft || !activeTemplate) {
      return;
    }
    setIsCreatingDraft(true);
    try {
      const broadcast = await services.broadcasts.create({
        name: activeTemplate.name,
        subject,
        status: "draft",
        document: content || activeTemplate.document,
      });
      toast.success("Draft created");
      router.push(`/send/broadcasts/${broadcast.id}/edit`);
    } catch {
      toast.error("Failed to create draft");
    } finally {
      setIsCreatingDraft(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Templates"
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSaveTemplate}
              disabled={isSavingTemplate || !activeTemplate}
            >
              Save as template
            </Button>
            <Button
              size="sm"
              onClick={handleUseTemplate}
              disabled={isCreatingDraft || !activeTemplate}
            >
              {isCreatingDraft ? "Creating..." : "Use template"}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[280px_1fr]">
        <div className="space-y-5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <Input
              aria-label="Search templates"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search templates"
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <Button
                key={category}
                variant={activeCategory === category ? "secondary" : "outline"}
                size="sm"
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </Button>
            ))}
          </div>

          <div className="space-y-3 max-h-[calc(100vh-320px)] overflow-y-auto pr-1">
            {filteredTemplates.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-surface-muted p-4 text-sm text-text-muted">
                No templates available yet.
              </div>
            ) : (
              filteredTemplates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => activateTemplate(template)}
                  className="w-full text-left"
                >
                  <div
                    className={cn(
                      "rounded-xl border p-4 transition hover:border-brand/40",
                      template.id === activeTemplateId
                        ? "border-brand bg-brand-soft"
                        : "border-border bg-surface",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold">
                          {template.name}
                        </h3>
                        <p className="mt-1 text-xs text-text-muted">
                          {template.description}
                        </p>
                      </div>
                      <Badge variant="secondary">{template.category}</Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {template.tags.slice(0, 1).map((tag) => (
                        <Badge key={`${template.id}-${tag}`} variant="outline">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface shadow-card overflow-hidden">
          <div className="flex min-h-[820px] h-[calc(100vh-180px)] lg:h-[calc(100vh-160px)] overflow-hidden">
            <div className="flex flex-1 flex-col">
              <SubjectLineInput value={subject} onChange={setSubject} />
              <div className="flex-1 overflow-hidden bg-surface-muted/40 p-6 lg:p-8">
                <div
                  className="mx-auto flex h-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border shadow-sm"
                  style={{ backgroundColor: canvasBackground }}
                >
                  <EmailFormattingToolbar
                    editor={editor}
                    onInsertImage={handleInsertImage}
                  />
                  <EmailEditor
                    content={content}
                    onChange={setContent}
                    onReady={setEditor}
                    backgroundColor={canvasBackground}
                    fontFamily={fontFamily}
                    fontSize={fontSize}
                    contentClassName="min-h-[660px] md:min-h-[740px]"
                  />
                </div>
              </div>
            </div>
            <EditorSidebar
              editor={editor}
              backgroundColor={canvasBackground}
              onBackgroundColorChange={setCanvasBackground}
              fontFamily={fontFamily}
              onFontFamilyChange={setFontFamily}
              fontSize={fontSize}
              onFontSizeChange={setFontSize}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
