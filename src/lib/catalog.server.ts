import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type CategoryDTO = { id: string; kind: "matiere" | "type" | "niveau"; name: string };
export type SettingsDTO = {
  whatsappNumber: string;
  orangeMoneyNumber: string;
  orangeMoneyHolder: string;
  facebookUrl: string;
};
export type DocumentDTO = {
  id: string;
  title: string;
  description: string;
  priceGnf: number;
  coverUrl: string | null;
  subject: string | null;
  type: string | null;
  level: string | null;
  isExample: boolean;
  isFeatured: boolean;
  hasFile: boolean;
};
export type CatalogFilters = {
  q?: string | undefined;
  matiere?: string | undefined;
  type?: string | undefined;
  niveau?: string | undefined;
  page?: number | undefined;
};

export const PAGE_SIZE = 24;
const COLS =
  "id,title,description,subject_id,type_id,level_id,price_gnf,cover_path,is_featured,is_example,has_file,created_at";

// Publishable-key client: reads go through the public (anon) access rules only.
function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}
type Client = ReturnType<typeof publicClient>;
type DocRow = Pick<
  Database["public"]["Tables"]["documents"]["Row"],
  | "id"
  | "title"
  | "description"
  | "subject_id"
  | "type_id"
  | "level_id"
  | "price_gnf"
  | "cover_path"
  | "is_featured"
  | "is_example"
  | "has_file"
>;

// Signed URLs must point at the address the browser can reach.
function browserUrl(signed: string): string {
  const pub = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined)?.replace(/\/+$/, "");
  if (!pub) return signed;
  try {
    const u = new URL(signed);
    return pub + u.pathname + u.search;
  } catch {
    return signed;
  }
}

async function fetchCategories(sb: Client): Promise<CategoryDTO[]> {
  const { data, error } = await sb
    .from("categories")
    .select("id,kind,name")
    .order("sort_order")
    .order("name");
  if (error) throw new Error("Impossible de charger les catégories.");
  return data;
}

async function toDTOs(sb: Client, rows: DocRow[]): Promise<DocumentDTO[]> {
  if (rows.length === 0) return [];
  const names = new Map((await fetchCategories(sb)).map((c) => [c.id, c.name]));
  const paths = rows.map((r) => r.cover_path).filter((p): p is string => !!p);
  const urls = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await sb.storage.from("couvertures").createSignedUrls(paths, 60 * 60 * 24);
    for (const s of data ?? []) {
      if (s.path && s.signedUrl) urls.set(s.path, browserUrl(s.signedUrl));
    }
  }
  const name = (id: string | null) => (id ? (names.get(id) ?? null) : null);
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    priceGnf: r.price_gnf,
    coverUrl: r.cover_path ? (urls.get(r.cover_path) ?? null) : null,
    subject: name(r.subject_id),
    type: name(r.type_id),
    level: name(r.level_id),
    isExample: r.is_example,
    isFeatured: r.is_featured,
    hasFile: r.has_file,
  }));
}

export async function fetchSiteData(): Promise<{ settings: SettingsDTO; categories: CategoryDTO[] }> {
  const sb = publicClient();
  const [{ data: s }, categories] = await Promise.all([
    sb.from("site_settings").select("*").maybeSingle(),
    fetchCategories(sb),
  ]);
  return {
    settings: {
      whatsappNumber: s?.whatsapp_number ?? "224628441618",
      orangeMoneyNumber: s?.orange_money_number ?? "628 44 16 18",
      orangeMoneyHolder: s?.orange_money_holder ?? "",
      facebookUrl: s?.facebook_url ?? "",
    },
    categories,
  };
}

export async function fetchHomeDocuments(): Promise<{ featured: DocumentDTO[]; recent: DocumentDTO[] }> {
  const sb = publicClient();
  const [f, r] = await Promise.all([
    sb
      .from("documents")
      .select(COLS)
      .eq("status", "publie")
      .eq("is_featured", true)
      .order("created_at", { ascending: true })
      .order("id")
      .limit(6),
    sb
      .from("documents")
      .select(COLS)
      .eq("status", "publie")
      .eq("is_featured", false)
      .order("created_at", { ascending: false })
      .order("id")
      .limit(8),
  ]);
  if (f.error || r.error) throw new Error("Impossible de charger les documents.");
  const all = await toDTOs(sb, [...f.data, ...r.data]);
  return { featured: all.slice(0, f.data.length), recent: all.slice(f.data.length) };
}

export async function fetchDocuments(filters: CatalogFilters) {
  const sb = publicClient();
  const page = Math.max(1, filters.page ?? 1);
  let query = sb.from("documents").select(COLS, { count: "exact" }).eq("status", "publie");
  if (filters.matiere) query = query.eq("subject_id", filters.matiere);
  if (filters.type) query = query.eq("type_id", filters.type);
  if (filters.niveau) query = query.eq("level_id", filters.niveau);
  const q = (filters.q ?? "").replace(/[%_,()*\\"]/g, " ").trim();
  if (q) query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
  const from = (page - 1) * PAGE_SIZE;
  const { data, count, error } = await query
    .order("is_example", { ascending: true })
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);
  if (error) throw new Error("Impossible de charger le catalogue.");
  return { items: await toDTOs(sb, data), total: count ?? 0, page, pageSize: PAGE_SIZE };
}

export async function fetchDocument(id: string): Promise<DocumentDTO | null> {
  const sb = publicClient();
  const { data, error } = await sb
    .from("documents")
    .select(COLS)
    .eq("id", id)
    .eq("status", "publie")
    .maybeSingle();
  if (error) throw new Error("Impossible de charger ce document.");
  if (!data) return null;
  return (await toDTOs(sb, [data]))[0] ?? null;
}