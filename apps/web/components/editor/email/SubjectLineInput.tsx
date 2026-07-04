"use client";

import { Input } from "@/components/ui/input";

type SubjectLineInputProps = {
  value: string;
  onChange: (value: string) => void;
};

export default function SubjectLineInput({ value, onChange }: SubjectLineInputProps) {
  return (
    <div className="border-b border-border bg-surface p-4">
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Subject line..."
        className="border-none bg-transparent text-xl font-bold placeholder:text-text-muted focus-visible:ring-0 px-0"
      />
    </div>
  );
}
