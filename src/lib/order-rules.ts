// Rules for orders, categories and contact details (safe to import anywhere).
import { formatDate, normalizePhone, type OrderStatus } from "./format";

/** What the administrator may do with an order, depending on its status. */
export function orderActions(status: OrderStatus) {
  return {
    canValidate: status === "en_attente" || status === "a_verifier" || status === "rejete",
    canReject: status === "en_attente" || status === "a_verifier",
    canCreateLink: status === "paye" || status === "livre",
    canMarkDelivered: status === "paye",
  };
}

/** Null when the document can be ordered, otherwise the reason shown to the visitor. */
export function orderBlockReason(doc: { isExample: boolean; hasFile: boolean }): string | null {
  if (doc.isExample) return "Ce document est un exemple de présentation : il n'est pas en vente.";
  if (!doc.hasFile) return "Ce document n'est pas encore disponible à la commande.";
  return null;
}

export const CATEGORY_NAME_MAX = 60;

export function categoryProblem(name: string, existing: string[]): string | null {
  const clean = name.trim();
  if (!clean) return "Indiquez un nom.";
  if (clean.length > CATEGORY_NAME_MAX) return `Le nom ne doit pas dépasser ${CATEGORY_NAME_MAX} caractères.`;
  if (existing.some((e) => e.trim().toLowerCase() === clean.toLowerCase())) return "Ce nom existe déjà.";
  return null;
}

export function settingsProblem(input: {
  whatsappNumber: string;
  orangeMoneyNumber: string;
  orangeMoneyHolder: string;
  facebookUrl: string;
}): string | null {
  const wa = normalizePhone(input.whatsappNumber);
  if (wa.length < 8 || wa.length > 15) return "Indiquez un numéro WhatsApp valide (exemple : 628 44 16 18).";
  const om = normalizePhone(input.orangeMoneyNumber);
  if (om.length < 8 || om.length > 15) return "Indiquez un numéro Orange Money valide (exemple : 628 44 16 18).";
  if (input.orangeMoneyHolder.trim().length > 80) return "Le nom du titulaire ne doit pas dépasser 80 caractères.";
  const fb = input.facebookUrl.trim();
  if (fb && (!/^https:\/\/[^\s]+\.[^\s]+$/.test(fb) || fb.length > 300)) {
    return "L'adresse Facebook doit commencer par https://";
  }
  return null;
}

export function buildDeliveryMessage(input: {
  customerName: string;
  title: string;
  orderNumber: string;
  url: string;
  expiresAt: string;
  remaining: number;
}): string {
  return [
    `Bonjour ${input.customerName}, votre paiement pour « ${input.title} » (commande ${input.orderNumber}) est validé.`,
    `Voici votre lien de téléchargement personnel : ${input.url}`,
    `Il est valable jusqu'au ${formatDate(input.expiresAt)} et utilisable ${input.remaining} fois. Merci de ne pas le partager.`,
    "— Documenthèque",
  ].join("\n");
}