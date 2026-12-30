import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";

import { RouteError } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { adminStatsQuery } from "@/lib/admin-queries";
import { formatGNF } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(adminStatsQuery),
  head: () => ({
    meta: [
      { title: "Tableau de bord — Documenthèque" },
      { name: "description", content: "Tableau de bord privé de l'administrateur de Documenthèque." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Tableau de bord — Documenthèque" },
      { property: "og:description", content: "Tableau de bord privé de l'administrateur de Documenthèque." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
  errorComponent: RouteError,
  notFoundComponent: () => <p>Page introuvable.</p>,
});

function Dashboard() {
  const { data: s } = useSuspenseQuery(adminStatsQuery);
  const cards = [
    { label: "Documents", value: String(s.documents), hint: `dont ${s.published} publié${s.published > 1 ? "s" : ""}` },
    { label: "Commandes", value: String(s.orders), hint: "toutes les commandes reçues" },
    { label: "En attente de paiement", value: String(s.pending), hint: "aucune preuve reçue pour l'instant" },
    { label: "Paiements à vérifier", value: String(s.toVerify), hint: "preuve reçue, à contrôler dans Orange Money" },
    { label: "Ventes validées", value: String(s.sales), hint: "paiements confirmés par vous" },
    { label: "Chiffre d'affaires", value: formatGNF(s.revenue), hint: "total des ventes validées" },
  ];

  return (
    <>
      <h1 className="text-3xl font-extrabold">Tableau de bord</h1>
      <p className="mt-1 text-muted-foreground">Vue d'ensemble de votre bibliothèque.</p>
      {s.missingFiles > 0 ? (
        <div role="status" className="mt-5 flex gap-3 rounded-xl border border-brand bg-brand-soft p-4 text-sm">
          <AlertTriangle className="size-5 shrink-0 text-brand" aria-hidden="true" />
          <p>
            <strong>
              {s.missingFiles} document{s.missingFiles > 1 ? "s" : ""} publié{s.missingFiles > 1 ? "s" : ""} sans fichier PDF.
            </strong>{" "}
            Ils ne pourront pas être livrés tant que le fichier n'aura pas été ajouté.
          </p>
        </div>
      ) : null}
      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border bg-card p-4">
            <dt className="text-sm font-medium text-muted-foreground">{c.label}</dt>
            <dd className="mt-1 font-display text-2xl font-extrabold md:text-3xl">{c.value}</dd>
            <p className="mt-1 text-xs text-muted-foreground">{c.hint}</p>
          </div>
        ))}
      </dl>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild variant="brand" size="lg">
          <Link to="/admin/commandes" search={{ statut: "a_verifier" }}>
            Voir les paiements à vérifier
          </Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link to="/admin/documents">Gérer les documents</Link>
        </Button>
      </div>
    </>
  );
}