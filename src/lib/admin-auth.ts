import { NextResponse } from "next/server";
import { requireIdentity, requireTeamRole } from "../../cursor/identity";

const noStore = { "cache-control": "private, no-store" };

export async function requireOwner(request: Request): Promise<Response | null> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    return NextResponse.json(
      { error: "Sign in as the app owner to use Creator admin." },
      { status: 401, headers: noStore },
    );
  }

  if (identity.kind !== "person") {
    return NextResponse.json(
      { error: "Only the app owner can change tool links." },
      { status: 403, headers: noStore },
    );
  }

  if (identity.appVisibility === "team") {
    const admin = requireTeamRole(identity, ["admin"]);
    if (admin instanceof Response) {
      return NextResponse.json(
        { error: "Only the app owner can change tool links." },
        { status: 403, headers: noStore },
      );
    }
  }

  return null;
}

export async function ownerAllowed(request: Request): Promise<boolean> {
  return (await requireOwner(request)) === null;
}
