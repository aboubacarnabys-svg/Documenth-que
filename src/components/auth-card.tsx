import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { Logo } from "@/components/logo";

export function AuthCard({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-secondary px-4 py-10">
      <Link to="/" aria-label="Documenthèque — accueil">
        <Logo />
      </Link>
      <main className="mt-6 w-full max-w-md rounded-2xl border bg-card p-6 shadow-sm">
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {intro ? <p className="mt-1 text-sm text-muted-foreground">{intro}</p> : null}
        <div className="mt-5">{children}</div>
      </main>
      <Link to="/" className="mt-5 text-sm font-medium text-primary underline">
        Retour au site
      </Link>
    </div>
  );
}