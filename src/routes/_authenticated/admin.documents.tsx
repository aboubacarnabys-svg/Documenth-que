import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { FileCheck2, FileWarning, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { RouteError } from "@/components/route-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  adminCategoriesQuery,
  adminDocumentsQuery,
  deleteDocument,
  pdfPreviewUrl,
  saveDocument,
  type AdminCategory,
  type AdminDocument,
} from "@/lib/admin-documents";
import { coverProblem, DESCRIPTION_MAX, documentProblem, parsePrice, pdfProblem, TITLE_MAX } from "@/lib/document-rules";
import { formatGNF } from "@/lib/format";

const DESC = "Gestion privée des documents de Documenthèque.";

export const Route = createFileRoute("/_authenticated/admin/documents")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(adminDocumentsQuery),
      context.queryClient.ensureQueryData(adminCategoriesQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Documents — Administration Documenthèque" },
      { name: "description", content: DESC },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Documents — Administration Documenthèque" },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DocumentsPage,
  errorComponent: RouteError,
  notFoundComponent: () => <p>Page introuvable.</p>,
});

const NONE = "aucun";
const message = (e: unknown) => (e instanceof Error ? e.message : "Une erreur est survenue. Réessayez.");
const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;

function DocumentsPage() {
  const { data: documents } = useSuspenseQuery(adminDocumentsQuery);
  const { data: categories } = useSuspenseQuery(adminCategoriesQuery);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  // null = closed, "new" = empty form, otherwise the document being edited.
  const [editing, setEditing] = useState<AdminDocument | "new" | null>(null);
  const [deleting, setDeleting] = useState<AdminDocument | null>(null);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin"] }),
      queryClient.invalidateQueries({ queryKey: ["documents"] }),
    ]);

  const remove = useMutation({
    mutationFn: deleteDocument,
    onSuccess: async () => {
      await refresh();
      toast.success("Document supprimé.");
      setDeleting(null);
    },
    onError: (e) => {
      toast.error(message(e));
      setDeleting(null);
    },
  });

  async function openPdf(path: string) {
    try {
      const url = await pdfPreviewUrl(path);
      if (!window.open(url, "_blank", "noopener")) window.location.assign(url);
    } catch (e) {
      toast.error(message(e));
    }
  }

  const names = new Map(categories.map((c) => [c.id, c.name]));
  const needle = search.trim().toLowerCase();
  const shown = needle ? documents.filter((d) => d.title.toLowerCase().includes(needle)) : documents;

  return (
    <>
      <div className="grid gap-3 sm:flex sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold">Documents</h1>
          <p className="mt-1 text-muted-foreground">
            {documents.length} document{documents.length > 1 ? "s" : ""}. Seuls les documents « Publié » sont
            visibles sur le site.
          </p>
        </div>
        <Button variant="brand" size="lg" className="shrink-0" onClick={() => setEditing("new")}>
          <Plus aria-hidden="true" />
          Ajouter un document
        </Button>
      </div>

      <div className="mt-5 grid gap-1.5">
        <Label htmlFor="recherche">Rechercher par titre</Label>
        <Input
          id="recherche"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Exemple : CP1"
          className="h-11 max-w-md bg-card"
        />
      </div>

      {shown.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed bg-card p-6 text-center text-muted-foreground">
          Aucun document ne correspond.
        </p>
      ) : (
        <ul className="mt-5 grid gap-3">
          {shown.map((d) => (
            <li key={d.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border bg-card p-3">
              {d.coverUrl ? (
                <img src={d.coverUrl} alt="" loading="lazy" className="h-24 w-[4.5rem] rounded-md object-cover" />
              ) : (
                <div aria-hidden="true" className="h-24 w-[4.5rem] rounded-md border-l-4 border-brand bg-primary" />
              )}
              <div className="min-w-0">
                <h2 className="text-base font-bold leading-snug">{d.title}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {[names.get(d.typeId ?? ""), names.get(d.subjectId ?? ""), names.get(d.levelId ?? "")]
                    .filter(Boolean)
                    .join(" · ") || "Sans catégorie"}
                </p>
                <p className="mt-1 font-display text-lg font-extrabold text-primary">{formatGNF(d.priceGnf)}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Badge variant={d.published ? "default" : "outline"}>{d.published ? "Publié" : "Brouillon"}</Badge>
                  {d.isExample ? (
                    <Badge className="bg-warning-soft text-warning-foreground hover:bg-warning-soft">Exemple</Badge>
                  ) : null}
                  {d.featured ? <Badge variant="secondary">À la une</Badge> : null}
                  {d.filePath ? (
                    <Badge variant="secondary">
                      <FileCheck2 className="mr-1 size-3.5" aria-hidden="true" />
                      PDF ajouté
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-brand text-foreground">
                      <FileWarning className="mr-1 size-3.5 text-brand" aria-hidden="true" />
                      PDF manquant
                    </Badge>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => setEditing(d)} aria-label={`Modifier ${d.title}`}>
                    <Pencil aria-hidden="true" />
                    Modifier
                  </Button>
                  {d.filePath ? (
                    <Button size="sm" variant="outline" onClick={() => void openPdf(d.filePath ?? "")}>
                      Voir le PDF
                    </Button>
                  ) : null}
                  <Button size="sm" variant="outline" onClick={() => setDeleting(d)} aria-label={`Supprimer ${d.title}`}>
                    <Trash2 aria-hidden="true" />
                    Supprimer
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => (open ? undefined : setEditing(null))}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
          {editing !== null ? (
            <Editor
              key={editing === "new" ? "new" : editing.id}
              doc={editing === "new" ? null : editing}
              categories={categories}
              onSaved={async () => {
                await refresh();
                toast.success("Document enregistré.");
                setEditing(null);
              }}
              onCancel={() => setEditing(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => (open ? undefined : setDeleting(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce document ?</AlertDialogTitle>
            <AlertDialogDescription>
              « {deleting?.title} » sera retiré définitivement, avec son PDF et sa couverture. Pour le masquer sans le
              perdre, passez-le plutôt en brouillon.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (deleting) remove.mutate(deleting);
              }}
            >
              {remove.isPending ? "Suppression…" : "Supprimer définitivement"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function CategorySelect({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: AdminCategory[];
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-11">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Aucun</SelectItem>
          {options.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function Editor({
  doc,
  categories,
  onSaved,
  onCancel,
}: {
  doc: AdminDocument | null;
  categories: AdminCategory[];
  onSaved: () => Promise<void>;
  onCancel: () => void;
}) {
  const [subject, setSubject] = useState(doc?.subjectId ?? NONE);
  const [type, setType] = useState(doc?.typeId ?? NONE);
  const [level, setLevel] = useState(doc?.levelId ?? NONE);
  const [published, setPublished] = useState(doc?.published ?? false);
  const [featured, setFeatured] = useState(doc?.featured ?? false);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: saveDocument,
    onSuccess: onSaved,
    onError: (e) => setError(message(e)),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const title = String(fd.get("title") ?? "");
    const description = String(fd.get("description") ?? "");
    const price = String(fd.get("price") ?? "");
    const pick = (name: string) => {
      const f = fd.get(name);
      return f instanceof File && f.size > 0 ? f : null;
    };
    const pdf = pick("pdf");
    const cover = pick("cover");
    const problem =
      documentProblem({ title, description, price }) ??
      (pdf ? pdfProblem(pdf) : null) ??
      (cover ? coverProblem(cover) : null);
    if (problem) return setError(problem);
    const id = (v: string) => (v === NONE ? null : v);
    save.mutate({
      id: doc?.id ?? null,
      title: title.trim(),
      description: description.trim(),
      subjectId: id(subject),
      typeId: id(type),
      levelId: id(level),
      priceGnf: parsePrice(price) ?? 0,
      published,
      featured,
      pdf,
      cover,
      previousCoverPath: doc?.coverPath ?? null,
      previousFilePath: doc?.filePath ?? null,
    });
  }

  const by = (kind: AdminCategory["kind"]) => categories.filter((c) => c.kind === kind);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{doc ? "Modifier le document" : "Ajouter un document"}</DialogTitle>
        <DialogDescription>
          Le PDF reste privé : il n'est remis au client qu'après validation de son paiement.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <div className="grid gap-1.5">
          <Label htmlFor="title">Titre</Label>
          <Input id="title" name="title" defaultValue={doc?.title ?? ""} maxLength={TITLE_MAX} className="h-11" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            name="description"
            defaultValue={doc?.description ?? ""}
            maxLength={DESCRIPTION_MAX}
            rows={4}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <CategorySelect id="type" label="Type" value={type} onChange={setType} options={by("type")} />
          <CategorySelect id="matiere" label="Matière" value={subject} onChange={setSubject} options={by("matiere")} />
          <CategorySelect id="niveau" label="Niveau" value={level} onChange={setLevel} options={by("niveau")} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="price">Prix en GNF</Label>
          <Input
            id="price"
            name="price"
            inputMode="numeric"
            defaultValue={doc ? String(doc.priceGnf) : ""}
            placeholder="40000"
            maxLength={12}
            className="h-11 max-w-48"
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="pdf">Fichier PDF (50 Mo maximum)</Label>
          <Input id="pdf" name="pdf" type="file" accept="application/pdf,.pdf" className="h-11" />
          <p className="text-xs text-muted-foreground">
            {doc?.fileName
              ? `Fichier actuel : ${doc.fileName} (${megabytes(doc.fileSize)}). Choisissez un fichier seulement pour le remplacer.`
              : "Aucun PDF pour l'instant : le document ne pourra pas être livré sans fichier."}
          </p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="cover">Image de couverture (JPG, PNG ou WebP, 5 Mo maximum)</Label>
          <Input id="cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp" className="h-11" />
          <p className="text-xs text-muted-foreground">
            {doc?.coverPath
              ? "Une couverture est déjà enregistrée. Choisissez une image seulement pour la remplacer."
              : "Facultatif : sans image, une couverture bleue avec le titre est affichée."}
          </p>
        </div>
        <div className="grid gap-3 rounded-xl border p-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <Label htmlFor="published" className="leading-snug">
              Publié
              <span className="block text-xs font-normal text-muted-foreground">Visible sur le site et commandable.</span>
            </Label>
            <Switch id="published" checked={published} onCheckedChange={setPublished} />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <Label htmlFor="featured" className="leading-snug">
              À la une
              <span className="block text-xs font-normal text-muted-foreground">
                Mis en avant sur la page d'accueil.
              </span>
            </Label>
            <Switch id="featured" checked={featured} onCheckedChange={setFeatured} />
          </div>
        </div>
        {error ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={save.isPending}>
            Annuler
          </Button>
          <Button type="submit" size="lg" disabled={save.isPending}>
            {save.isPending ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </div>
      </form>
    </>
  );
}