// Pure helpers shared by pages and server code (safe to import anywhere).

export type OrderStatus = "en_attente" | "a_verifier" | "paye" | "rejete" | "livre";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  en_attente: "En attente",
  a_verifier: "À vérifier",
  paye: "Payé / validé",
  rejete: "Rejeté",
  livre: "Livré",
};

/** 40000 -> "40 000 GNF" (non-breaking spaces, same output on server and browser). */
export function formatGNF(amount: number): string {
  const rounded = Math.round(amount);
  return `${String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0")}\u00a0GNF`;
}

/** Keeps digits only and adds Guinea's 224 prefix to a local 9-digit number. */
export function normalizePhone(input: string): string {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 9 && digits.startsWith("6")) digits = `224${digits}`;
  return digits;
}

export function formatPhone(input: string): string {
  const d = normalizePhone(input);
  if (d.length === 12 && d.startsWith("224")) {
    return `+224 ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8, 10)} ${d.slice(10, 12)}`;
  }
  return d ? `+${d}` : input;
}

export function whatsappUrl(number: string, message: string): string {
  return `https://wa.me/${normalizePhone(number)}?text=${encodeURIComponent(message)}`;
}

export function buildOrderMessage(input: {
  title: string;
  priceGnf: number;
  orderNumber?: string;
  customerName?: string;
}): string {
  const lines = [
    "Bonjour Documenthèque, je souhaite commander :",
    `• Document : ${input.title}`,
    `• Prix : ${formatGNF(input.priceGnf)}`,
  ];
  if (input.orderNumber) lines.push(`• N° de commande : ${input.orderNumber}`);
  if (input.customerName) lines.push(`• Nom : ${input.customerName}`);
  lines.push("Merci de m'envoyer les instructions de dépôt Orange Money.");
  return lines.join("\n");
}

export type DownloadCheck = {
  orderStatus: OrderStatus;
  expiresAt: string;
  downloadCount: number;
  maxDownloads: number;
  hasFile: boolean;
};

/** Returns null when the download is allowed, otherwise the reason shown to the customer. */
export function downloadDenialReason(check: DownloadCheck, now: Date = new Date()): string | null {
  if (check.orderStatus !== "paye" && check.orderStatus !== "livre") {
    return "Le paiement de cette commande n'a pas été validé.";
  }
  if (new Date(check.expiresAt).getTime() <= now.getTime()) {
    return "Ce lien a expiré. Demandez un nouveau lien sur WhatsApp.";
  }
  if (check.downloadCount >= check.maxDownloads) {
    return "Ce lien a déjà été utilisé le nombre de fois autorisé. Demandez un nouveau lien sur WhatsApp.";
  }
  if (!check.hasFile) {
    return "Le fichier n'est pas encore disponible. Contactez-nous sur WhatsApp.";
  }
  return null;
}

export const PROOF_MAX_BYTES = 5 * 1024 * 1024;
export const PROOF_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PDF_MAX_BYTES = 50 * 1024 * 1024;
export const COVER_MAX_BYTES = 5 * 1024 * 1024;

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Conakry",
  });
}