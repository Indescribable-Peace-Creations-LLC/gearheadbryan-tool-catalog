import { sql } from "@/lib/db";
import { CATEGORIES, type LinkRow } from "@/lib/types";

type DbLink = {
  id: string;
  title: string;
  url: string;
  category: string;
  clicks: number | string;
  position: number | string;
  active: boolean;
  is_affiliate: boolean;
};

export function mapLink(row: DbLink): LinkRow {
  return {
    id: row.id,
    title: row.title,
    url: row.url,
    category: row.category,
    clicks: Number(row.clicks),
    position: Number(row.position),
    active: Boolean(row.active),
    isAffiliate: Boolean(row.is_affiliate),
  };
}

export function isAllowedUrl(url: string): boolean {
  const value = url.trim();
  if (value.startsWith("mailto:")) {
    const address = value.slice("mailto:".length).trim();
    return address.includes("@") && !address.includes(" ");
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isAllowedCategory(category: string): boolean {
  return (CATEGORIES as readonly string[]).includes(category);
}

export async function listLinks(includeInactive: boolean): Promise<LinkRow[]> {
  const rows = includeInactive
    ? await sql<DbLink>("select * from links order by position asc, title asc")
    : await sql<DbLink>("select * from links where active = true order by position asc, title asc");
  return rows.map(mapLink);
}

export async function getLink(id: string): Promise<LinkRow | null> {
  const rows = await sql<DbLink>("select * from links where id = $1", [id]);
  return rows[0] ? mapLink(rows[0]) : null;
}

export async function incrementClick(id: string): Promise<LinkRow | null> {
  const rows = await sql<DbLink>(
    "update links set clicks = clicks + 1 where id = $1 and active = true returning *",
    [id],
  );
  return rows[0] ? mapLink(rows[0]) : null;
}

export async function createLink(input: {
  title: string;
  url: string;
  category: string;
  isAffiliate: boolean;
}): Promise<LinkRow> {
  const maxRows = await sql<{ max: number | string | null }>("select max(position) as max from links");
  const position = Number(maxRows[0]?.max ?? 0) + 1;
  const id = `tool-${crypto.randomUUID()}`;
  const rows = await sql<DbLink>(
    `insert into links (id, title, url, category, clicks, position, active, is_affiliate)
     values ($1, $2, $3, $4, 0, $5, true, $6)
     returning *`,
    [id, input.title, input.url, input.category, position, input.isAffiliate],
  );
  return mapLink(rows[0]);
}

export async function updateLink(
  id: string,
  input: {
    title?: string;
    url?: string;
    category?: string;
    active?: boolean;
    isAffiliate?: boolean;
  },
): Promise<LinkRow | null> {
  const current = await getLink(id);
  if (!current) return null;
  const rows = await sql<DbLink>(
    `update links
     set title = $2, url = $3, category = $4, active = $5, is_affiliate = $6
     where id = $1
     returning *`,
    [
      id,
      input.title ?? current.title,
      input.url ?? current.url,
      input.category ?? current.category,
      input.active ?? current.active,
      input.isAffiliate ?? current.isAffiliate,
    ],
  );
  return rows[0] ? mapLink(rows[0]) : null;
}

export async function deleteLink(id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>("delete from links where id = $1 returning id", [id]);
  return rows.length > 0;
}

export async function rerankByClicks(): Promise<LinkRow[]> {
  const rows = await sql<DbLink>("select * from links order by clicks desc, position asc, title asc");
  for (let index = 0; index < rows.length; index += 1) {
    await sql("update links set position = $1 where id = $2", [index + 1, rows[index].id]);
  }
  return listLinks(true);
}
