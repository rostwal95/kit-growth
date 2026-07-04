import { NextResponse } from "next/server";
import { coerceDraftType, createDraft } from "@/lib/draftStore";

export async function POST(request: Request) {
  let payload: Record<string, unknown> = {};
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }

  const type =
    typeof payload.type === "string" ? coerceDraftType(payload.type) : "landing";
  const templateId = typeof payload.templateId === "string" ? payload.templateId : undefined;
  const name = typeof payload.name === "string" ? payload.name : undefined;

  const draft = createDraft({ type, templateId, name });
  return NextResponse.json(draft);
}
