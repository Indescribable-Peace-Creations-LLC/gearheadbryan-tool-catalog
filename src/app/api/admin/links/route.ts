import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/admin-auth";
import { createLink, isAllowedCategory, isAllowedUrl, listLinks } from "@/lib/links";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "private, no-store" };

export async function GET(request: Request) {
  const denied = await requireOwner(request);
  if (denied) return denied;
  try {
    const links = await listLinks(true);
    return NextResponse.json({ links, sample: true }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Could not load admin links." }, { status: 500, headers: noStore });
  }
}

export async function POST(request: Request) {
  const denied = await requireOwner(request);
  if (denied) return denied;
  try {
    const body = (await request.json()) as {
      title?: unknown;
      url?: unknown;
      category?: unknown;
      isAffiliate?: unknown;
    };
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const url = typeof body.url === "string" ? body.url.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const isAffiliate = Boolean(body.isAffiliate);

    if (!title) {
      return NextResponse.json({ error: "Enter a title for the tool link." }, { status: 400, headers: noStore });
    }
    if (!isAllowedUrl(url)) {
      return NextResponse.json(
        { error: "Enter a URL that starts with https://, http://, or mailto:." },
        { status: 400, headers: noStore },
      );
    }
    if (!isAllowedCategory(category)) {
      return NextResponse.json({ error: "Choose a category for the tool link." }, { status: 400, headers: noStore });
    }

    const link = await createLink({ title, url, category, isAffiliate });
    return NextResponse.json({ link }, { status: 201, headers: noStore });
  } catch {
    return NextResponse.json({ error: "Could not add that tool link." }, { status: 500, headers: noStore });
  }
}
