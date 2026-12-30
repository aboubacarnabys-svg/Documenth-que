import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const input = z.object({ documentId: z.string().uuid() });
const PAGE_ID = "61597578940353";
const SITE_URL = "https://guinee-savoir-boutique.aboubacarnabys.workers.dev";

export const publishDocumentToFacebook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => input.parse(value))
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || isAdmin !== true) throw new Error("Accès administrateur requis.");

    const { data: document, error } = await context.supabase
      .from("documents")
      .select("title,description,status")
      .eq("id", data.documentId)
      .maybeSingle();
    if (error || !document || document.status !== "publie") {
      throw new Error("Ce document n’est pas publié sur le site.");
    }

    const accessToken = process.env["FACEBOOK_PAGE_ACCESS_TOKEN"];
    if (!accessToken) return { status: "not_configured" as const };

    const link = SITE_URL + "/documents/" + data.documentId;
    const message = [
      "Nouveau document sur Documenthèque : " + document.title,
      document.description,
    ]
      .filter(Boolean)
      .join("\n\n")
      .slice(0, 5000);
    const body = new URLSearchParams({ access_token: accessToken, message, link });
    const response = await fetch("https://graph.facebook.com/v27.0/" + PAGE_ID + "/feed", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!response.ok) return { status: "failed" as const };
    return { status: "published" as const };
  });