import { NextResponse } from "next/server";
import { ownerAllowed } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const allowed = await ownerAllowed(request);
  return NextResponse.json(
    { allowed },
    { headers: { "cache-control": "private, no-store" } },
  );
}
