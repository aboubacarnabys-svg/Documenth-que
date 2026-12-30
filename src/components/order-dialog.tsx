import { useState, type FormEvent } from "react";
import { Link, useHydrated } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { DocumentDTO } from "@/lib/catalog.server";
import { buildOrderMessage, formatGNF, normalizePhone, whatsappUrl } from "@/lib/format";
import { createOrder } from "@/lib/orders.functions";

export function OrderDialog({ doc, whatsappNumber }: { doc: DocumentDTO; whatsappNumber: string }) {
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ orderNumber: string; title: string; amountGnf: number } | null>(
    null,
  );
  const create = useServerFn(createOrder);
  const mutation = useMutation({
    mutationFn: (input: { documentId: string; customerName: string; customerPhone: string }) =>
      create({ data: input }),
    onSuccess: (res) => {
      if (res.ok) setDone(res);
      else setError(res.error);
    },
    onError: () => setError("La commande n'a pas pu être enregistrée. Vérifiez votre connexion."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanName = name.trim();
    const digits = normalizePhone(phone);
    if (cleanName.length < 2) return setError("Indiquez votre nom.");
    if (digits.length < 8 || digits.length > 15) {
      return setError("Indiquez un numéro WhatsApp valide (ex. 620 00 00 00).");
    }
    mutation.mutate({ documentId: doc.id, customerName: cleanName, customerPhone: phone });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="brand" size="lg" className="h-12 w-full rounded-full text-base sm:w-auto" disabled={!hydrated}>
          <MessageCircle aria-hidden="true" />
          Commander sur WhatsApp
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="size-5 text-success" aria-hidden="true" />
                Commande enregistrée
              </DialogTitle>
              <DialogDescription>
                Notez votre numéro de commande, puis ouvrez WhatsApp pour recevoir les instructions
                de dépôt Orange Money.
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-xl bg-secondary p-4 text-center">
              <p className="text-sm text-muted-foreground">Votre numéro de commande</p>
              <p className="font-display text-3xl font-extrabold tracking-wider" data-testid="order-number">
                {done.orderNumber}
              </p>
              <p className="mt-1 text-sm">
                {done.title} — <strong>{formatGNF(done.amountGnf)}</strong>
              </p>
            </div>
            <Button asChild variant="brand" size="lg" className="h-12 rounded-full text-base">
              <a
                href={whatsappUrl(
                  whatsappNumber,
                  buildOrderMessage({
                    title: done.title,
                    priceGnf: done.amountGnf,
                    orderNumber: done.orderNumber,
                    customerName: name.trim(),
                  }),
                )}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle aria-hidden="true" />
                Ouvrir WhatsApp
              </a>
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Après votre dépôt,{" "}
              <Link
                to="/preuve-de-paiement"
                search={{ commande: done.orderNumber }}
                className="font-semibold text-primary underline"
              >
                envoyez votre preuve de paiement
              </Link>
              .
            </p>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Commander ce document</DialogTitle>
              <DialogDescription>
                {doc.title} — {formatGNF(doc.priceGnf)}. Indiquez vos coordonnées, puis poursuivez sur
                WhatsApp.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={onSubmit} className="grid gap-4" noValidate>
              <div className="grid gap-1.5">
                <Label htmlFor="order-name">Votre nom</Label>
                <Input
                  id="order-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  autoComplete="name"
                  className="h-11"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="order-phone">Votre numéro WhatsApp</Label>
                <Input
                  id="order-phone"
                  type="tel"
                  inputMode="tel"
                  placeholder="620 00 00 00"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={30}
                  autoComplete="tel"
                  className="h-11"
                />
              </div>
              {error ? (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {error}
                </p>
              ) : null}
              <Button type="submit" variant="brand" size="lg" className="h-12 rounded-full text-base" disabled={mutation.isPending}>
                {mutation.isPending ? "Enregistrement…" : "Valider ma commande"}
              </Button>
              <p className="text-xs text-muted-foreground">
                Aucun paiement n'est effectué sur ce site. Vous recevrez les instructions de dépôt
                sur WhatsApp.
              </p>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}