"use client";

import type { Editor } from "@tiptap/react";
import {
  Bold,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Quote,
  Strikethrough,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type EditorAction = {
  label: string;
  active: string;
  icon: LucideIcon;
  run: (editor: Editor) => void;
};

const textActions: EditorAction[] = [
  {
    label: "Bold",
    active: "bold",
    icon: Bold,
    run: (editor) => editor.chain().focus().toggleBold().run(),
  },
  {
    label: "Italic",
    active: "italic",
    icon: Italic,
    run: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    label: "Strikethrough",
    active: "strike",
    icon: Strikethrough,
    run: (editor) => editor.chain().focus().toggleStrike().run(),
  },
];

const blockActions: EditorAction[] = [
  {
    label: "Bulleted list",
    active: "bulletList",
    icon: List,
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    label: "Numbered list",
    active: "orderedList",
    icon: ListOrdered,
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    label: "Block quote",
    active: "blockquote",
    icon: Quote,
    run: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
];

type EmailFormattingToolbarProps = {
  editor: Editor | null;
  onInsertImage: () => void;
};

function ToolbarAction({
  action,
  editor,
}: {
  action: EditorAction;
  editor: Editor | null;
}) {
  const active = editor?.isActive(action.active) ?? false;
  const Icon = action.icon;

  return (
    <button
      type="button"
      aria-label={action.label}
      aria-pressed={active}
      disabled={!editor}
      onClick={() => editor && action.run(editor)}
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-md text-text-muted transition hover:bg-surface-muted hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:text-border",
        active && "bg-surface-muted text-text",
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export default function EmailFormattingToolbar({
  editor,
  onInsertImage,
}: EmailFormattingToolbarProps) {
  return (
    <div
      className="flex flex-wrap items-center gap-1 border-b border-border bg-surface px-3 py-2"
      role="toolbar"
      aria-label="Email formatting"
    >
      {textActions.map((action) => (
        <ToolbarAction key={action.label} action={action} editor={editor} />
      ))}
      <div className="mx-2 h-6 w-px bg-border" aria-hidden="true" />
      {blockActions.map((action) => (
        <ToolbarAction key={action.label} action={action} editor={editor} />
      ))}
      <div className="mx-2 h-6 w-px bg-border" aria-hidden="true" />
      <button
        type="button"
        aria-label="Insert image"
        disabled={!editor}
        onClick={onInsertImage}
        className="flex h-9 w-9 items-center justify-center rounded-md text-text-muted transition hover:bg-surface-muted hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:text-border"
      >
        <ImageIcon className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
