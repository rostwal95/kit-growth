"use client";

import { useState } from "react";
import JsonBlock from "@/components/JsonBlock";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export default function SendEventForm() {
  const [userId, setUserId] = useState("");
  const [eventType, setEventType] = useState("page_view");
  const [payload, setPayload] = useState('{"path":"/","source":"web"}');
  const [result, setResult] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setResult(null);

    try {
      const payloadObj = payload ? JSON.parse(payload) : {};
      const res = await fetch(`${API}/v1/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          event_type: eventType,
          payload: payloadObj,
        }),
      });

      const json = await res.json().catch(() => ({}));
      setResult({ status: res.status, body: json });
    } catch (err) {
      setResult({ error: String(err) });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card">
      <h2>Ingest Event (Sidekiq → Cassandra)</h2>
      <p>
        Calls <code>POST /v1/events</code>. The Rails API enqueues a job; Sidekiq writes to Cassandra.
      </p>

      <form onSubmit={onSubmit}>
        <div className="row">
          <div className="flex-1 min-w-[260px]">
            <label>
              User ID (UUID)
              <input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="paste user uuid here" />
            </label>
          </div>

          <div className="flex-1 min-w-[260px]">
            <label>
              Event type
              <input value={eventType} onChange={(e) => setEventType(e.target.value)} />
            </label>
          </div>
        </div>

        <div className="mt-3">
          <label>
            Payload (JSON)
            <textarea
              value={payload}
              onChange={(e) => setPayload(e.target.value)}
              rows={5}
              spellCheck={false}
            />
          </label>
        </div>

        <div className="mt-3">
          <button type="submit" disabled={loading}>
            {loading ? "Sending..." : "Send event"}
          </button>
        </div>
      </form>

      {result ? (
        <>
          <h3>Response</h3>
          <JsonBlock value={result} />
          <p>
            Then query events with:{" "}
            <code>
              GET /v1/events?day=YYYY-MM-DD&user_id=...
            </code>
          </p>
        </>
      ) : null}
    </section>
  );
}
