import { useState, type FormEvent } from "react";
import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2 } from "lucide-react";

import { PaymentWarning } from "@/components/payment-warning";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { SiteLayout } from "@/components/site-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizePhone, PROOF_MAX_BYTES, PROOF_MIME_TYPES } from "@/lib/format";
import { submitPaymentProof } from "@/lib/orders.functions";
import { siteQuery } from "@/lib/queries";

const DESC = "Envoyez votre numéro de commande, le montant, la référence et la capture de votre dépôt Orange Money.";

export const Route = createFileRoute("/preuve-de-paiement")({
  validateSearch: (s: Record<string, unknown>): { commande?: string } => {
    const v = s["commande"];
    return typeof v === "string" && /^DOC-[A-Z0-9]{6}$/i.test(v) ? { commande: v.toUpperCase() } : {};
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(siteQuery),
  head: () => ({
    meta: [
      { title: "Envoyer une preuve de paiement — Documenthèque" },
      { name: "description", content: DESC },
      { property: "og:title", content: "Envoyer une preuve de paiement — Documenthèque" },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProofPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function ProofPage() {
  const { commande } = Route.useSearch();
  const hydrated = useHydrated();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const submit = useServerFn(submitPaymentProof);
  const mutation = useMutation({
    mutationFn: (fd: FormData) => submit({ data: fd }),
    onSuccess: (res) => (res.ok ? setSent(res.orderNumber) : setError(res.error)),
    onError: () => setError("L'envoi a échoué. Vérifiez les informations et votre connexion."),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const order = String(fd.get("orderNumber") ?? "").trim().toUpperCase();
    const phone = normalizePhone(String(fd.get("customerPhone") ?? ""));
    const amount = Number(String(fd.get("amountGnf") ?? "").replace(/\s/g, ""));
    const reference = String(fd.get("reference") ?? "").trim();
    const file = fd.get("file");
    if (!/^DOC-[A-Z0-9]{6}$/.test(order)) return setError("Le numéro de commande ressemble à DOC-ABC123.");
    if (phone.length < 8 || phone.length > 15) return setError("Indiquez le numéro de téléphone utilisé lors de la commande.");
    if (!Number.isInteger(amount) || amount < 1) return setError("Indiquez le montant déposé en GNF.");
    if (reference.length < 3) return setError("Indiquez la référence de la transaction.");
    if (file instanceof File && file.size > 0) {
      if (!(PROOF_MIME_TYPES as readonly string[]).includes(file.type)) return setError("La capture doit être une image JPG, PNG ou WebP.");
      if (file.size > PROOF_MAX_BYTES) return setError("L'image dépasse 5 Mo.");
    }
    fd.set("orderNumber", order);
    fd.set("amountGnf", String(amount));
    mutation.mutate(fd);
  }

  return (
    <SiteLayout>
      <div className="mx-auto max-w-xl px-4 py-8">
        <h1 className="text-3xl font-extrabold">Envoyer une preuve de paiement</h1>
        <PaymentWarning className="mt-4" />
        {sent ? (
          <div className="mt-6 rounded-xl border bg-success-soft p-6 text-center" role="status">
            <CheckCircle2 className="mx-auto size-10 text-success" aria-hidden="true" />
            <h2 className="mt-2 text-xl font-bold">Preuve reçue pour la commande {sent}</h2>
            <p className="mt-2 text-sm">
              Votre paiement est maintenant « à vérifier ». Vous serez contacté sur WhatsApp dès que
              l'encaissement aura été confirmé.
            </p>
          </div>
        ) : (
          <form onSubmit={onSubmit} method="post" className="mt-6 grid gap-4 rounded-xl border bg-card p-5" noValidate>
            <div className="grid gap-1.5">
              <Label htmlFor="orderNumber">Numéro de commande</Label>
              <Input id="orderNumber" name="orderNumber" defaultValue={commande ?? ""} placeholder="DOC-ABC123" maxLength={10} className="h-11 uppercase" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="customerPhone">Téléphone utilisé lors de la commande</Label>
              <Input id="customerPhone" name="customerPhone" type="tel" inputMode="tel" placeholder="620 00 00 00" maxLength={30} className="h-11" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="amountGnf">Montant déposé (GNF)</Label>
              <Input id="amountGnf" name="amountGnf" inputMode="numeric" placeholder="40000" maxLength={12} className="h-11" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="reference">Référence de la transaction Orange Money</Label>
              <Input id="reference" name="reference" maxLength={60} className="h-11" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="file">Capture du reçu (JPG, PNG ou WebP, 5 Mo max)</Label>
              <Input id="file" name="file" type="file" accept="image/jpeg,image/png,image/webp" className="h-11" />
              <p className="text-xs text-muted-foreground">
                Votre capture reste privée : seul l'administrateur peut la consulter.
              </p>
            </div>
            {error ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            ) : null}
            <Button type="submit" variant="brand" size="lg" className="h-12 text-base" disabled={!hydrated || mutation.isPending}>
              {mutation.isPending ? "Envoi en cours…" : "Envoyer ma preuve"}
            </Button>
          </form>
        )}
      </div>
    </SiteLayout>
  );
}