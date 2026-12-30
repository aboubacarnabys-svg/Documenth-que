import { describe, expect, it } from "vitest";
import { PUBLIC_SITE_URL, publicUrl, shareTargets } from "@/lib/share";

describe("partage", () => {
  it("utilise l'adresse publique de la page, jamais celle d'un aperçu privé", () => {
    expect(publicUrl("/catalogue", "http://localhost:8080")).toBe(`${PUBLIC_SITE_URL}/catalogue`);
    expect(publicUrl("/catalogue", "https://id-preview--abc.lovable.app")).toBe(`${PUBLIC_SITE_URL}/catalogue`);
    expect(publicUrl("/documents/42", "https://www.documentheque.gn")).toBe("https://www.documentheque.gn/documents/42");
  });
  it("propose WhatsApp, Facebook, Messenger, Telegram et l'e-mail avec le lien de la page", () => {
    const url = "https://exemple.test/documents/42";
    const targets = shareTargets({ title: "Programme scolaire CP1", text: "Programme scolaire CP1 sur Documenthèque", url });
    expect(targets.map((t) => t.id)).toEqual(["whatsapp", "facebook", "messenger", "telegram", "email"]);
    for (const t of targets) expect(t.href).toContain(encodeURIComponent(url));
    expect(targets.find((t) => t.id === "email")?.href).toContain(encodeURIComponent("Programme scolaire CP1"));
  });
});