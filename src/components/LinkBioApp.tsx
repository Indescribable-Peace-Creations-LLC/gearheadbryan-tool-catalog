"use client";

import { FormEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { creator, featuredLinks, socials } from "@/data/site";
import { formatTaps, isSafeHref } from "@/lib/format";
import { CATEGORIES, type LinkRow, type SortMode } from "@/lib/types";

type AdminDraft = {
  title: string;
  url: string;
  category: string;
  isAffiliate: boolean;
};

type FieldErrors = {
  title?: string;
  url?: string;
};

const emptyDraft: AdminDraft = {
  title: "",
  url: "",
  category: CATEGORIES[0],
  isAffiliate: true,
};

function sortLinks(links: LinkRow[], mode: SortMode): LinkRow[] {
  const copy = [...links];
  if (mode === "tapped") {
    copy.sort((a, b) => b.clicks - a.clicks || a.position - b.position || a.title.localeCompare(b.title));
  } else {
    copy.sort((a, b) => a.position - b.position || a.title.localeCompare(b.title));
  }
  return copy;
}

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

function fieldProblems(draft: AdminDraft): FieldErrors {
  const errors: FieldErrors = {};
  if (!draft.title.trim()) errors.title = "Enter a title for the tool link.";
  if (!isSafeHref(draft.url) || !/^https?:\/\/|^mailto:/i.test(draft.url.trim())) {
    errors.url = "Enter a URL that starts with https://, http://, or mailto:.";
  }
  return errors;
}

export function LinkBioApp() {
  const titleId = useId();
  const urlId = useId();
  const categoryId = useId();
  const affiliateId = useId();
  const titleErrorId = useId();
  const urlErrorId = useId();
  const summaryRef = useRef<HTMLDivElement>(null);

  const [links, setLinks] = useState<LinkRow[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sortMode, setSortMode] = useState<SortMode>("curated");
  const [canAdmin, setCanAdmin] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminLinks, setAdminLinks] = useState<LinkRow[]>([]);
  const [adminError, setAdminError] = useState("");
  const [adminNotice, setAdminNotice] = useState("");
  const [draft, setDraft] = useState<AdminDraft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formSummary, setFormSummary] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reranking, setReranking] = useState(false);
  const [busyLinkId, setBusyLinkId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/links");
        if (!response.ok) throw new Error("load failed");
        const data = await readJson<{ links: LinkRow[] }>(response);
        if (!cancelled) {
          setLinks(data.links);
          setLoadError("");
        }
      } catch {
        if (!cancelled) setLoadError("Could not load the tool list. Refresh the page to try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    async function loadAccess() {
      try {
        const response = await fetch("/api/admin/access");
        const data = await readJson<{ allowed?: boolean }>(response);
        if (!cancelled) setCanAdmin(Boolean(data.allowed));
      } catch {
        if (!cancelled) setCanAdmin(false);
      }
    }
    void load();
    void loadAccess();
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleLinks = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = links.filter((link) => {
      const categoryOk = category === "All" || link.category === category;
      const searchOk =
        needle === "" ||
        link.title.toLowerCase().includes(needle) ||
        link.category.toLowerCase().includes(needle);
      return categoryOk && searchOk;
    });
    return sortLinks(filtered, sortMode);
  }, [links, query, category, sortMode]);

  const hotIds = useMemo(() => {
    return new Set(
      [...links]
        .sort((a, b) => b.clicks - a.clicks || a.position - b.position)
        .slice(0, 3)
        .map((link) => link.id),
    );
  }, [links]);

  function resetFilters() {
    setQuery("");
    setCategory("All");
  }

  function recordTap(id: string) {
    setLinks((current) =>
      current.map((link) => (link.id === id ? { ...link, clicks: link.clicks + 1 } : link)),
    );
    void fetch(`/api/links/${id}/click`, { method: "POST" })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await readJson<{ link: LinkRow }>(response);
        setLinks((current) => current.map((link) => (link.id === id ? data.link : link)));
      })
      .catch(() => {
        // Opening the tool link still matters if tap tracking fails.
      });
  }

  async function openAdmin() {
    setAdminOpen(true);
    setAdminError("");
    setAdminNotice("");
    try {
      const response = await fetch("/api/admin/links");
      if (response.status === 401 || response.status === 403) {
        setAdminError("Sign in as the app owner to use Creator admin.");
        setAdminLinks([]);
        return;
      }
      if (!response.ok) throw new Error("admin load failed");
      const data = await readJson<{ links: LinkRow[] }>(response);
      setAdminLinks(data.links);
    } catch {
      setAdminError("Could not load admin tap counts. Try again.");
    }
  }

  function startEdit(link: LinkRow) {
    setEditingId(link.id);
    setDraft({
      title: link.title,
      url: link.url,
      category: link.category,
      isAffiliate: link.isAffiliate,
    });
    setFieldErrors({});
    setFormSummary("");
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft(emptyDraft);
    setFieldErrors({});
    setFormSummary("");
  }

  async function saveDraft(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    const problems = fieldProblems(draft);
    if (problems.title || problems.url) {
      setFieldErrors(problems);
      setFormSummary("Fix the highlighted fields and try again.");
      queueMicrotask(() => summaryRef.current?.focus());
      return;
    }
    setFieldErrors({});
    setFormSummary("");
    setAdminError("");
    setIsSubmitting(true);
    try {
      if (editingId) {
        const response = await fetch(`/api/admin/links/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        });
        const data = await readJson<{ link?: LinkRow; error?: string }>(response);
        if (response.status === 401 || response.status === 403) {
          setFormSummary(data.error ?? "Sign in as the app owner to save this link.");
          queueMicrotask(() => summaryRef.current?.focus());
          return;
        }
        if (!response.ok || !data.link) {
          setFormSummary(data.error ?? "Could not save that tool link.");
          queueMicrotask(() => summaryRef.current?.focus());
          return;
        }
        setAdminLinks((current) => current.map((link) => (link.id === editingId ? data.link! : link)));
        setAdminNotice("Link saved");
        cancelEdit();
      } else {
        const response = await fetch("/api/admin/links", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        });
        const data = await readJson<{ link?: LinkRow; error?: string }>(response);
        if (response.status === 401 || response.status === 403) {
          setFormSummary(data.error ?? "Sign in as the app owner to add this link.");
          queueMicrotask(() => summaryRef.current?.focus());
          return;
        }
        if (!response.ok || !data.link) {
          setFormSummary(data.error ?? "Could not add that tool link.");
          queueMicrotask(() => summaryRef.current?.focus());
          return;
        }
        setAdminLinks((current) => [...current, data.link!]);
        setAdminNotice("Link added");
        setDraft(emptyDraft);
      }
      await refreshPublic();
    } catch {
      setFormSummary("Could not save that tool link. Try again.");
      queueMicrotask(() => summaryRef.current?.focus());
    } finally {
      setIsSubmitting(false);
    }
  }

  async function toggleActive(link: LinkRow) {
    if (busyLinkId) return;
    setAdminError("");
    setBusyLinkId(link.id);
    try {
      const response = await fetch(`/api/admin/links/${link.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !link.active }),
      });
      const data = await readJson<{ link?: LinkRow; error?: string }>(response);
      if (!response.ok || !data.link) {
        setAdminError(data.error ?? "Could not update that tool link.");
        return;
      }
      setAdminLinks((current) => current.map((row) => (row.id === link.id ? data.link! : row)));
      setAdminNotice(data.link.active ? "Link shown" : "Link hidden");
      await refreshPublic();
    } catch {
      setAdminError("Could not update that tool link. Try again.");
    } finally {
      setBusyLinkId(null);
    }
  }

  async function removeLink(link: LinkRow) {
    if (busyLinkId) return;
    setAdminError("");
    setBusyLinkId(link.id);
    try {
      const response = await fetch(`/api/admin/links/${link.id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await readJson<{ error?: string }>(response);
        setAdminError(data.error ?? "Could not delete that tool link.");
        return;
      }
      setAdminLinks((current) => current.filter((row) => row.id !== link.id));
      if (editingId === link.id) cancelEdit();
      setAdminNotice("Link deleted");
      await refreshPublic();
    } catch {
      setAdminError("Could not delete that tool link. Try again.");
    } finally {
      setBusyLinkId(null);
    }
  }

  async function runRerank() {
    if (reranking) return;
    setAdminError("");
    setReranking(true);
    try {
      const response = await fetch("/api/admin/rerank", { method: "POST" });
      const data = await readJson<{ links?: LinkRow[]; error?: string }>(response);
      if (!response.ok || !data.links) {
        setAdminError(data.error ?? "Could not re-rank the tool links.");
        return;
      }
      setAdminLinks(data.links);
      setAdminNotice("Links re-ranked");
      await refreshPublic();
    } catch {
      setAdminError("Could not re-rank the tool links. Try again.");
    } finally {
      setReranking(false);
    }
  }

  async function refreshPublic() {
    try {
      const response = await fetch("/api/links");
      if (!response.ok) return;
      const data = await readJson<{ links: LinkRow[] }>(response);
      setLinks(data.links);
    } catch {
      // Public list stays as last loaded if refresh fails.
    }
  }

  if (adminOpen) {
    return (
      <main className="page admin-page">
        <header className="admin-head">
          <h1>Creator admin demo</h1>
          <p>Only the signed-in owner can change this list. Sample tap counts are shown.</p>
          <div className="admin-actions">
            <button
              type="button"
              className="btn btn-amber"
              onClick={() => void runRerank()}
              disabled={reranking}
              aria-busy={reranking}
            >
              {reranking ? "Re-ranking…" : "Re-rank now"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setAdminOpen(false)}
              aria-expanded={true}
            >
              Back to page
            </button>
          </div>
        </header>

        {adminError ? (
          <p className="form-error" role="alert">
            {adminError}
          </p>
        ) : null}
        {adminNotice ? (
          <p className="form-notice" role="status">
            {adminNotice}
          </p>
        ) : null}

        <form className="admin-form" onSubmit={(event) => void saveDraft(event)} noValidate>
          <h2>{editingId ? "Edit link" : "Add link"}</h2>
          {formSummary ? (
            <div className="form-error" role="alert" tabIndex={-1} ref={summaryRef}>
              {formSummary}
              {fieldErrors.title || fieldErrors.url ? (
                <ul>
                  {fieldErrors.title ? <li>{fieldErrors.title}</li> : null}
                  {fieldErrors.url ? <li>{fieldErrors.url}</li> : null}
                </ul>
              ) : null}
            </div>
          ) : null}
          <label htmlFor={titleId}>
            Title
            <input
              id={titleId}
              value={draft.title}
              onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
              autoComplete="off"
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? titleErrorId : undefined}
            />
          </label>
          {fieldErrors.title ? (
            <p className="field-error" id={titleErrorId}>
              {fieldErrors.title}
            </p>
          ) : null}
          <label htmlFor={urlId}>
            URL
            <input
              id={urlId}
              value={draft.url}
              onChange={(event) => setDraft((current) => ({ ...current, url: event.target.value }))}
              autoComplete="off"
              inputMode="url"
              aria-invalid={Boolean(fieldErrors.url)}
              aria-describedby={fieldErrors.url ? urlErrorId : undefined}
            />
          </label>
          {fieldErrors.url ? (
            <p className="field-error" id={urlErrorId}>
              {fieldErrors.url}
            </p>
          ) : null}
          <label htmlFor={categoryId}>
            Category
            <select
              id={categoryId}
              value={draft.category}
              onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}
            >
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="check-row" htmlFor={affiliateId}>
            <input
              id={affiliateId}
              type="checkbox"
              checked={draft.isAffiliate}
              onChange={(event) =>
                setDraft((current) => ({ ...current, isAffiliate: event.target.checked }))
              }
            />
            Affiliate link
          </label>
          <div className="admin-actions">
            <button
              type="submit"
              className="btn btn-amber"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? "Saving…" : editingId ? "Save link" : "Add link"}
            </button>
            {editingId ? (
              <button type="button" className="btn" onClick={cancelEdit} disabled={isSubmitting}>
                Cancel editing
              </button>
            ) : null}
          </div>
        </form>

        <section className="admin-list" aria-label="Admin tool links">
          {adminLinks.map((link) => (
            <article key={link.id} className="admin-row">
              <div>
                <h3>{link.title}</h3>
                <p className="admin-meta">
                  <span>{formatTaps(link.clicks)}</span>
                  <span>{link.category}</span>
                  {link.active ? null : <span>Hidden</span>}
                  {link.isAffiliate ? <span>Affiliate link</span> : null}
                </p>
                <p className="admin-url">{link.url}</p>
              </div>
              <div className="admin-row-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => startEdit(link)}
                  disabled={busyLinkId === link.id}
                >
                  Edit link
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => void toggleActive(link)}
                  disabled={busyLinkId === link.id}
                  aria-busy={busyLinkId === link.id}
                >
                  {busyLinkId === link.id
                    ? link.active
                      ? "Hiding…"
                      : "Showing…"
                    : link.active
                      ? "Hide link"
                      : "Show link"}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => void removeLink(link)}
                  disabled={busyLinkId === link.id}
                  aria-busy={busyLinkId === link.id}
                >
                  {busyLinkId === link.id ? "Deleting…" : "Delete link"}
                </button>
              </div>
            </article>
          ))}
        </section>
      </main>
    );
  }

  return (
    <main className="page">
      <header className="hero">
        <h1>{creator.name}</h1>
        <p className="bio">{creator.bio}</p>
        <p className="preview-note">
          Interactive preview built for Gearheadbryan — sample tap counts shown, not live Linktree
          analytics.
        </p>
      </header>

      <section className="featured" aria-label="Merch, support, and Jobber">
        <a
          className="featured-merch"
          href={featuredLinks[0].url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="featured-title">{featuredLinks[0].title}</span>
          <span className="featured-sub">{featuredLinks[0].subtitle}</span>
          <span className="btn btn-amber">Open merch store</span>
        </a>
        <div className="featured-pair">
          <a
            className="featured-support"
            href={featuredLinks[1].url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="featured-title">{featuredLinks[1].title}</span>
            <span className="featured-sub">{featuredLinks[1].subtitle}</span>
            <span className="text-action">Support on Ko-fi</span>
          </a>
          <a
            className="featured-jobber"
            href={featuredLinks[2].url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="featured-title">{featuredLinks[2].title}</span>
            <span className="featured-sub">{featuredLinks[2].subtitle}</span>
            <span className="text-action">Join Jobber offer</span>
          </a>
        </div>
      </section>

      <section className="catalog" aria-label="Tool catalog">
        <div className="catalog-head">
          <h2>Shop tools from the videos</h2>
          <p>Search the list, then open a tool. Sample tap counts can reorder the list.</p>
        </div>

        <div className="controls">
          <label className="search-label">
            Search tools
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Milwaukee, VIM, Olight, scanner"
            />
          </label>

          <div className="sort-row" role="group" aria-label="Sort order">
            <button
              type="button"
              className={sortMode === "tapped" ? "btn btn-amber" : "btn"}
              onClick={() => setSortMode("tapped")}
              aria-pressed={sortMode === "tapped"}
            >
              Most tapped
            </button>
            <button
              type="button"
              className={sortMode === "curated" ? "btn btn-amber" : "btn"}
              onClick={() => setSortMode("curated")}
              aria-pressed={sortMode === "curated"}
            >
              Curated order
            </button>
          </div>

          <div className="category-row" role="group" aria-label="Category filter">
            {["All", ...CATEGORIES].map((item) => (
              <button
                key={item}
                type="button"
                className={category === item ? "filter-btn is-on" : "filter-btn"}
                onClick={() => setCategory(item)}
                aria-pressed={category === item}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {loading ? <p className="status-line">Loading tool links.</p> : null}
        {loadError ? (
          <p className="form-error" role="alert">
            {loadError}
          </p>
        ) : null}

        {!loading && !loadError && visibleLinks.length === 0 ? (
          <div className="empty-state">
            <p>No tools match that search or category. Reset the filters or pick a category.</p>
            <button type="button" className="btn btn-amber" onClick={resetFilters}>
              Reset filters
            </button>
            <div className="suggest-row" role="group" aria-label="Suggested categories">
              {CATEGORIES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="filter-btn"
                  onClick={() => {
                    setQuery("");
                    setCategory(item);
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ul className="tool-list">
            {visibleLinks.map((link) => (
              <li key={link.id}>
                <a
                  className={hotIds.has(link.id) ? "tool-row is-hot" : "tool-row"}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => recordTap(link.id)}
                >
                  <span className="tool-copy">
                    <span className="tool-title">{link.title}</span>
                    <span className="tool-meta">
                      <span>{link.category}</span>
                      {link.isAffiliate ? <span>Affiliate link</span> : null}
                    </span>
                  </span>
                  <span className="tool-taps">{formatTaps(link.clicks)}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="close">
        <h2>Collabs and other channels</h2>
        <p>Email Gearheadbryan for collabs and business inquiries.</p>
        <a className="btn btn-amber" href={`mailto:${creator.email}`}>
          Email for collabs
        </a>
        <nav className="socials" aria-label="Social links">
          {socials.map((item) => (
            <a key={item.platform} href={item.url} target="_blank" rel="noopener noreferrer">
              {item.platform}
            </a>
          ))}
        </nav>
        {canAdmin ? (
          <button
            type="button"
            className="btn admin-entry"
            onClick={() => void openAdmin()}
            aria-expanded={adminOpen}
          >
            Creator admin demo
          </button>
        ) : null}
      </footer>
    </main>
  );
}
