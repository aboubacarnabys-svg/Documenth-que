// Administrator-side categories, contact details and customers (browser, administrator's own rights).
import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { AdminCategory } from "./admin-documents";
import { normalizePhone } from "./format";

export type AdminSettings = {
  whatsappNumber: string;
  orangeMoneyNumber: string;
  orangeMoneyHolder: string;
  facebookUrl: string;
};

export const adminSettingsQuery = queryOptions({
  queryKey: ["admin", "settings"],
  queryFn: async (): Promise<AdminSettings> => {
    const { data, error } = await supabase.from("site_settings").select("*").maybeSingle();
    if (error || !data) throw new Error("Impossible de charger les coordonnées.");
    return {
      whatsappNumber: data.whatsapp_number,
      orangeMoneyNumber: data.orange_money_number,
      orangeMoneyHolder: data.orange_money_holder,
      facebookUrl: data.facebook_url,
    };
  },
});

export async function saveSettings(s: AdminSettings): Promise<void> {
  const { data, error } = await supabase
    .from("site_settings")
    .update({
      whatsapp_number: normalizePhone(s.whatsappNumber),
      orange_money_number: s.orangeMoneyNumber.trim(),
      orange_money_holder: s.orangeMoneyHolder.trim(),
      facebook_url: s.facebookUrl.trim(),
    })
    .eq("id", true)
    .select("id");
  if (error || !data[0]) throw new Error("Les coordonnées n'ont pas pu être enregistrées. Réessayez.");
}

export async function addCategory(input: { kind: AdminCategory["kind"]; name: string }): Promise<string> {
  const last = await supabase
    .from("categories")
    .select("sort_order")
    .eq("kind", input.kind)
    .order("sort_order", { ascending: false })
    .limit(1);
  const next = (last.data?.[0]?.sort_order ?? 0) + 1;
  const { data, error } = await supabase
    .from("categories")
    .insert({ kind: input.kind, name: input.name.trim(), sort_order: next })
    .select("id");
  const id = data?.[0]?.id;
  if (error || !id) throw new Error("La catégorie n'a pas pu être ajoutée. Réessayez.");
  return id;
}

export async function renameCategory(input: { id: string; name: string }): Promise<void> {
  const { data, error } = await supabase.from("categories").update({ name: input.name.trim() }).eq("id", input.id).select("id");
  if (error || !data[0]) throw new Error("La catégorie n'a pas pu être renommée. Réessayez.");
}

export async function deleteCategory(id: string): Promise<void> {
  const { data, error } = await supabase.from("categories").delete().eq("id", id).select("id");
  if (error || !data[0]) throw new Error("La catégorie n'a pas pu être supprimée. Réessayez.");
}

export type AdminCustomer = {
  phone: string;
  name: string;
  orders: number;
  paid: number;
  totalPaidGnf: number;
  lastOrderAt: string | null;
};

const PAGE = 1000;

export const adminCustomersQuery = queryOptions({
  queryKey: ["admin", "customers"],
  queryFn: async (): Promise<AdminCustomer[]> => {
    const out: AdminCustomer[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .order("last_order_at", { ascending: false })
        .order("customer_phone")
        .range(from, from + PAGE - 1);
      if (error) throw new Error("Impossible de charger les clients.");
      for (const r of data) {
        out.push({
          phone: r.customer_phone ?? "",
          name: r.customer_name ?? "",
          orders: Number(r.orders_count ?? 0),
          paid: Number(r.paid_count ?? 0),
          totalPaidGnf: Number(r.total_paid_gnf ?? 0),
          lastOrderAt: r.last_order_at,
        });
      }
      if (data.length < PAGE) break;
    }
    return out;
  },
});