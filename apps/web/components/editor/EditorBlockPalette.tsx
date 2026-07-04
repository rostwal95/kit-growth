"use client";

import { editorBlocks } from "@/components/editor/blocks";
import type { EditorBlock } from "@/components/editor/blocks";

type EditorBlockPaletteProps = {
  selectedBlockId?: string;
  activeBlockIds: string[];
  onAddBlock: (block: EditorBlock) => void;
};

const categories: Array<EditorBlock["category"]> = ["Layout", "Content", "Media", "Form"];

export default function EditorBlockPalette({
  selectedBlockId,
  activeBlockIds,
  onAddBlock,
}: EditorBlockPaletteProps) {
  return (
    <aside className="space-y-5 rounded-2xl border border-border bg-surface p-4 text-sm">
      <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
        Blocks
      </div>
      {categories.map((category) => (
        <div key={category} className="space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-text-muted">
            {category}
          </div>
          <div className="space-y-2">
            {editorBlocks
              .filter((block) => block.category === category)
              .map((block) => {
                const isActive = block.id === selectedBlockId;
                const isAdded = activeBlockIds.includes(block.id);
                return (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => onAddBlock(block)}
                    className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition ${
                      isActive
                        ? "border-text bg-surface-muted text-text"
                        : "border-border bg-surface text-text-muted hover:border-text hover:text-text"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium">{block.label}</div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.2em] ${
                          isAdded
                            ? "border-border bg-surface-muted text-text"
                            : "border-border text-text-muted"
                        }`}
                      >
                        {isAdded ? "Added" : "Add"}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-text-muted">
                      {block.description}
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      ))}
    </aside>
  );
}
