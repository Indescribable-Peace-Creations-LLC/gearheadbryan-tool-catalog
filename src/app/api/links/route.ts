import { NextResponse } from "next/server";
import { listLinks } from "@/lib/links";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const links = await listLinks(false);
    return NextResponse.json({ links, sample: true });
  } catch {
    return NextResponse.json({ error: "Could not load tool links." }, { status: 500 });
  }
}
