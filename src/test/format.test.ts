import { describe, expect, it } from "vitest";
import { buildOrderMessage, downloadDenialReason, formatGNF, whatsappUrl } from "@/lib/format";

describe("règles de commande", () => {
  it("affiche les prix en GNF", () => {
    expect(formatGNF(40000).replace(/\u00a0/g, " ")).toBe("40 000 GNF");
  });
  it("le message WhatsApp contient le titre et le prix", () => {
    const msg = buildOrderMessage({ title: "Programme scolaire CP1", priceGnf: 40000 });
    expect(msg).toContain("Programme scolaire CP1");
    expect(msg.replace(/\u00a0/g, " ")).toContain("40 000 GNF");
    expect(whatsappUrl("+224 628 44 16 18", msg)).toMatch(/^https:\/\/wa\.me\/224628441618\?text=/);
  });
  it("refuse le téléchargement tant que le paiement n'est pas validé", () => {
    const base = { expiresAt: "2030-01-01T00:00:00Z", downloadCount: 0, maxDownloads: 3, hasFile: true };
    const now = new Date("2026-12-20T00:00:00Z");
    expect(downloadDenialReason({ ...base, orderStatus: "a_verifier" }, now)).not.toBeNull();
    expect(downloadDenialReason({ ...base, orderStatus: "paye" }, now)).toBeNull();
    expect(downloadDenialReason({ ...base, orderStatus: "paye", downloadCount: 3 }, now)).not.toBeNull();
    expect(downloadDenialReason({ ...base, orderStatus: "paye", expiresAt: "2026-01-01T00:00:00Z" }, now)).not.toBeNull();
  });
});