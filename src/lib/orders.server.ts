import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { downloadDenialReason, normalizePhone, PROOF_MAX_BYTES } from "./format";
import { orderBlockReason } from "./order-rules";

type Fail = { ok: false; error: string };

export async function createOrderRecord(input: {
  documentId: string;
  customerName: string;
  customerPhone: string;
}): Promise<{ ok: true; orderNumber: string; title: string; amountGnf: number } | Fail> {
  // The price always comes from the database, never from the visitor.
  const { data: doc } = await supabaseAdmin
    .from("documents")
    .select("id,title,price_gnf,status,is_example,has_file")
    .eq("id", input.documentId)
    .maybeSingle();
  if (!doc || doc.status !== "publie") return { ok: false, error: "Ce document n'est plus disponible." };
  const blocked = orderBlockReason({ isExample: doc.is_example, hasFile: doc.has_file });
  if (blocked) return { ok: false, error: blocked };

  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .insert({
      document_id: doc.id,
      document_title: doc.title,
      amount_gnf: doc.price_gnf,
      customer_name: input.customerName,
      customer_phone: normalizePhone(input.customerPhone),
    })
    .select("order_number")
    .single();
  if (error || !order) {
    console.error("createOrder failed", error?.message);
    return { ok: false, error: "La commande n'a pas pu être enregistrée. Réessayez dans un instant." };
  }
  return { ok: true, orderNumber: order.order_number, title: doc.title, amountGnf: doc.price_gnf };
}

function detectImage(bytes: Uint8Array): { ext: string; mime: string } | null {
  const b = (i: number) => bytes[i] ?? 0;
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return { ext: "png", mime: "image/png" };
  if (b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 && b(8) === 0x57 && b(9) === 0x45) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export async function recordPaymentProof(input: {
  orderNumber: string;
  customerPhone: string;
  amountGnf: number;
  reference: string;
  file: File | null;
}): Promise<{ ok: true; orderNumber: string } | Fail> {
  const notFound: Fail = {
    ok: false,
    error: "Commande introuvable. Vérifiez le numéro de commande et le numéro de téléphone utilisés lors de la commande.",
  };
  const { data: order } = await supabaseAdmin
    .from("orders")
    .select("id,order_number,customer_phone,status")
    .eq("order_number", input.orderNumber)
    .maybeSingle();
  if (!order || order.customer_phone !== normalizePhone(input.customerPhone)) return notFound;
  if (order.status === "paye" || order.status === "livre") {
    return { ok: false, error: "Le paiement de cette commande a déjà été validé." };
  }

  const { count } = await supabaseAdmin
    .from("payment_proofs")
    .select("id", { count: "exact", head: true })
    .eq("order_id", order.id);
  if ((count ?? 0) >= 5) {
    return {
      ok: false,
      error: "Trop de preuves ont déjà été envoyées pour cette commande. Contactez-nous sur WhatsApp.",
    };
  }

  let proofPath: string | null = null;
  if (input.file) {
    if (input.file.size > PROOF_MAX_BYTES) return { ok: false, error: "L'image dépasse 5 Mo." };
    const bytes = new Uint8Array(await input.file.arrayBuffer());
    const kind = detectImage(bytes);
    if (!kind) return { ok: false, error: "La capture doit être une image JPG, PNG ou WebP." };
    proofPath = `${order.id}/${crypto.randomUUID()}.${kind.ext}`;
    const { error: upErr } = await supabaseAdmin.storage
      .from("preuves")
      .upload(proofPath, bytes, { contentType: kind.mime, upsert: false });
    if (upErr) {
      console.error("proof upload failed", upErr.message);
      return { ok: false, error: "La capture n'a pas pu être envoyée. Réessayez." };
    }
  }

  const { error } = await supabaseAdmin.from("payment_proofs").insert({
    order_id: order.id,
    declared_amount_gnf: input.amountGnf,
    reference: input.reference,
    proof_path: proofPath,
  });
  if (error) {
    console.error("proof insert failed", error.message);
    return { ok: false, error: "La preuve n'a pas pu être enregistrée. Réessayez." };
  }
  await supabaseAdmin.from("orders").update({ status: "a_verifier" }).eq("id", order.id);
  return { ok: true, orderNumber: order.order_number };
}

async function loadLink(token: string) {
  const { data: link } = await supabaseAdmin
    .from("download_links")
    .select("id,order_id,expires_at,max_downloads,download_count")
    .eq("token", token)
    .maybeSingle();
  if (!link) return null;
  const { data: order } = await supabaseAdmin
    .from("orders")
    .select("status,document_id,document_title,order_number")
    .eq("id", link.order_id)
    .maybeSingle();
  if (!order) return null;
  const { data: file } = order.document_id
    ? await supabaseAdmin
        .from("document_files")
        .select("file_path,file_name")
        .eq("document_id", order.document_id)
        .maybeSingle()
    : { data: null };
  const denial = downloadDenialReason({
    orderStatus: order.status,
    expiresAt: link.expires_at,
    downloadCount: link.download_count,
    maxDownloads: link.max_downloads,
    hasFile: !!file,
  });
  return { link, order, file, denial };
}

export type DownloadInfo =
  | { found: false }
  | {
      found: true;
      title: string;
      orderNumber: string;
      expiresAt: string;
      remaining: number;
      denial: string | null;
    };

export async function readDownloadInfo(token: string): Promise<DownloadInfo> {
  const l = await loadLink(token);
  if (!l) return { found: false };
  return {
    found: true,
    title: l.order.document_title,
    orderNumber: l.order.order_number,
    expiresAt: l.link.expires_at,
    remaining: Math.max(0, l.link.max_downloads - l.link.download_count),
    denial: l.denial,
  };
}

export async function issueDownloadUrl(token: string): Promise<{ ok: true; url: string } | Fail> {
  const l = await loadLink(token);
  if (!l) return { ok: false, error: "Ce lien de téléchargement n'existe pas." };
  if (l.denial || !l.file) return { ok: false, error: l.denial ?? "Fichier indisponible." };

  // Count the download first; the filter makes two simultaneous clicks count separately.
  const { data: updated } = await supabaseAdmin
    .from("download_links")
    .update({ download_count: l.link.download_count + 1 })
    .eq("id", l.link.id)
    .eq("download_count", l.link.download_count)
    .select("id");
  if (!updated || updated.length === 0) {
    return { ok: false, error: "Veuillez réessayer dans un instant." };
  }

  const { data, error } = await supabaseAdmin.storage
    .from("documents")
    .createSignedUrl(l.file.file_path, 120, { download: l.file.file_name });
  if (error || !data) {
    console.error("signed url failed", error?.message);
    return { ok: false, error: "Le fichier n'a pas pu être préparé. Réessayez." };
  }
  // The first successful download marks the order as delivered.
  if (l.order.status === "paye") {
    await supabaseAdmin.from("orders").update({ status: "livre" }).eq("id", l.link.order_id).eq("status", "paye");
  }
  let url = data.signedUrl;
  const pub = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined)?.replace(/\/+$/, "");
  if (pub) {
    const u = new URL(url);
    url = pub + u.pathname + u.search;
  }
  return { ok: true, url };
}