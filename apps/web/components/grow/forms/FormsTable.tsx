import { formatDistanceToNow } from "date-fns";
import type { GrowContentItem } from "@/lib/api";

type FormsTableProps = {
  items: GrowContentItem[];
  isLoading?: boolean;
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);

const formatStatus = (value?: string | null) => {
  if (!value) return "Draft";
  return value.charAt(0).toUpperCase() + value.slice(1);
};

const formatPlacement = (value?: string | null) => {
  if (!value) return "—";
  return value
    .replace(/_/g, " ")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (match) => match.toUpperCase());
};

const formatUpdated = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return formatDistanceToNow(date, { addSuffix: true });
};

export default function FormsTable({
  items,
  isLoading = false,
}: FormsTableProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-surface-muted text-left text-xs uppercase tracking-[0.2em] text-text-muted">
          <tr>
            <th className="px-4 py-3">Form</th>
            <th className="px-4 py-3">Placement</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Submissions</th>
            <th className="px-4 py-3 text-right">Updated</th>
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            <tr>
              <td
                colSpan={5}
                className="px-4 py-6 text-center text-sm text-text-muted"
              >
                Loading forms...
              </td>
            </tr>
          ) : items.length === 0 ? (
            <tr>
              <td
                colSpan={5}
                className="px-4 py-6 text-center text-sm text-text-muted"
              >
                No forms yet.
              </td>
            </tr>
          ) : (
            items.map((form) => (
              <tr
                key={form.id}
                className="border-t border-border hover:bg-surface-muted/40"
              >
                <td className="px-4 py-4">
                  <div className="font-medium">{form.name}</div>
                  <div className="text-xs text-text-muted">
                    Capture experience
                  </div>
                </td>
                <td className="px-4 py-4 text-text-muted">
                  {formatPlacement(form.display_mode)}
                </td>
                <td className="px-4 py-4">
                  <span className="rounded-full border border-border px-3 py-1 text-xs text-text-muted">
                    {formatStatus(form.status)}
                  </span>
                </td>
                <td className="px-4 py-4 font-medium">
                  {formatNumber(form.subscribers)}
                </td>
                <td className="px-4 py-4 text-right text-text-muted">
                  {formatUpdated(form.updated_at)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
