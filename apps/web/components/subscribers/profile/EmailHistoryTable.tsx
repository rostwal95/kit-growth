import { Card } from "@/components/ui/card";
import type { SubscriberEmailHistoryItem } from "@/lib/api";

type EmailHistoryTableProps = {
  emails?: SubscriberEmailHistoryItem[];
};

const formatDate = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date);
};

const formatStatus = (status?: string | null) => {
  if (!status) return "—";
  return status.charAt(0).toUpperCase() + status.slice(1);
};

export default function EmailHistoryTable({ emails = [] }: EmailHistoryTableProps) {
  return (
    <Card className="p-6">
      <div className="text-sm text-text-muted">Email history</div>
      <div className="mt-4 overflow-hidden rounded-2xl border border-border">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-surface-muted text-left text-xs uppercase tracking-[0.2em] text-text-muted">
            <tr>
              <th className="px-4 py-3">Subject</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Sent</th>
            </tr>
          </thead>
          <tbody>
            {emails.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-sm text-text-muted">
                  No email activity yet.
                </td>
              </tr>
            ) : (
              emails.map((email) => (
                <tr key={email.id} className="border-t border-border hover:bg-surface-muted/40">
                  <td className="px-4 py-4 font-medium">
                    {email.subject || "Untitled broadcast"}
                  </td>
                  <td className="px-4 py-4 text-text-muted">{formatStatus(email.status)}</td>
                  <td className="px-4 py-4 text-right text-text-muted">{formatDate(email.sent_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
