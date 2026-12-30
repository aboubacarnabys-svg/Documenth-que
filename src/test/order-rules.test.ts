import { describe, expect, it } from "vitest";
import { buildDeliveryMessage, categoryProblem, orderActions, orderBlockReason, settingsProblem } from "@/lib/order-rules";

describe("règles des commandes", () => {
  it("un lien de téléchargement n'est possible qu'après validation du paiement", () => {
    expect(orderActions("en_attente").canCreateLink).toBe(false);
    expect(orderActions("a_verifier").canCreateLink).toBe(false);
    expect(orderActions("rejete").canCreateLink).toBe(false);
    expect(orderActions("paye").canCreateLink).toBe(true);
    expect(orderActions("livre").canCreateLink).toBe(true);
  });
  it("un paiement déjà validé ne peut plus être rejeté ni revalidé", () => {
    expect(orderActions("paye").canReject).toBe(false);
    expect(orderActions("paye").canValidate).toBe(false);
    expect(orderActions("a_verifier").canValidate).toBe(true);
    expect(orderActions("a_verifier").canReject).toBe(true);
  });
  it("un document sans PDF ou d'exemple n'est pas commandable", () => {
    expect(orderBlockReason({ isExample: false, hasFile: false })).toMatch(/pas encore disponible/);
    expect(orderBlockReason({ isExample: true, hasFile: true })).toMatch(/exemple/);
    expect(orderBlockReason({ isExample: false, hasFile: true })).toBeNull();
  });
  it("le message de livraison contient le lien et le numéro de commande", () => {
    const msg = buildDeliveryMessage({
      customerName: "Mariama",
      title: "Programme scolaire CP1",
      orderNumber: "DOC-ABC123",
      url: "https://exemple.test/telechargement/abc",
      expiresAt: "2030-01-01T00:00:00Z",
      remaining: 3,
    });
    expect(msg).toContain("https://exemple.test/telechargement/abc");
    expect(msg).toContain("DOC-ABC123");
  });
});

describe("catégories et coordonnées", () => {
  it("refuse un nom de catégorie vide ou déjà utilisé", () => {
    expect(categoryProblem("  ", [])).not.toBeNull();
    expect(categoryProblem("français", ["Français"])).not.toBeNull();
    expect(categoryProblem("Anglais", ["Français"])).toBeNull();
  });
  it("vérifie les coordonnées", () => {
    const ok = { whatsappNumber: "+224 628 44 16 18", orangeMoneyNumber: "628 44 16 18", orangeMoneyHolder: "", facebookUrl: "" };
    expect(settingsProblem(ok)).toBeNull();
    expect(settingsProblem({ ...ok, whatsappNumber: "12" })).not.toBeNull();
    expect(settingsProblem({ ...ok, facebookUrl: "facebook.com/page" })).not.toBeNull();
    expect(settingsProblem({ ...ok, facebookUrl: "https://www.facebook.com/share/1KUfJSXwjQ/" })).toBeNull();
  });
});