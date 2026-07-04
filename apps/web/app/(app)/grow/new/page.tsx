"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { FormInput, LayoutTemplate } from "lucide-react";
import CaptureTypeCard from "@/components/grow/wizard/CaptureTypeCard";
import PageHeader from "@/components/shell/PageHeader";

function CreateGrowContent() {
  const searchParams = useSearchParams();
  const selectedType = searchParams.get("type") ?? "";

  return (
    <div className="space-y-8 pb-12">
      <PageHeader
        title="Create a growth asset"
        subtitle="Choose a focused way to collect subscribers. Everything you create stays in this browser demo."
      />

      <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
        <CaptureTypeCard
          title="Form"
          description="Embed a focused signup experience in your site, content, or checkout flow."
          icon={<FormInput className="h-5 w-5" />}
          selected={selectedType === "form"}
          href="/grow/forms/new"
        />
        <CaptureTypeCard
          title="Landing Page"
          description="Publish a standalone signup destination for a newsletter, guide, course, or launch."
          icon={<LayoutTemplate className="h-5 w-5" />}
          selected={selectedType === "landing"}
          href="/grow/templates"
        />
      </div>
    </div>
  );
}

export default function CreateGrowContentPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-[10px] border border-border bg-surface p-8 text-sm text-text-muted">
          Loading growth options…
        </div>
      }
    >
      <CreateGrowContent />
    </Suspense>
  );
}
