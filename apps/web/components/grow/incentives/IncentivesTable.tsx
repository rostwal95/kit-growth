import { formatDistanceToNow } from "date-fns";

type IncentiveTableItem = {
  id: string;
  name: string;
  reward?: string | null;
  status?: string | null;
  conversion_rate?: number | null;
  updated_at?: string | null;
};

type IncentivesTableProps = {
  items: IncentiveTableItem[];
};

const formatStatus = (value?: string | null) => {
  if (!value) return "Draft";
  return value.charAt(0).toUpperCase() + value.slice(1);
};

const formatConversion = (value?: number | null) => {
  if (value == null) return "—";
  return `${value.toFixed(1)}%`;
};

const formatUpdated = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return formatDistanceToNow(date, { addSuffix: true });
};

export default function IncentivesTable({ items }: IncentivesTableProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-surface-muted text-left text-xs uppercase tracking-[0.2em] text-text-muted">
          <tr>
            <th className="px-4 py-3">Incentive</th>
            <th className="px-4 py-3">Reward</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Conversion</th>
            <th className="px-4 py-3 text-right">Updated</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td
                colSpan={5}
                className="px-4 py-6 text-center text-sm text-text-muted"
              >
                No incentives yet.
              </td>
            </tr>
          ) : (
            items.map((incentive) => (
              <tr
                key={incentive.id}
                className="border-t border-border hover:bg-surface-muted/40"
              >
                <td className="px-4 py-4">
                  <div className="font-medium">{incentive.name}</div>
                  <div className="text-xs text-text-muted">Lead magnet</div>
                </td>
                <td className="px-4 py-4 text-text-muted">
                  {incentive.reward || "—"}
                </td>
                <td className="px-4 py-4">
                  <span className="rounded-full border border-border px-3 py-1 text-xs text-text-muted">
                    {formatStatus(incentive.status)}
                  </span>
                </td>
                <td className="px-4 py-4 font-medium">
                  {formatConversion(incentive.conversion_rate)}
                </td>
                <td className="px-4 py-4 text-right text-text-muted">
                  {formatUpdated(incentive.updated_at)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
