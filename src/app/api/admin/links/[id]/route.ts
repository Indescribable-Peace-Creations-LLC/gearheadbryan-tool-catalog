import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/admin-auth";
import { deleteLink, isAllowedCategory, isAllowedUrl, updateLink } from "@/lib/links";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "private, no-store" };

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await requireOwner(request);
  if (denied) return denied;
  try {
    const { id } = await params;
    const body = (await request.json()) as {
      title?: unknown;
      url?: unknown;
      category?: unknown;
      active?: unknown;
      isAffiliate?: unknown;
    };

    const patch: {
      title?: string;
      url?: string;
      category?: string;
      active?: boolean;
      isAffiliate?: boolean;
    } = {};

    if (body.title !== undefined) {
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (!title) {
        return NextResponse.json({ error: "Enter a title for the tool link." }, { status: 400, headers: noStore });
      }
      patch.title = title;
    }
    if (body.url !== undefined) {
      const url = typeof body.url === "string" ? body.url.trim() : "";
      if (!isAllowedUrl(url)) {
        return NextResponse.json(
          { error: "Enter a URL that starts with https://, http://, or mailto:." },
          { status: 400, headers: noStore },
        );
      }
      patch.url = url;
    }
    if (body.category !== undefined) {
      const category = typeof body.category === "string" ? body.category.trim() : "";
      if (!isAllowedCategory(category)) {
        return NextResponse.json({ error: "Choose a category for the tool link." }, { status: 400, headers: noStore });
      }
      patch.category = category;
    }
    if (body.active !== undefined) {
      if (typeof body.active !== "boolean") {
        return NextResponse.json(
          { error: "Set whether the tool link is visible." },
          { status: 400, headers: noStore },
        );
      }
      patch.active = body.active;
    }
    if (body.isAffiliate !== undefined) {
      if (typeof body.isAffiliate !== "boolean") {
        return NextResponse.json(
          { error: "Set whether the tool link is an affiliate link." },
          { status: 400, headers: noStore },
        );
      }
      patch.isAffiliate = body.isAffiliate;
    }

    const link = await updateLink(id, patch);
    if (!link) {
      return NextResponse.json({ error: "That tool link was not found." }, { status: 404, headers: noStore });
    }
    return NextResponse.json({ link }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Could not update that tool link." }, { status: 500, headers: noStore });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await requireOwner(request);
  if (denied) return denied;
  try {
    const { id } = await params;
    const deleted = await deleteLink(id);
    if (!deleted) {
      return NextResponse.json({ error: "That tool link was not found." }, { status: 404, headers: noStore });
    }
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Could not delete that tool link." }, { status: 500, headers: noStore });
  }
}
