import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export function RouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">Cette page n'a pas pu s'afficher</h1>
      <p className="mt-2 text-muted-foreground">
        Vérifiez votre connexion internet puis réessayez.
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <Button
          onClick={() => {
            router.invalidate();
            reset();
          }}
        >
          Réessayer
        </Button>
        <Button asChild variant="outline">
          <a href="/">Accueil</a>
        </Button>
      </div>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">Document introuvable</h1>
      <p className="mt-2 text-muted-foreground">
        Ce document n'existe pas ou n'est plus disponible.
      </p>
      <Button asChild className="mt-6">
        <Link to="/catalogue">Voir le catalogue</Link>
      </Button>
    </div>
  );
}