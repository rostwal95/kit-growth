"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type CopyFieldProps = {
  label: string;
  value?: string | null;
  placeholder?: string;
  multiline?: boolean;
};

export default function CopyField({ label, value, placeholder, multiline }: CopyFieldProps) {
  const [copied, setCopied] = useState(false);
  const displayValue = value ?? "";

  const handleCopy = async () => {
    if (!displayValue) {
      return;
    }
    await navigator.clipboard.writeText(displayValue);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-2">
      <div className="text-xs font-medium text-text-muted">{label}</div>
      <div className="flex items-start gap-2">
        {multiline ? (
          <Textarea value={displayValue} placeholder={placeholder} readOnly className="min-h-[120px]" />
        ) : (
          <Input value={displayValue} placeholder={placeholder} readOnly />
        )}
        <Button variant="outline" size="sm" onClick={handleCopy} disabled={!displayValue}>
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
}
