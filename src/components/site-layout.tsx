import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Facebook, MessageCircle } from "lucide-react";

import { Logo } from "@/components/logo";
import { ShareButton } from "@/components/share-button";
import { Button } from "@/components/ui/button";
import { formatPhone, whatsappUrl } from "@/lib/format";
import { siteQuery } from "@/lib/queries";

const NAV = [
  { to: "/", label: "Accueil" },
  { to: "/catalogue", label: "Catalogue" },
  { to: "/comment-payer", label: "Comment payer" },
  { to: "/preuve-de-paiement", label: "Envoyer une preuve" },
] as const;

const navClass =
  "whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium text-foreground/80 transition-colors hover:bg-secondary hover:text-foreground";
const navActive = { className: "bg-secondary text-foreground" };
const SHARE_TITLE = "Documenthèque — La bibliothèque à portée de clic";
const SHARE_TEXT = "Programmes scolaires, cours, sujets d'examens, corrigés et lectures pour les élèves, étudiants, enseignants et parents en Guinée.";

function ShareSiteButton() {
  return (
    <ShareButton
      label="Partager"
      path="/"
      title={SHARE_TITLE}
      text={SHARE_TEXT}
      variant="ghost"
      className={navClass}
    />
  );
}

export function SiteLayout({ children }: { children: ReactNode }) {
  const { data } = useSuspenseQuery(siteQuery);
  const { settings } = data;
  const wa = whatsappUrl(settings.whatsappNumber, "Bonjour Documenthèque, j'ai une question.");

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-brand focus:px-3 focus:py-2 focus:text-brand-foreground"
      >
        Aller au contenu
      </a>
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" aria-label="Documenthèque — accueil" className="min-w-0">
            <Logo />
          </Link>
          <nav aria-label="Navigation principale" className="hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className={navClass}
                activeProps={navActive}
                activeOptions={{ exact: n.to === "/" }}
              >
                {n.label}
              </Link>
            ))}
            <ShareSiteButton />
          </nav>
          <Button asChild variant="brand" size="sm" className="shrink-0 rounded-full">
            <a href={wa} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden="true" />
              WhatsApp
            </a>
          </Button>
        </div>
        <nav
          aria-label="Navigation mobile"
          className="flex gap-1 overflow-x-auto border-t px-3 py-1.5 md:hidden"
        >
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className={navClass}
              activeProps={navActive}
              activeOptions={{ exact: n.to === "/" }}
            >
              {n.label}
            </Link>
          ))}
          <ShareSiteButton />
        </nav>
      </header>

      <main id="contenu" className="flex-1">
        {children}
      </main>

      <footer className="mt-16 bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
          <div>
            <Logo inverted />
            <p className="mt-3 max-w-xs text-sm text-primary-foreground/80">
              La bibliothèque à portée de clic. Des documents scolaires et des lectures pour les
              élèves, étudiants, enseignants et parents en Guinée.
            </p>
          </div>
          <div className="text-sm">
            <h2 className="text-base font-bold">Nous contacter</h2>
            <ul className="mt-3 space-y-2 text-primary-foreground/85">
              <li>
                <a className="inline-flex items-center gap-2 hover:underline" href={wa} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="size-4" aria-hidden="true" />
                  WhatsApp : {formatPhone(settings.whatsappNumber)}
                </a>
              </li>
              {settings.facebookUrl ? (
                <li>
                  <a
                    className="inline-flex items-center gap-2 hover:underline"
                    href={settings.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Facebook className="size-4" aria-hidden="true" />
                    Notre page Facebook
                  </a>
                </li>
              ) : null}
              <li>Dépôts Orange Money : {settings.orangeMoneyNumber}</li>
            </ul>
          </div>
          <div className="text-sm">
            <h2 className="text-base font-bold">Liens utiles</h2>
            <ul className="mt-3 space-y-2">
              <li>
                <Link to="/catalogue" className="hover:underline">
                  Catalogue
                </Link>
              </li>
              <li>
                <Link to="/comment-payer" className="hover:underline">
                  Comment payer
                </Link>
              </li>
              <li>
                <Link to="/preuve-de-paiement" className="hover:underline">
                  Envoyer une preuve de paiement
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:underline">
                  Espace administrateur
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-primary-foreground/15 px-4 py-4 text-center text-xs text-primary-foreground/70">
          © {new Date().getFullYear()} Documenthèque. Paiement vérifié manuellement — aucun document
          n'est livré avant confirmation de l'encaissement.
        </div>
      </footer>
    </div>
  );
}