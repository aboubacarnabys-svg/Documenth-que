import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export type AdminStats = {
  documents: number;
  published: number;
  missingFiles: number;
  orders: number;
  pending: number;
  toVerify: number;
  sales: number;
  revenue: number;
};

// Runs with the signed-in administrator's own rights: anyone else gets zeros from the database.
export const adminStatsQuery = queryOptions({
  queryKey: ["admin", "stats"],
  queryFn: async (): Promise<AdminStats> => {
    const { data, error } = await supabase.rpc("admin_stats");
    if (error) throw error;
    const raw: Record<string, unknown> =
      data !== null && typeof data === "object" && !Array.isArray(data) ? data : {};
    const n = (key: string) => {
      const v = Number(raw[key]);
      return Number.isFinite(v) ? v : 0;
    };
    return {
      documents: n("documents"),
      published: n("published"),
      missingFiles: n("missing_files"),
      orders: n("orders"),
      pending: n("pending"),
      toVerify: n("to_verify"),
      sales: n("sales"),
      revenue: n("revenue"),
    };
  },
});