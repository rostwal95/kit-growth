"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SegmentRule, Tag } from "@/lib/api";

type RuleBuilderProps = {
  matchType: "all" | "any";
  onMatchTypeChange: (value: "all" | "any") => void;
  rules: SegmentRule[];
  onRulesChange: (rules: SegmentRule[]) => void;
  tags: Tag[];
};

const FIELD_OPTIONS = [
  { value: "email", label: "Email address" },
  { value: "first_name", label: "First name" },
  { value: "tag", label: "Tag" },
  { value: "location", label: "Location" },
  { value: "status", label: "Status" },
];

const OPERATOR_OPTIONS: Record<string, { value: string; label: string }[]> = {
  email: [
    { value: "contains", label: "contains" },
    { value: "equals", label: "is exactly" },
    { value: "starts_with", label: "starts with" },
    { value: "ends_with", label: "ends with" },
  ],
  first_name: [
    { value: "contains", label: "contains" },
    { value: "equals", label: "is exactly" },
    { value: "starts_with", label: "starts with" },
    { value: "ends_with", label: "ends with" },
  ],
  location: [
    { value: "contains", label: "contains" },
    { value: "equals", label: "is exactly" },
  ],
  status: [{ value: "equals", label: "is" }],
  tag: [{ value: "in", label: "includes" }],
};

const defaultRule = (): SegmentRule => ({
  field: "email",
  op: "contains",
  value: "",
});

const normalizeOperator = (field: string, current: string) => {
  const options = OPERATOR_OPTIONS[field] || OPERATOR_OPTIONS.email;
  if (options.some((option) => option.value === current)) {
    return current;
  }
  return options[0]?.value || "contains";
};

export default function RuleBuilder({
  matchType,
  onMatchTypeChange,
  rules,
  onRulesChange,
  tags,
}: RuleBuilderProps) {
  const updateRule = (index: number, patch: Partial<SegmentRule>) => {
    const next = [...rules];
    next[index] = { ...next[index], ...patch };
    if (patch.field) {
      next[index].op = normalizeOperator(patch.field, next[index].op);
      if (patch.field === "tag" && !tags.find((tag) => tag.id === next[index].value)) {
        next[index].value = "";
      }
    }
    onRulesChange(next);
  };

  const addRule = () => {
    onRulesChange([...rules, defaultRule()]);
  };

  const removeRule = (index: number) => {
    const next = rules.filter((_, idx) => idx !== index);
    onRulesChange(next.length ? next : [defaultRule()]);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm">
        <span className="text-text-muted">Match</span>
        <Select value={matchType} onValueChange={(value) => onMatchTypeChange(value as "all" | "any")}>
          <SelectTrigger className="h-8 w-[80px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">all</SelectItem>
            <SelectItem value="any">any</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-text-muted">of the following:</span>
      </div>

      <div className="space-y-2">
        {rules.map((rule, index) => {
          const operatorOptions = OPERATOR_OPTIONS[rule.field] || OPERATOR_OPTIONS.email;
          return (
            <div key={`${rule.field}-${index}`} className="flex flex-wrap items-center gap-2">
              <Select value={rule.field} onValueChange={(value) => updateRule(index, { field: value })}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FIELD_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={rule.op} onValueChange={(value) => updateRule(index, { op: value })}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {operatorOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {rule.field === "tag" ? (
                <Select value={String(rule.value || "")} onValueChange={(value) => updateRule(index, { value })}>
                  <SelectTrigger className="w-[220px]">
                    <SelectValue placeholder="Select tag" />
                  </SelectTrigger>
                  <SelectContent>
                    {tags.map((tag) => (
                      <SelectItem key={tag.id} value={tag.id}>
                        {tag.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : rule.field === "status" ? (
                <Select value={String(rule.value || "")} onValueChange={(value) => updateRule(index, { value })}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="unsubscribed">Unsubscribed</SelectItem>
                    <SelectItem value="bounced">Bounced</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  className="flex-1 min-w-[200px]"
                  placeholder="Value..."
                  value={String(rule.value || "")}
                  onChange={(event) => updateRule(index, { value: event.target.value })}
                />
              )}

              <Button
                variant="ghost"
                size="icon"
                className="text-text-muted hover:text-danger"
                onClick={() => removeRule(index)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          );
        })}
      </div>

      <Button
        variant="outline"
        size="sm"
        className="mt-2 w-full border-dashed text-text-muted hover:text-text"
        onClick={addRule}
      >
        <Plus className="mr-2 h-3 w-3" />
        Add Filter
      </Button>
    </div>
  );
}
