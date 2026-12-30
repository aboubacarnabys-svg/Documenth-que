import { Link } from "@tanstack/react-router";

import { Badge } from "@/components/ui/badge";
import type { DocumentDTO } from "@/lib/catalog.server";
import { formatGNF } from "@/lib/format";
import { cn } from "@/lib/utils";

export function DocumentCover({
  doc,
  className,
  priority = false,
}: {
  doc: Pick<DocumentDTO, "title" | "coverUrl" | "type" | "level">;
  className?: string;
  priority?: boolean;
}) {
  if (doc.coverUrl) {
    return (
      <img
        src={doc.coverUrl}
        alt={`Couverture : ${doc.title}`}
        loading={priority ? "eager" : "lazy"}
        className={cn("aspect-[3/4] w-full rounded-lg object-cover shadow-book", className)}
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative flex aspect-[3/4] w-full flex-col justify-between overflow-hidden rounded-lg bg-primary p-4 pl-6 text-primary-foreground shadow-book",
        className,
      )}
    >
      <span className="absolute inset-y-0 left-0 w-2.5 bg-brand" />
      <span className="text-[0.65rem] font-semibold uppercase tracking-widest text-primary-foreground/70">
        {doc.type ?? "Document"}
      </span>
      <span className="font-display text-lg font-bold leading-tight line-clamp-4">{doc.title}</span>
      <span className="self-start rounded-full bg-brand px-2.5 py-0.5 text-xs font-bold text-brand-foreground">
        {doc.level ?? "Documenthèque"}
      </span>
    </div>
  );
}

export function DocumentCard({ doc }: { doc: DocumentDTO }) {
  return (
    <Link
      to="/documents/$id"
      params={{ id: doc.id }}
      className="group flex flex-col rounded-xl border bg-card p-3 transition-shadow hover:shadow-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
    >
      <DocumentCover doc={doc} />
      <div className="mt-3 flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap gap-1">
          {doc.isExample ? (
            <Badge className="bg-warning-soft text-warning-foreground hover:bg-warning-soft">Exemple</Badge>
          ) : null}
          {doc.subject ? <Badge variant="secondary">{doc.subject}</Badge> : null}
          {doc.level ? <Badge variant="outline">{doc.level}</Badge> : null}
        </div>
        <h3 className="text-base font-bold leading-snug group-hover:underline">{doc.title}</h3>
        <p className="mt-auto pt-1 text-lg font-extrabold text-primary">{formatGNF(doc.priceGnf)}</p>
      </div>
    </Link>
  );
}