// Sharing helpers (safe to import anywhere). No account, key or paid service is involved:
// every target is a plain public share address opened by the visitor's own device.

/** Address of the published site, used when the page is opened from a private preview. */
export const PUBLIC_SITE_URL = "https://guinee-savoir-boutique.aboubacarnabys.workers.dev";

const PRIVATE_HOST = /^(localhost|127\.0\.0\.1)$|preview--|lovableproject\.com$/;

/** The public address of a page: previews and local addresses are replaced by the published site. */
export function publicUrl(path: string, origin: string): string {
  let base = PUBLIC_SITE_URL;
  try {
    const u = new URL(origin);
    if (u.protocol === "https:" && !PRIVATE_HOST.test(u.hostname)) base = u.origin;
  } catch {
    // keep the published address
  }
  return base + (path.startsWith("/") ? path : `/${path}`);
}

export type ShareContent = { title: string; text: string; url: string };
export type ShareTarget = { id: "whatsapp" | "facebook" | "messenger" | "telegram" | "email"; label: string; href: string };

export function shareTargets(c: ShareContent): ShareTarget[] {
  const e = encodeURIComponent;
  return [
    { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${e(`${c.text}\n${c.url}`)}` },
    { id: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${e(c.url)}` },
    { id: "messenger", label: "Messenger", href: `fb-messenger://share/?link=${e(c.url)}` },
    { id: "telegram", label: "Telegram", href: `https://t.me/share/url?url=${e(c.url)}&text=${e(c.text)}` },
    { id: "email", label: "E-mail", href: `mailto:?subject=${e(c.title)}&body=${e(`${c.text}\n\n${c.url}`)}` },
  ];
}