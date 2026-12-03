"use client";

import { useEffect } from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Image from "@tiptap/extension-image";
import { cn } from "@/lib/utils";

type EmailEditorProps = {
  content?: Record<string, unknown> | null;
  onChange?: (content: Record<string, unknown>) => void;
  onReady?: (editor: Editor) => void;
  backgroundColor?: string;
  fontFamily?: string;
  fontSize?: number;
  contentClassName?: string;
};

export default function EmailEditor({
  content,
  onChange,
  onReady,
  backgroundColor,
  fontFamily,
  fontSize,
  contentClassName,
}: EmailEditorProps) {
  const EnhancedImage = Image.extend({
    addAttributes() {
      return {
        ...this.parent?.(),
        style: {
          default: null,
          parseHTML: (element) => element.getAttribute("style"),
          renderHTML: (attributes) => ({ style: attributes.style }),
        },
      };
    },
  });

  const contentStyle = fontSize ? `font-size: ${fontSize}px;` : undefined;
  const editorClassName = cn(
    "email-editor prose prose-sm sm:prose lg:prose-lg mx-auto focus:outline-none min-h-[500px] p-8 font-inherit",
    contentClassName,
  );

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      EnhancedImage.configure({
        HTMLAttributes: {
          class: "rounded-xl border border-border shadow-sm max-w-full",
        },
      }),
      Placeholder.configure({
        placeholder: "Start writing your email...",
      }),
    ],
    content: content || "",
    editorProps: {
      attributes: {
        class: editorClassName,
        style: contentStyle ?? "",
        "aria-label": "Email body",
        "aria-multiline": "true",
      },
    },
    onUpdate: ({ editor }) => {
      onChange?.(editor.getJSON());
    },
  });

  useEffect(() => {
    if (!editor) {
      return;
    }
    editor.setOptions({
      editorProps: {
        ...editor.options.editorProps,
        attributes: {
          ...editor.options.editorProps?.attributes,
          class: editorClassName,
          style: contentStyle ?? "",
        },
      },
    });
  }, [editor, contentStyle, editorClassName]);

  useEffect(() => {
    if (!editor || !content) {
      return;
    }
    if (editor.isEmpty) {
      editor.commands.setContent(content);
    }
  }, [editor, content]);

  useEffect(() => {
    if (editor && onReady) {
      onReady(editor);
    }
  }, [editor, onReady]);

  return (
    <div
      className="flex-1 overflow-y-auto"
      style={{
        backgroundColor: backgroundColor || "#ffffff",
        fontFamily: fontFamily || undefined,
      }}
    >
      <EditorContent editor={editor} />
    </div>
  );
}
