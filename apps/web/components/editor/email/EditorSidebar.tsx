"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import Image from "next/image";
import { AlignLeft, AlignCenter, AlignRight } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { FONT_FAMILIES } from "@/lib/fonts";
import { cn } from "@/lib/utils";

type EditorSidebarProps = {
  className?: string;
  editor?: Editor | null;
  backgroundColor?: string;
  onBackgroundColorChange?: (color: string) => void;
  fontFamily?: string;
  onFontFamilyChange?: (font: string) => void;
  fontSize?: number;
  onFontSizeChange?: (size: number) => void;
};

const parseRadius = (style?: string) => {
  if (!style) {
    return 16;
  }
  const match = style.match(/border-radius:\s*(\d+)px/i);
  return match ? Number.parseInt(match[1], 10) : 16;
};

const parseAlign = (style?: string) => {
  if (!style) {
    return "left";
  }
  if (style.includes("margin: 0 auto")) {
    return "center";
  }
  if (style.includes("margin: 0 0 0 auto")) {
    return "right";
  }
  return "left";
};

const buildStyle = (radius: number, align: "left" | "center" | "right") => {
  const margin =
    align === "center" ? "0 auto" : align === "right" ? "0 0 0 auto" : "0";
  return `border-radius: ${radius}px; display: block; margin: ${margin};`;
};

export default function EditorSidebar({
  className,
  editor,
  backgroundColor,
  onBackgroundColorChange,
  fontFamily,
  onFontFamilyChange,
  fontSize,
  onFontSizeChange,
}: EditorSidebarProps) {
  const [imageUrl, setImageUrl] = useState("");
  const [altText, setAltText] = useState("");
  const [radius, setRadius] = useState(16);
  const [align, setAlign] = useState<"left" | "center" | "right">("left");
  const [hasSelection, setHasSelection] = useState(false);
  const imagePosRef = useRef<number | null>(null);
  const [localCanvasBackground, setLocalCanvasBackground] = useState(
    backgroundColor || "#ffffff",
  );
  const [localFontFamily, setLocalFontFamily] = useState(
    fontFamily || FONT_FAMILIES.inter,
  );
  const [localFontSize, setLocalFontSize] = useState(fontSize || 16);
  const canvasBackground = backgroundColor ?? localCanvasBackground;
  const currentFontFamily = fontFamily ?? localFontFamily;
  const currentFontSize = fontSize ?? localFontSize;

  const previewUrl = useMemo(() => imageUrl, [imageUrl]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    const updateFromSelection = () => {
      const active = editor.isActive("image");
      if (active) {
        const attrs = editor.getAttributes("image");
        imagePosRef.current = editor.state.selection.from;
        setImageUrl(attrs.src ?? "");
        setAltText(attrs.alt ?? "");
        setRadius(parseRadius(attrs.style));
        setAlign(parseAlign(attrs.style) as "left" | "center" | "right");
        setHasSelection(true);
        return;
      }

      if (imagePosRef.current != null) {
        const node = editor.state.doc.nodeAt(imagePosRef.current);
        if (!node || node.type.name !== "image") {
          imagePosRef.current = null;
        }
      }
      setHasSelection(Boolean(imagePosRef.current));
    };
    updateFromSelection();
    editor.on("selectionUpdate", updateFromSelection);
    return () => {
      editor.off("selectionUpdate", updateFromSelection);
    };
  }, [editor]);

  const applyImageAttributes = (attrs: Record<string, string | number>) => {
    if (!editor) {
      return;
    }
    if (editor.isActive("image")) {
      editor.chain().focus().updateAttributes("image", attrs).run();
      return;
    }
    if (imagePosRef.current == null) {
      return;
    }
    const node = editor.state.doc.nodeAt(imagePosRef.current);
    if (!node || node.type.name !== "image") {
      return;
    }
    const nextAttrs = { ...node.attrs, ...attrs };
    const tr = editor.state.tr.setNodeMarkup(
      imagePosRef.current,
      undefined,
      nextAttrs,
    );
    editor.view.dispatch(tr);
  };

  const insertImage = () => {
    if (!editor || !imageUrl) {
      return;
    }
    editor
      .chain()
      .focus()
      .setImage({ src: imageUrl, alt: altText })
      .updateAttributes("image", { style: buildStyle(radius, align) })
      .run();
  };

  const updateImage = () => {
    if (!editor || !hasSelection) {
      return;
    }
    applyImageAttributes({
      src: imageUrl,
      alt: altText,
      style: buildStyle(radius, align),
    });
  };

  return (
    <div
      className={cn(
        "flex h-full w-80 flex-col border-l border-border bg-surface",
        className,
      )}
    >
      <div className="p-4 border-b border-border">
        <h3 className="font-semibold text-sm">Email Settings</h3>
      </div>

      <Tabs defaultValue="styles" className="flex-1">
        <div className="px-4 pt-2">
          <TabsList className="w-full">
            <TabsTrigger value="styles" className="flex-1">
              Styles
            </TabsTrigger>
            <TabsTrigger value="images" className="flex-1">
              Images
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex-1">
              Settings
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="styles" className="p-4 space-y-6">
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-text-muted uppercase tracking-wider">
              Typography
            </Label>
            <div className="grid gap-2">
              <Label htmlFor="email-font-family">Font Family</Label>
              <select
                id="email-font-family"
                className="h-10 rounded-md border border-border bg-surface px-3 text-sm"
                value={currentFontFamily}
                onChange={(event) => {
                  const next = event.target.value;
                  setLocalFontFamily(next);
                  onFontFamilyChange?.(next);
                }}
              >
                <option value={FONT_FAMILIES.inter}>Inter</option>
                <option value={FONT_FAMILIES.system}>System Sans</option>
                <option value={FONT_FAMILIES.georgia}>Georgia</option>
                <option value={FONT_FAMILIES.times}>Times New Roman</option>
                <option value={FONT_FAMILIES.courier}>Courier New</option>
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="email-font-size">Font Size</Label>
              <Input
                id="email-font-size"
                type="number"
                value={currentFontSize}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (Number.isNaN(next)) {
                    return;
                  }
                  setLocalFontSize(next);
                  onFontSizeChange?.(next);
                }}
                min={10}
                max={32}
              />
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <Label className="text-xs font-semibold text-text-muted uppercase tracking-wider">
              Colors
            </Label>
            <div className="grid gap-2">
              <Label>Background</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Background color picker"
                  value={canvasBackground}
                  onChange={(event) => {
                    const next = event.target.value;
                    setLocalCanvasBackground(next);
                    onBackgroundColorChange?.(next);
                  }}
                  className="h-8 w-8 rounded border border-border bg-white p-0"
                />
                <Input
                  aria-label="Background color hex value"
                  value={canvasBackground}
                  onChange={(event) => {
                    const next = event.target.value;
                    setLocalCanvasBackground(next);
                    onBackgroundColorChange?.(next);
                  }}
                  className="flex-1"
                />
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="settings" className="p-4 space-y-6">
          <div className="space-y-2">
            <Label>Preview Text</Label>
            <Input placeholder="Text shown in inbox preview..." />
          </div>
        </TabsContent>

        <TabsContent value="images" className="p-4 space-y-6">
          <div className="space-y-3">
            <Label className="text-xs font-semibold text-text-muted uppercase tracking-wider">
              Image
            </Label>
            <div className="rounded-xl border border-border bg-surface-muted p-3">
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-surface">
                {previewUrl ? (
                  <Image
                    src={previewUrl}
                    alt="Template preview"
                    fill
                    sizes="288px"
                    className="object-cover"
                    unoptimized
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-text-muted">
                    No image selected
                  </div>
                )}
              </div>
              <p className="mt-2 text-xs text-text-muted">
                Paste an image URL or select an image block in the editor to
                edit.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <Label>Image URL</Label>
            <Input
              value={imageUrl}
              onChange={(event) => setImageUrl(event.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className="space-y-3">
            <Label>Alt text</Label>
            <Input
              value={altText}
              onChange={(event) => setAltText(event.target.value)}
              placeholder="Describe the image"
            />
          </div>

          <div className="space-y-3">
            <Label>Corner radius</Label>
            <input
              type="range"
              min={0}
              max={32}
              value={radius}
              onChange={(event) => setRadius(Number(event.target.value))}
              className="h-2 w-full appearance-none rounded-full bg-border [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-brand"
            />
            <div className="text-xs text-text-muted">{radius}px</div>
          </div>

          <div className="space-y-2">
            <Label>Alignment</Label>
            <div className="flex gap-2">
              <Button
                variant={align === "left" ? "secondary" : "outline"}
                size="sm"
                onClick={() => setAlign("left")}
              >
                <AlignLeft className="h-4 w-4" />
              </Button>
              <Button
                variant={align === "center" ? "secondary" : "outline"}
                size="sm"
                onClick={() => setAlign("center")}
              >
                <AlignCenter className="h-4 w-4" />
              </Button>
              <Button
                variant={align === "right" ? "secondary" : "outline"}
                size="sm"
                onClick={() => setAlign("right")}
              >
                <AlignRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid gap-2">
            <Button onClick={insertImage} disabled={!imageUrl}>
              Insert image
            </Button>
            <Button
              variant="outline"
              onClick={updateImage}
              disabled={!hasSelection}
            >
              Update selected image
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
