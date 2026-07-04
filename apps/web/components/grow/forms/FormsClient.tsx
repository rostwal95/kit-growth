"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import FormsKpiRow from "@/components/grow/forms/FormsKpiRow";
import FormsChartCard from "@/components/grow/forms/FormsChartCard";
import FormsFiltersBar, {
  type FormsFilters,
} from "@/components/grow/forms/FormsFiltersBar";
import FormsTable from "@/components/grow/forms/FormsTable";
import type { GrowContentItem, GrowContentReport } from "@/lib/api";

type FormsClientProps = {
  report: GrowContentReport | null;
};

const normalizeValue = (value?: string | null) =>
  value ? value.toLowerCase().replace(/[\s_-]+/g, "") : "";

const filterItems = (items: GrowContentItem[], filters: FormsFilters) => {
  const search = filters.query.trim().toLowerCase();
  const statusFilter = normalizeValue(filters.status);
  const placementFilter = normalizeValue(filters.placement);

  return items.filter((item) => {
    if (search && !item.name.toLowerCase().includes(search)) {
      return false;
    }
    if (
      filters.status !== "All" &&
      normalizeValue(item.status) !== statusFilter
    ) {
      return false;
    }
    if (
      filters.placement !== "All" &&
      normalizeValue(item.display_mode) !== placementFilter
    ) {
      return false;
    }
    return true;
  });
};

const buildCsv = (rows: string[][]) =>
  rows
    .map((row) =>
      row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
    )
    .join("\n");

export default function FormsClient({ report }: FormsClientProps) {
  const [filters, setFilters] = useState<FormsFilters>({
    query: "",
    status: "All",
    placement: "All",
  });

  const filteredItems = useMemo(
    () => filterItems(report?.items ?? [], filters),
    [report?.items, filters],
  );

  const handleExport = () => {
    if (filteredItems.length === 0) {
      toast.error("No forms to export");
      return;
    }
    const rows = [
      ["Name", "Status", "Placement", "Subscribers", "Updated at"],
      ...filteredItems.map((form) => [
        form.name,
        form.status,
        form.display_mode ?? "",
        String(form.subscribers),
        form.updated_at ?? "",
      ]),
    ];
    const blob = new Blob([buildCsv(rows)], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "forms.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <FormsKpiRow report={report} />
      <FormsChartCard
        initialSeries={report?.series ?? []}
        initialRangeDays={report?.range.days ?? 30}
      />
      <FormsFiltersBar
        filters={filters}
        onChange={setFilters}
        onExport={handleExport}
      />
      <FormsTable items={filteredItems} isLoading={!report} />
    </>
  );
}
