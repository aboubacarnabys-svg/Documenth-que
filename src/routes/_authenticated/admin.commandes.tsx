import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clipboard, FileImage, FileText, Link2, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { RouteError } from "@/components/route-states";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { adminOrdersQuery, createDownloadLink, deleteDownloadLink, orderDetailQuery, proofUrl, rejectOrder, validateOrder, type AdminOrder } from "@/lib/admin-orders";
import { ORDER_STATUS_LABELS, formatDate, formatGNF, formatPhone, type OrderStatus } from "@/lib/format";

const DESC = "Gestion privée des commandes, preuves de paiement et liens de Documenthèque.";
const STATUSES: { value: OrderStatus; label: string }[] = [
  { value: "a_verifier", label: "À vérifier" },
  { value: "en_attente", label: "En attente" },
  { value: "paye", label: "Payé / validé" },
  { value: "livre", label: "Livré" },
  { value: "rejete", label: "Rejeté" },
];
const isStatus = (value: unknown): value is OrderStatus => STATUSES.some((item) => item.value === value);

export const Route = createFileRoute("/_authenticated/admin/commandes")({
  validateSearch: (search: Record<string, unknown>): { statut?: OrderStatus; page?: number } => {
    const out: { statut?: OrderStatus; page?: number } = {};
    const statut = search["statut"];
    if (isStatus(statut)) out.statut = statut;
    const page = Number(search["page"]);
    if (Number.isInteger(page) && page > 1) out.page = page;
    return out;
  },
  loaderDeps: ({ search }) => ({ statut: search.statut, page: search.page }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(adminOrdersQuery({ statut: deps.statut ?? null, q: "", page: deps.page ?? 1 })),
  head: () => ({ meta: [
    { title: "Commandes — Administration Documenthèque" },
    { name: "description", content: DESC },
    { name: "robots", content: "noindex" },
  ] }),
  component: OrdersPage,
  errorComponent: RouteError,
});

function OrdersPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/admin/commandes" });
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const [confirm, setConfirm] = useState<"validate" | "reject" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const filters = { statut: search.statut ?? null, q: query, page: search.page ?? 1 };
  const orders = useQuery({ ...adminOrdersQuery(filters), placeholderData: keepPreviousData });
  const detail = useQuery({ ...orderDetailQuery(selected?.id ?? "", selected?.documentId ?? null), enabled: selected !== null });
  const totalPages = Math.max(1, Math.ceil((orders.data?.total ?? 0) / 20));

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["admin"] });
  }
  async function approve() {
    if (!selected) return;
    setBusy(true);
    try {
      const result = await validateOrder(selected.id);
      toast.success(result.linkCreated ? "Paiement validé. Le lien privé est prêt." : "Paiement validé. Ajoutez le PDF pour pouvoir créer le lien.");
      setConfirm(null);
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "La commande n'a pas pu être validée.");
    } finally { setBusy(false); }
  }
  async function refuse() {
    if (!selected) return;
    setBusy(true);
    try {
      await rejectOrder(selected.id, note);
      toast.success("Commande refusée.");
      setConfirm(null);
      setNote("");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "La commande n'a pas pu être refusée.");
    } finally { setBusy(false); }
  }
  async function makeLink() {
    if (!selected) return;
    setBusy(true);
    try {
      await createDownloadLink(selected.id);
      toast.success("Nouveau lien privé créé.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Le lien n'a pas pu être créé.");
    } finally { setBusy(false); }
  }
  async function revokeLink(id: string) {
    setBusy(true);
    try {
      await deleteDownloadLink(id);
      toast.success("Lien désactivé.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Le lien n'a pas pu être désactivé.");
    } finally { setBusy(false); }
  }
  async function openProof(path: string) {
    try {
      const url = await proofUrl(path);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "La capture ne peut pas être ouverte.");
    }
  }
  async function copyLink(token: string) {
    try {
      await navigator.clipboard.writeText(window.location.origin + "/telechargement/" + token);
      toast.success("Lien copié. Il est personnel et temporaire.");
    } catch {
      toast.error("Copie impossible. Ouvrez le lien puis copiez l'adresse du navigateur.");
    }
  }

  return <>
    <h1 className="text-3xl font-extrabold">Commandes</h1>
    <p className="mt-1 text-muted-foreground">Consultez les preuves et vérifiez l'encaissement réel dans Orange Money avant toute validation.</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="grid gap-1.5"><Label htmlFor="recherche-commandes">Rechercher un numéro, un nom ou un téléphone</Label><div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" aria-hidden="true" /><Input id="recherche-commandes" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="DOC-ABC123 ou nom" className="h-11 bg-card pl-9" /></div></div>
      <div className="grid gap-1.5"><Label htmlFor="filtre-statut">Statut</Label><Select value={search.statut ?? "toutes"} onValueChange={(value) => void navigate({ search: () => (isStatus(value) ? { statut: value } : {}) })}><SelectTrigger id="filtre-statut" className="h-11 bg-card"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="toutes">Tous les statuts</SelectItem>{STATUSES.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>
    </div>
    <p className="mt-4 text-sm text-muted-foreground">{orders.data?.total ?? 0} commande{(orders.data?.total ?? 0) === 1 ? "" : "s"}</p>
    {orders.isError ? <p role="alert" className="mt-4 rounded-lg border p-4">Impossible de charger les commandes. Actualisez la page.</p> : null}
    {!orders.isPending && orders.data?.items.length === 0 ? <p className="mt-4 rounded-xl border border-dashed bg-card p-6 text-center text-muted-foreground">Aucune commande pour ce filtre.</p> : null}
    <ul className="mt-4 grid gap-3">{orders.data?.items.map((order) => <li key={order.id} className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{order.orderNumber}</h2><Badge variant={order.status === "a_verifier" ? "default" : order.status === "rejete" ? "destructive" : "secondary"}>{ORDER_STATUS_LABELS[order.status]}</Badge></div><p className="mt-1 font-medium">{order.documentTitle}</p><p className="text-sm text-muted-foreground">{order.customerName} · {formatPhone(order.customerPhone)}</p><p className="mt-1 text-xs text-muted-foreground">Reçue le {formatDate(order.createdAt)}</p></div><div className="text-right"><p className="font-display text-lg font-extrabold">{formatGNF(order.amountGnf)}</p><Button className="mt-2" variant="outline" size="sm" onClick={() => setSelected(order)}>Voir le détail</Button></div></div>
    </li>)}</ul>
    <div className="mt-5 flex items-center justify-between"><Button variant="outline" disabled={(search.page ?? 1) <= 1} onClick={() => void navigate({ search: (previous) => ({ ...previous, page: Math.max(1, (search.page ?? 1) - 1) }) })}>Précédent</Button><span className="text-sm text-muted-foreground">Page {search.page ?? 1} sur {totalPages}</span><Button variant="outline" disabled={(search.page ?? 1) >= totalPages} onClick={() => void navigate({ search: (previous) => ({ ...previous, page: (search.page ?? 1) + 1 }) })}>Suivant</Button></div>

    <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) setSelected(null); }}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Commande {selected?.orderNumber}</DialogTitle><DialogDescription>Détail privé accessible uniquement à l'administrateur.</DialogDescription></DialogHeader>
      {selected ? <div className="grid gap-5">
        <dl className="grid gap-2 rounded-lg bg-secondary p-4 text-sm sm:grid-cols-2"><div><dt className="text-muted-foreground">Client</dt><dd className="font-medium">{selected.customerName}</dd></div><div><dt className="text-muted-foreground">Téléphone</dt><dd className="font-medium">{formatPhone(selected.customerPhone)}</dd></div><div><dt className="text-muted-foreground">Document</dt><dd className="font-medium">{selected.documentTitle}</dd></div><div><dt className="text-muted-foreground">Montant attendu</dt><dd className="font-medium">{formatGNF(selected.amountGnf)}</dd></div><div><dt className="text-muted-foreground">Statut</dt><dd>{ORDER_STATUS_LABELS[selected.status]}</dd></div><div><dt className="text-muted-foreground">Créée le</dt><dd>{formatDate(selected.createdAt)}</dd></div></dl>
        <section><h3 className="font-bold">Preuves de paiement</h3>{detail.isPending ? <p className="mt-2 text-sm text-muted-foreground">Chargement…</p> : !detail.data?.proofs.length ? <p className="mt-2 text-sm text-muted-foreground">Aucune preuve envoyée.</p> : <ul className="mt-2 grid gap-2">{detail.data.proofs.map((proof) => <li key={proof.id} className="rounded-lg border p-3 text-sm"><p><strong>Montant déclaré :</strong> {formatGNF(proof.declaredAmountGnf)}</p><p className="break-all"><strong>Référence Orange Money :</strong> {proof.reference}</p><p className="text-muted-foreground">Reçue le {formatDate(proof.createdAt)}</p>{proof.proofPath ? <Button className="mt-2" variant="outline" size="sm" onClick={() => void openProof(proof.proofPath ?? "")}><FileImage className="mr-2 size-4" aria-hidden="true" />Ouvrir la capture privée</Button> : null}</li>)}</ul>}</section>
        <section><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Liens de téléchargement</h3>{detail.data?.hasFile && (selected.status === "paye" || selected.status === "livre") ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void makeLink()}><Link2 className="mr-2 size-4" aria-hidden="true" />Créer un nouveau lien</Button> : null}</div>{!detail.data?.hasFile ? <p className="mt-2 text-sm text-muted-foreground">Aucun PDF n'est associé à cette commande.</p> : !detail.data?.links.length ? <p className="mt-2 text-sm text-muted-foreground">Aucun lien actif.</p> : <ul className="mt-2 grid gap-2">{detail.data.links.map((link) => <li key={link.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"><div><p className="font-medium">Expire le {formatDate(link.expiresAt)}</p><p className="text-muted-foreground">{link.downloadCount} téléchargement(s) sur {link.maxDownloads}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => void copyLink(link.token)}><Clipboard className="mr-1 size-4" aria-hidden="true" />Copier</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void revokeLink(link.id)}>Désactiver</Button></div></li>)}</ul>}</section>
        {selected.status === "paye" ? <p className="text-sm text-muted-foreground">Le statut « livré » est appliqué automatiquement au premier téléchargement autorisé.</p> : null}
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">{selected.status !== "paye" && selected.status !== "livre" ? <><Button variant="outline" disabled={busy} onClick={() => setConfirm("reject")}>Refuser la commande</Button><Button variant="brand" disabled={busy} onClick={() => setConfirm("validate")}><ShieldCheck className="mr-2 size-4" aria-hidden="true" />Confirmer le paiement</Button></> : <Badge variant="secondary"><FileText className="mr-1 size-3.5" aria-hidden="true" />Paiement validé</Badge>}</div>
      </div> : null}
    </DialogContent></Dialog>
    <AlertDialog open={confirm !== null} onOpenChange={(open) => { if (!open) setConfirm(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirm === "validate" ? "Confirmer l'encaissement ?" : "Refuser cette commande ?"}</AlertDialogTitle><AlertDialogDescription>{confirm === "validate" ? "Validez uniquement après avoir vérifié l'encaissement réel dans le compte Orange Money. Une capture ou une référence seule ne prouve pas le paiement." : "Le client devra contacter Documenthèque pour corriger sa preuve ou sa commande."}</AlertDialogDescription></AlertDialogHeader>{confirm === "reject" ? <div className="grid gap-1.5"><Label htmlFor="note-refus">Motif interne (facultatif)</Label><Textarea id="note-refus" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} /></div> : null}<AlertDialogFooter><AlertDialogCancel disabled={busy}>Annuler</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); if (confirm === "validate") void approve(); else void refuse(); }}>{busy ? "Enregistrement…" : confirm === "validate" ? "Paiement reçu" : "Refuser"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}