"use client";

import { useState, useEffect, useMemo, use } from "react";
import type { Editor } from "@tiptap/react";
import { ArrowLeft, Eye, Loader2, Save } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import SubjectLineInput from "@/components/editor/email/SubjectLineInput";
import EmailEditor from "@/components/editor/email/EmailEditor";
import EditorSidebar from "@/components/editor/email/EditorSidebar";
import EmailFormattingToolbar from "@/components/editor/email/EmailFormattingToolbar";
import type { Broadcast } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { FONT_FAMILIES } from "@/lib/fonts";

type BroadcastEditorPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default function BroadcastEditorPage({
  params,
}: BroadcastEditorPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const repository = useMemo(() => createBrowserAppServices().broadcasts, []);
  const [broadcast, setBroadcast] = useState<Broadcast | null>(null);
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState<Record<string, unknown> | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [canvasBackground, setCanvasBackground] = useState("#ffffff");
  const [fontFamily, setFontFamily] = useState(FONT_FAMILIES.inter);
  const [fontSize, setFontSize] = useState(16);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const handleInsertImage = () => {
    if (!editor) {
      return;
    }
    const url = window.prompt("Paste an image URL");
    if (!url) {
      return;
    }
    editor.chain().focus().setImage({ src: url }).run();
  };

  useEffect(() => {
    const fetchBroadcast = async () => {
      try {
        const data = await repository.get(id);
        setBroadcast(data);
        setSubject(data.subject);
        setContent(data.document);
      } catch {
        setBroadcast(null);
      } finally {
        setIsLoading(false);
      }
    };

    void fetchBroadcast();
  }, [id, repository]);

  const handleSave = async () => {
    if (!broadcast) return false;
    setIsSaving(true);
    try {
      await repository.update(broadcast.id, {
        subject,
        document: content ?? undefined,
      });
      toast.success("Draft saved");
      return true;
    } catch {
      toast.error("Failed to save draft");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleNext = async () => {
    if (!broadcast) return;
    const saved = await handleSave();
    if (saved) {
      router.push(`/send/broadcasts/${broadcast.id}/publish`);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!broadcast) {
    return <div>Broadcast not found</div>;
  }

  return (
    <div className="flex h-screen flex-col bg-bg">
      {/* Top Bar */}
      <div className="flex h-14 items-center justify-between border-b border-border bg-surface px-4">
        <div className="flex items-center gap-4">
          <Link
            href="/send/broadcasts"
            className="text-text-muted hover:text-text"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-text-muted">Broadcasts</span>
            <span className="text-text-muted">/</span>
            <span className="font-medium text-text">{broadcast.name}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSave}
            disabled={isSaving}
          >
            <Save className="mr-2 h-4 w-4" />
            {isSaving ? "Saving..." : "Save"}
          </Button>
          <Button variant="outline" size="sm">
            <Eye className="mr-2 h-4 w-4" />
            Preview
          </Button>
          <Button size="sm" onClick={handleNext} disabled={isSaving}>
            Next
            <ArrowLeft className="ml-2 h-4 w-4 rotate-180" />
          </Button>
        </div>
      </div>

      {/* Main Editor Area */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex flex-1 flex-col">
          <SubjectLineInput value={subject} onChange={setSubject} />
          <div className="flex-1 overflow-hidden bg-surface-muted/30 p-8">
            <div
              className="mx-auto flex h-full max-w-3xl flex-col overflow-hidden rounded-xl border border-border shadow-sm"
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
  );
}
