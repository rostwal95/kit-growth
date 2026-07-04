"use client";

export default function JsonBlock({ value }: { value: unknown }) {
  return (
    <pre className="bg-muted p-4 rounded-md text-xs overflow-x-auto font-mono">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}
