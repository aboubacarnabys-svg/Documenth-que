// Administrator-side document management. Every call runs in the browser with the signed-in
// administrator's own rights: the database and the storage refuse anyone else.
import { queryOptions } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { publishDocumentToFacebook } from "@/lib/facebook.functions";

export type AdminCategory = { id: string; kind: "matiere" | "type" | "niveau"; name: string };

export type AdminDocument = {
  id: string;
  title: string;
  description: string;
  subjectId: string | null;
  typeId: string | null;
  levelId: string | null;
  priceGnf: number;
  published: boolean;
  featured: boolean;
  isExample: boolean;
  coverPath: string | null;
  coverUrl: string | null;
  filePath: string | null;
  fileName: string | null;
  fileSize: number;
};

export type SaveDocumentInput = {
  id: string | null;
  title: string;
  description: string;
  subjectId: string | null;
  typeId: string | null;
  levelId: string | null;
  priceGnf: number;
  published: boolean;
  featured: boolean;
  pdf: File | null;
  cover: File | null;
  previousCoverPath: string | null;
  previousFilePath: string | null;
};

const PAGE = 1000;
const COVER_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export const adminCategoriesQuery = queryOptions({
  queryKey: ["admin", "categories"],
  queryFn: async (): Promise<AdminCategory[]> => {
    const { data, error } = await supabase
      .from("categories")
      .select("id,kind,name")
      .order("sort_order")
      .order("name");
    if (error) throw new Error("Impossible de charger les catégories.");
    return data;
  },
});

export const adminDocumentsQuery = queryOptions({
  queryKey: ["admin", "documents"],
  queryFn: async (): Promise<AdminDocument[]> => {
    const rows = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from("documents")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) throw new Error("Impossible de charger les documents.");
      rows.push(...data);
      if (data.length < PAGE) break;
    }
    const files = new Map<string, { path: string; name: string; size: number }>();
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from("document_files")
        .select("document_id,file_path,file_name,size_bytes")
        .order("document_id")
        .range(from, from + PAGE - 1);
      if (error) throw new Error("Impossible de charger les fichiers.");
      for (const f of data) files.set(f.document_id, { path: f.file_path, name: f.file_name, size: f.size_bytes });
      if (data.length < PAGE) break;
    }
    const covers = new Map<string, string>();
    const paths = rows.map((r) => r.cover_path).filter((p): p is string => !!p);
    if (paths.length > 0) {
      const { data } = await supabase.storage.from("couvertures").createSignedUrls(paths, 60 * 60);
      for (const s of data ?? []) if (s.path && s.signedUrl) covers.set(s.path, s.signedUrl);
    }
    return rows.map((r) => {
      const f = files.get(r.id);
      return {
        id: r.id,
        title: r.title,
        description: r.description,
        subjectId: r.subject_id,
        typeId: r.type_id,
        levelId: r.level_id,
        priceGnf: r.price_gnf,
        published: r.status === "publie",
        featured: r.is_featured,
        isExample: r.is_example,
        coverPath: r.cover_path,
        coverUrl: r.cover_path ? (covers.get(r.cover_path) ?? null) : null,
        filePath: f?.path ?? null,
        fileName: f?.name ?? null,
        fileSize: f?.size ?? 0,
      };
    });
  },
});

async function looksLikePdf(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === "%PDF-";
}

/** Saves the document, then shares it when it first becomes public. */
export async function saveDocument(input: SaveDocumentInput): Promise<string> {
  if (input.pdf && !(await looksLikePdf(input.pdf))) {
    throw new Error("Ce fichier n'est pas un vrai PDF. Choisissez un autre fichier.");
  }
  let wasPublished = false;
  if (input.id) {
    const previous = await supabase.from("documents").select("status").eq("id", input.id).maybeSingle();
    if (previous.error) throw new Error("L’état du document n’a pas pu être vérifié. Réessayez.");
    wasPublished = previous.data?.status === "publie";
  }
  const row = {
    title: input.title,
    description: input.description,
    subject_id: input.subjectId,
    type_id: input.typeId,
    level_id: input.levelId,
    price_gnf: input.priceGnf,
    status: input.published ? ("publie" as const) : ("brouillon" as const),
    is_featured: input.featured,
  };
  const saved = input.id
    ? await supabase.from("documents").update(row).eq("id", input.id).select("id")
    : await supabase.from("documents").insert(row).select("id");
  const id = saved.data?.[0]?.id;
  if (saved.error || !id) throw new Error("Le document n'a pas pu être enregistré. Réessayez.");

  if (input.cover) {
    const path = id + "/" + crypto.randomUUID() + "." + (COVER_EXT[input.cover.type] ?? "jpg");
    const up = await supabase.storage.from("couvertures").upload(path, input.cover, { contentType: input.cover.type });
    if (up.error) throw new Error("Le document est enregistré, mais l'image de couverture n'a pas pu être envoyée.");
    const link = await supabase.from("documents").update({ cover_path: path }).eq("id", id).select("id");
    if (link.error || !link.data[0]) {
      await supabase.storage.from("couvertures").remove([path]);
      throw new Error("Le document est enregistré, mais l'image de couverture n'a pas pu être associée.");
    }
    if (input.previousCoverPath) await supabase.storage.from("couvertures").remove([input.previousCoverPath]);
  }

  if (input.pdf) {
    const path = id + "/" + crypto.randomUUID() + ".pdf";
    const up = await supabase.storage.from("documents").upload(path, input.pdf, { contentType: "application/pdf" });
    if (up.error) throw new Error("Le document est enregistré, mais le PDF n'a pas pu être envoyé. Réessayez avec une bonne connexion.");
    const link = await supabase.from("document_files").upsert({
      document_id: id,
      file_path: path,
      file_name: input.pdf.name.slice(0, 200),
      size_bytes: input.pdf.size,
      uploaded_at: new Date().toISOString(),
    });
    if (link.error) {
      await supabase.storage.from("documents").remove([path]);
      throw new Error("Le document est enregistré, mais le PDF n'a pas pu être associé.");
    }
    if (input.previousFilePath) await supabase.storage.from("documents").remove([input.previousFilePath]);
  }

  if (input.published && !wasPublished) {
    try {
      const result = await publishDocumentToFacebook({ data: { documentId: id } });
      if (result.status === "not_configured") {
        toast.error("Documenthèque est en ligne, mais l’autorisation Facebook reste à configurer dans Cloudflare.");
      } else if (result.status === "failed") {
        toast.error("Le document est en ligne, mais Facebook n’a pas accepté la publication.");
      }
    } catch {
      toast.error("Le document est en ligne, mais Facebook n’a pas pu être contacté.");
    }
  }
  return id;
}

/** Refuses to delete a document that still has orders in progress. */
export async function deleteDocument(doc: Pick<AdminDocument, "id" | "coverPath" | "filePath">): Promise<void> {
  const open = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("document_id", doc.id)
    .in("status", ["en_attente", "a_verifier", "paye"]);
  if (open.error) throw new Error("La suppression n'a pas pu être vérifiée. Réessayez.");
  if ((open.count ?? 0) > 0) {
    throw new Error("Ce document a des commandes en cours. Passez-le plutôt en brouillon pour le retirer du site.");
  }
  const del = await supabase.from("documents").delete().eq("id", doc.id).select("id");
  if (del.error || !del.data[0]) throw new Error("Le document n'a pas pu être supprimé. Réessayez.");
  if (doc.filePath) await supabase.storage.from("documents").remove([doc.filePath]);
  if (doc.coverPath) await supabase.storage.from("couvertures").remove([doc.coverPath]);
}

/** A one-minute private link so the administrator can check the stored PDF. */
export async function pdfPreviewUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from("documents").createSignedUrl(path, 60);
  if (error || !data?.signedUrl) throw new Error("Le PDF n'a pas pu être ouvert.");
  return data.signedUrl;
}