import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/admin-auth";
import { rerankByClicks } from "@/lib/links";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "private, no-store" };

export async function POST(request: Request) {
  const denied = await requireOwner(request);
  if (denied) return denied;
  try {
    const links = await rerankByClicks();
    return NextResponse.json({ links, sample: true }, { headers: noStore });
  } catch {
    return NextResponse.json(
      { error: "Could not re-rank the tool links." },
      { status: 500, headers: noStore },
    );
  }
}
