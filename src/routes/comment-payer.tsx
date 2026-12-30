import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { PaymentWarning } from "@/components/payment-warning";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { SiteLayout } from "@/components/site-layout";
import { Button } from "@/components/ui/button";
import { formatPhone } from "@/lib/format";
import { siteQuery } from "@/lib/queries";

const DESC = "Comment commander et payer un document sur Documenthèque : WhatsApp, dépôt Orange Money, vérification puis livraison.";

export const Route = createFileRoute("/comment-payer")({
  loader: ({ context }) => context.queryClient.ensureQueryData(siteQuery),
  head: () => ({
    meta: [
      { title: "Comment payer — Documenthèque" },
      { name: "description", content: DESC },
      { property: "og:title", content: "Comment payer — Documenthèque" },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CommentPayer,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function CommentPayer() {
  const { data } = useSuspenseQuery(siteQuery);
  const s = data.settings;
  const steps = [
    ["Commandez sur WhatsApp", `Sur la page du document, cliquez sur « Commander sur WhatsApp ». Vous obtenez un numéro de commande et WhatsApp s'ouvre avec un message prêt à envoyer au ${formatPhone(s.whatsappNumber)}.`],
    ["Recevez les instructions de dépôt", `Nous vous répondons sur WhatsApp avec les instructions de dépôt Orange Money (numéro de dépôt : ${s.orangeMoneyNumber}${s.orangeMoneyHolder ? `, au nom de ${s.orangeMoneyHolder}` : ""}).`],
    ["Envoyez la référence et la capture", "Après le dépôt, envoyez la référence de la transaction et la capture d'écran du reçu, sur WhatsApp ou avec le formulaire de preuve de paiement."],
    ["Attendez la vérification", "L'administrateur vérifie que l'argent est bien arrivé dans son compte Orange Money."],
    ["Recevez votre document", "Une fois le paiement validé, vous recevez un lien de téléchargement personnel et temporaire."],
  ] as const;

  return (
    <SiteLayout>
      <div className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl font-extrabold">Comment payer</h1>
        <p className="mt-2 text-muted-foreground">
          Le paiement se fait par dépôt Orange Money, vérifié à la main. Il n'y a aucun paiement
          automatique sur ce site.
        </p>
        <ol className="mt-6 space-y-3">
          {steps.map(([title, text], i) => (
            <li key={title} className="flex gap-4 rounded-xl border bg-card p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand font-bold text-brand-foreground">
                {i + 1}
              </span>
              <div>
                <h2 className="text-lg font-bold">{title}</h2>
                <p className="mt-1 text-sm">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <PaymentWarning className="mt-6" />
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild variant="brand">
            <Link to="/catalogue">Voir le catalogue</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/preuve-de-paiement">Envoyer une preuve de paiement</Link>
          </Button>
        </div>
      </div>
    </SiteLayout>
  );
}