import EmptyState from "@/components/states/EmptyState";

export default function SubscribersError() {
  return (
    <EmptyState
      eyebrow="Subscribers unavailable"
      title="We could not load this subscriber"
      body="Return to the subscriber list and try again."
      primaryLabel="Back to subscribers"
      primaryHref="/grow/subscribers"
      secondaryLabel="Open help"
      secondaryHref="/learn/docs"
    />
  );
}
