import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { DocumentCard } from "@/components/document-card";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { SiteLayout } from "@/components/site-layout";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { catalogQuery, siteQuery, type CatalogSearch } from "@/lib/queries";

const UUID = /^[0-9a-f-]{36}$/i;

export const Route = createFileRoute("/catalogue")({
  validateSearch: (s: Record<string, unknown>): CatalogSearch => {
    const out: CatalogSearch = {};
    const raw = s["q"];
    const q = typeof raw === "string" || typeof raw === "number" ? String(raw).trim().slice(0, 100) : "";
    if (q) out.q = q;
    for (const k of ["matiere", "type", "niveau"] as const) {
      const v = s[k];
      if (typeof v === "string" && UUID.test(v)) out[k] = v;
    }
    const p = Number(s["page"]);
    if (Number.isInteger(p) && p > 1 && p <= 500) out.page = p;
    return out;
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(siteQuery),
      context.queryClient.ensureQueryData(catalogQuery(deps)),
    ]),
  head: () => ({
    meta: [
      { title: "Catalogue — Documenthèque" },
      { name: "description", content: "Tous les documents de Documenthèque, filtrables par matière, type et niveau scolaire." },
      { property: "og:title", content: "Catalogue — Documenthèque" },
      { property: "og:description", content: "Tous les documents de Documenthèque, filtrables par matière, type et niveau scolaire." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Catalogue,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const FILTERS = [
  { key: "matiere", kind: "matiere", label: "Matière", all: "Toutes les matières" },
  { key: "type", kind: "type", label: "Type de document", all: "Tous les types" },
  { key: "niveau", kind: "niveau", label: "Niveau scolaire", all: "Tous les niveaux" },
] as const;

function Catalogue() {
  const hydrated = useHydrated();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: site } = useSuspenseQuery(siteQuery);
  const { data } = useSuspenseQuery(catalogQuery(search));
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));

  function update(patch: (next: CatalogSearch) => void) {
    void navigate({
      to: ".",
      search: (prev) => {
        const next: CatalogSearch = { ...prev };
        delete next.page;
        patch(next);
        return next;
      },
    });
  }

  return (
    <SiteLayout>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-3xl font-extrabold">Catalogue</h1>
        <form
          role="search"
          className="mt-5 grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            const v = String(new FormData(e.currentTarget).get("q") ?? "").trim();
            update((n) => {
              if (v) n.q = v;
              else delete n.q;
            });
          }}
        >
          <div className="grid gap-1">
            <label htmlFor="q" className="text-sm font-medium">
              Recherche
            </label>
            <input
              id="q"
              name="q"
              key={search.q ?? ""}
              defaultValue={search.q ?? ""}
              maxLength={100}
              placeholder="Titre, mot-clé…"
              className="h-10 rounded-md border border-input bg-background px-3 text-base"
            />
          </div>
          {FILTERS.map((f) => (
            <div key={f.key} className="grid gap-1">
              <span id={`l-${f.key}`} className="text-sm font-medium">
                {f.label}
              </span>
              <Select
                disabled={!hydrated}
                value={search[f.key] ?? "tous"}
                onValueChange={(v) =>
                  update((n) => {
                    if (v === "tous") delete n[f.key];
                    else n[f.key] = v;
                  })
                }
              >
                <SelectTrigger aria-labelledby={`l-${f.key}`} className="h-10">
                  <SelectValue>
                    {site.categories.find((c) => c.id === search[f.key])?.name ?? f.all}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tous">{f.all}</SelectItem>
                  {site.categories
                    .filter((c) => c.kind === f.kind)
                    .map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </form>

        <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">
          {data.total} document{data.total > 1 ? "s" : ""} trouvé{data.total > 1 ? "s" : ""}
        </p>
        {data.items.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed p-10 text-center">
            <p className="font-semibold">Aucun document ne correspond à votre recherche.</p>
            <Button asChild variant="outline" className="mt-4">
              <Link to="/catalogue">Effacer les filtres</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {data.items.map((d) => (
              <DocumentCard key={d.id} doc={d} />
            ))}
          </div>
        )}
        {pages > 1 ? (
          <div className="mt-8 flex items-center justify-center gap-3">
            <Button
              variant="outline"
              disabled={data.page <= 1}
              onClick={() =>
                void navigate({ to: ".", search: (p) => ({ ...p, page: data.page - 1 }) })
              }
            >
              Précédent
            </Button>
            <span className="text-sm">
              Page {data.page} / {pages}
            </span>
            <Button
              variant="outline"
              disabled={data.page >= pages}
              onClick={() =>
                void navigate({ to: ".", search: (p) => ({ ...p, page: data.page + 1 }) })
              }
            >
              Suivant
            </Button>
          </div>
        ) : null}
      </div>
    </SiteLayout>
  );
}