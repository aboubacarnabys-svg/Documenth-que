import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { BookOpen, Search } from "lucide-react";

import hero from "@/assets/hero-eleve.webp.asset.json";
import { DocumentCard } from "@/components/document-card";
import { PaymentWarning } from "@/components/payment-warning";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { SiteLayout } from "@/components/site-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { homeQuery, siteQuery } from "@/lib/queries";

const TITLE = "Documenthèque — La bibliothèque à portée de clic";
const DESC =
  "Programmes scolaires, cours, sujets d'examens, corrigés et lectures pour les élèves, étudiants, enseignants et parents en Guinée.";

export const Route = createFileRoute("/")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(siteQuery),
      context.queryClient.ensureQueryData(homeQuery),
    ]),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const STEPS = [
  "Choisissez un document et cliquez sur « Commander sur WhatsApp ».",
  "Recevez sur WhatsApp les instructions de dépôt Orange Money.",
  "Envoyez la référence de la transaction et la capture du reçu.",
  "Après vérification de l'encaissement, recevez votre lien de téléchargement.",
];

function Index() {
  const { data: site } = useSuspenseQuery(siteQuery);
  const { data: home } = useSuspenseQuery(homeQuery);
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const matieres = site.categories.filter((c) => c.kind === "matiere");
  const types = site.categories.filter((c) => c.kind === "type");

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const value = q.trim();
    void navigate({ to: "/catalogue", search: value ? { q: value } : {} });
  }

  return (
    <SiteLayout>
      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 md:grid-cols-2 md:py-16">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-brand">
              Bibliothèque numérique en Guinée
            </p>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight md:text-5xl">
              La bibliothèque à portée de clic.
            </h1>
            <p className="mt-4 max-w-md text-lg text-primary-foreground/85">
              Programmes scolaires, cours, sujets d'examens, corrigés et lectures, à commander
              simplement par WhatsApp.
            </p>
            <form onSubmit={onSearch} action="/catalogue" method="get" role="search" className="mt-6 flex max-w-md gap-2">
              <label htmlFor="recherche" className="sr-only">
                Rechercher un document
              </label>
              <Input
                id="recherche"
                name="q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Rechercher un document…"
                maxLength={100}
                className="h-12 bg-card text-base text-card-foreground"
              />
              <Button type="submit" variant="brand" className="h-12 shrink-0 px-5">
                <Search aria-hidden="true" />
                Chercher
              </Button>
            </form>
          </div>
          <img
            src={hero.url}
            alt="Élève lisant un livre sur son téléphone, entourée de livres"
            width={1000}
            height={1000}
            fetchPriority="high"
            className="mx-auto w-full max-w-sm md:max-w-md"
          />
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-4 pt-12">
        <section aria-labelledby="t-matieres">
          <h2 id="t-matieres" className="text-2xl font-bold">
            Parcourir par matière
          </h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {matieres.map((c) => (
              <Link
                key={c.id}
                to="/catalogue"
                search={{ matiere: c.id }}
                className="inline-flex items-center gap-2 rounded-full border bg-card px-4 py-2.5 font-medium hover:border-brand hover:bg-brand-soft"
              >
                <BookOpen className="size-4 text-brand" aria-hidden="true" />
                {c.name}
              </Link>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {types.map((c) => (
              <Link
                key={c.id}
                to="/catalogue"
                search={{ type: c.id }}
                className="rounded-full bg-secondary px-3 py-1.5 text-sm font-medium hover:bg-accent"
              >
                {c.name}
              </Link>
            ))}
          </div>
        </section>

        {home.featured.length > 0 ? (
          <section aria-labelledby="t-populaires">
            <h2 id="t-populaires" className="text-2xl font-bold">
              Documents populaires
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
              {home.featured.map((d) => (
                <DocumentCard key={d.id} doc={d} />
              ))}
            </div>
          </section>
        ) : null}

        {home.recent.length > 0 ? (
          <section aria-labelledby="t-recents">
            <div className="flex items-end justify-between gap-3">
              <h2 id="t-recents" className="text-2xl font-bold">
                Ajouts récents
              </h2>
              <Link to="/catalogue" className="font-semibold text-primary underline">
                Tout le catalogue
              </Link>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {home.recent.map((d) => (
                <DocumentCard key={d.id} doc={d} />
              ))}
            </div>
          </section>
        ) : null}

        <section aria-labelledby="t-etapes" className="rounded-2xl bg-secondary p-6 md:p-8">
          <h2 id="t-etapes" className="text-2xl font-bold">
            Comment ça marche
          </h2>
          <ol className="mt-5 grid gap-4 md:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s} className="rounded-xl bg-card p-4">
                <span className="flex size-9 items-center justify-center rounded-full bg-brand font-bold text-brand-foreground">
                  {i + 1}
                </span>
                <p className="mt-3 text-sm">{s}</p>
              </li>
            ))}
          </ol>
          <PaymentWarning className="mt-5" />
          <Button asChild className="mt-5">
            <Link to="/comment-payer">Voir le détail du paiement</Link>
          </Button>
        </section>
      </div>
    </SiteLayout>
  );
}