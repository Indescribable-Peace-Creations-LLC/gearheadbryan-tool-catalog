import { NextResponse } from "next/server";
import { allowClick } from "@/lib/click-limit";
import { getLink, incrementClick } from "@/lib/links";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (!allowClick(request, id)) {
      const current = await getLink(id);
      if (!current || !current.active) {
        return NextResponse.json({ error: "That tool link is not available." }, { status: 404 });
      }
      return NextResponse.json({ link: current });
    }
    const link = await incrementClick(id);
    if (!link) {
      return NextResponse.json({ error: "That tool link is not available." }, { status: 404 });
    }
    return NextResponse.json({ link });
  } catch {
    return NextResponse.json({ error: "Could not save that tap." }, { status: 500 });
  }
}
