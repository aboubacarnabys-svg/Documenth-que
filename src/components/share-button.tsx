import { useState } from "react";
import { useHydrated } from "@tanstack/react-router";
import { Copy, Facebook, Mail, MessageCircle, MessagesSquare, Send, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { publicUrl, shareTargets, type ShareTarget } from "@/lib/share";

const ICONS: Record<ShareTarget["id"], typeof Share2> = {
  whatsapp: MessageCircle,
  facebook: Facebook,
  messenger: MessagesSquare,
  telegram: Send,
  email: Mail,
};

type Props = {
  /** Button label, e.g. « Partager ce document ». */
  label: string;
  /** Page to share, e.g. "/catalogue". */
  path: string;
  title: string;
  text: string;
  variant?: ButtonProps["variant"];
  className?: string;
};

export function ShareButton({ label, path, title, text, variant = "outline", className }: Props) {
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [touch, setTouch] = useState(false);

  async function onClick() {
    const link = publicUrl(path, window.location.origin);
    setUrl(link);
    setTouch(window.matchMedia("(pointer: coarse)").matches);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url: link });
        return;
      } catch (e) {
        // The visitor closed the share sheet: nothing to do.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    setOpen(true);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Lien copié.");
    } catch {
      toast.error("La copie automatique n'a pas fonctionné. Sélectionnez le lien affiché puis copiez-le.");
    }
  }

  // Messenger only has an app link, so it is offered on phones and tablets.
  const targets = shareTargets({ title, text, url }).filter((t) => t.id !== "messenger" || touch);

  return (
    <>
      <Button type="button" variant={variant} className={className} disabled={!hydrated} onClick={() => void onClick()}>
        <Share2 aria-hidden="true" />
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>{title}</DialogDescription>
          </DialogHeader>
          <ul className="grid grid-cols-2 gap-2">
            {targets.map((t) => {
              const Icon = ICONS[t.id];
              return (
                <li key={t.id}>
                  <Button asChild variant="outline" className="h-12 w-full justify-start">
                    <a href={t.href} target="_blank" rel="noopener noreferrer" aria-label={`Partager sur ${t.label}`}>
                      <Icon className="text-brand" aria-hidden="true" />
                      {t.label}
                    </a>
                  </Button>
                </li>
              );
            })}
          </ul>
          <div className="grid gap-1.5">
            <Label htmlFor="share-link">Lien à partager</Label>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <Input id="share-link" readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="h-11" />
              <Button type="button" variant="brand" className="h-11" onClick={() => void copy()}>
                <Copy aria-hidden="true" />
                Copier le lien
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}