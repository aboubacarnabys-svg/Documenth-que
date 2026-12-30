// Administrator-side order management. Runs in the browser with the signed-in administrator's
// own rights: the database refuses anyone else, and refuses a link for an unpaid order.
import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { OrderStatus } from "./format";

export const ORDERS_PAGE_SIZE = 20;
export const ORDER_STATUSES: readonly OrderStatus[] = ["a_verifier", "en_attente", "paye", "livre", "rejete"];

export type OrdersFilter = { statut: OrderStatus | null; q: string; page: number };

export type AdminOrder = {
  id: string;
  orderNumber: string;
  documentId: string | null;
  documentTitle: string;
  amountGnf: number;
  customerName: string;
  customerPhone: string;
  status: OrderStatus;
  adminNote: string;
  createdAt: string;
  validatedAt: string | null;
  deliveredAt: string | null;
};
export type AdminProof = { id: string; declaredAmountGnf: number; reference: string; proofPath: string | null; createdAt: string };
export type AdminLink = { id: string; token: string; expiresAt: string; maxDownloads: number; downloadCount: number; createdAt: string };

type OrderRow = Database["public"]["Tables"]["orders"]["Row"];
type LinkRow = Database["public"]["Tables"]["download_links"]["Row"];

const toOrder = (r: OrderRow): AdminOrder => ({
  id: r.id,
  orderNumber: r.order_number,
  documentId: r.document_id,
  documentTitle: r.document_title,
  amountGnf: r.amount_gnf,
  customerName: r.customer_name,
  customerPhone: r.customer_phone,
  status: r.status,
  adminNote: r.admin_note,
  createdAt: r.created_at,
  validatedAt: r.validated_at,
  deliveredAt: r.delivered_at,
});
const toLink = (r: LinkRow): AdminLink => ({
  id: r.id,
  token: r.token,
  expiresAt: r.expires_at,
  maxDownloads: r.max_downloads,
  downloadCount: r.download_count,
  createdAt: r.created_at,
});

export const adminOrdersQuery = (f: OrdersFilter) =>
  queryOptions({
    queryKey: ["admin", "orders", "list", f],
    queryFn: async (): Promise<{ items: AdminOrder[]; total: number }> => {
      let query = supabase.from("orders").select("*", { count: "exact" });
      if (f.statut) query = query.eq("status", f.statut);
      const q = f.q.replace(/[%_,()*\\":]/g, " ").trim();
      if (q) {
        const parts = [`order_number.ilike.%${q}%`, `customer_name.ilike.%${q}%`];
        const digits = q.replace(/\D/g, "");
        if (digits.length >= 3) parts.push(`customer_phone.ilike.%${digits}%`);
        query = query.or(parts.join(","));
      }
      const from = (f.page - 1) * ORDERS_PAGE_SIZE;
      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, from + ORDERS_PAGE_SIZE - 1);
      if (error) throw new Error("Impossible de charger les commandes.");
      return { items: data.map(toOrder), total: count ?? 0 };
    },
  });

export const orderDetailQuery = (orderId: string, documentId: string | null) =>
  queryOptions({
    queryKey: ["admin", "orders", "detail", orderId],
    queryFn: async (): Promise<{ proofs: AdminProof[]; links: AdminLink[]; hasFile: boolean }> => {
      const proofs = await supabase
        .from("payment_proofs")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false })
        .limit(20);
      const links = await supabase
        .from("download_links")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false })
        .limit(20);
      if (proofs.error || links.error) throw new Error("Impossible de charger le détail de la commande.");
      let hasFile = false;
      if (documentId) {
        const file = await supabase.from("document_files").select("document_id").eq("document_id", documentId).maybeSingle();
        hasFile = !!file.data;
      }
      return {
        proofs: proofs.data.map((p) => ({
          id: p.id,
          declaredAmountGnf: p.declared_amount_gnf,
          reference: p.reference,
          proofPath: p.proof_path,
          createdAt: p.created_at,
        })),
        links: links.data.map(toLink),
        hasFile,
      };
    },
  });

/** Creates a personal download link; the database refuses it unless the order is paid and has a PDF. */
export async function createDownloadLink(orderId: string): Promise<AdminLink> {
  const { data, error } = await supabase.from("download_links").insert({ order_id: orderId }).select("*");
  const row = data?.[0];
  if (error || !row) {
    throw new Error("Le lien n'a pas pu être créé. Vérifiez que le paiement est validé et que le PDF du document est ajouté.");
  }
  return toLink(row);
}

export async function deleteDownloadLink(linkId: string): Promise<void> {
  const { data, error } = await supabase.from("download_links").delete().eq("id", linkId).select("id");
  if (error || !data[0]) throw new Error("Le lien n'a pas pu être désactivé. Réessayez.");
}

async function changeStatus(
  orderId: string,
  from: OrderStatus[],
  patch: { status: OrderStatus; admin_note?: string },
): Promise<AdminOrder> {
  const { data, error } = await supabase.from("orders").update(patch).eq("id", orderId).in("status", from).select("*");
  const row = data?.[0];
  if (error || !row) throw new Error("La commande n'a pas pu être mise à jour. Actualisez la page puis réessayez.");
  return toOrder(row);
}

/** Marks the payment as received, then prepares the download link when the PDF is there. */
export async function validateOrder(orderId: string): Promise<{ order: AdminOrder; linkCreated: boolean }> {
  const order = await changeStatus(orderId, ["en_attente", "a_verifier", "rejete"], { status: "paye" });
  try {
    await createDownloadLink(orderId);
    return { order, linkCreated: true };
  } catch {
    return { order, linkCreated: false };
  }
}

export const rejectOrder = (orderId: string, note: string) =>
  changeStatus(orderId, ["en_attente", "a_verifier"], { status: "rejete", admin_note: note.trim().slice(0, 500) });

export const markDelivered = (orderId: string) => changeStatus(orderId, ["paye"], { status: "livre" });

/** A one-minute private link so the administrator can look at a payment screenshot. */
export async function proofUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from("preuves").createSignedUrl(path, 60);
  if (error || !data?.signedUrl) throw new Error("La capture n'a pas pu être ouverte.");
  return data.signedUrl;
}