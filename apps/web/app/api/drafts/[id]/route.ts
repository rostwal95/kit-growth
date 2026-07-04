import { NextResponse } from "next/server";
import { getDraft, upsertDraft } from "@/lib/draftStore";

type DraftRouteParams = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(_: Request, { params }: DraftRouteParams) {
  const { id } = await params;
  const draft = getDraft(id);
  if (!draft) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json(draft);
}

export async function PATCH(request: Request, { params }: DraftRouteParams) {
  const { id } = await params;
  let payload: Record<string, unknown> = {};
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }

  const next = upsertDraft(id, payload);
  return NextResponse.json(next);
}
