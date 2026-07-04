import { Card } from "@/components/ui/card";
import type { SubscriberPurchase } from "@/lib/api";

type PurchaseHistoryProps = {
  purchases?: SubscriberPurchase[];
};

const formatDate = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
};

const formatCurrency = (amountCents: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amountCents / 100);

export default function PurchaseHistory({ purchases = [] }: PurchaseHistoryProps) {
  return (
    <Card className="p-6">
      <div className="text-sm text-text-muted">Purchase history</div>
      {purchases.length === 0 ? (
        <div className="mt-4 text-sm text-text-muted">No purchases yet.</div>
      ) : (
        <div className="mt-4 space-y-3 text-sm">
          {purchases.map((purchase) => (
            <div key={purchase.id} className="flex items-center justify-between">
              <div>
                <div className="font-medium">{purchase.product_name || "Purchase"}</div>
                <div className="text-xs text-text-muted">{formatDate(purchase.occurred_at)}</div>
              </div>
              <div className="font-semibold">
                {formatCurrency(purchase.amount_cents, purchase.currency)}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
