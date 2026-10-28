"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { deletePortfolioItem, getPortfolio, uploadPortfolioItem, type PortfolioItem } from "@/lib/queries/portfolio";
import { STYLES } from "@/lib/queries/services";
import { Button, Chip, Field, TextInput } from "@/components/ui";

const TEXTURES = ["3A", "3B", "3C", "4A", "4B", "4C"];

// Braiders add photos/videos of past work, each tagged with a style (and optionally a texture).
export default function PortfolioUploader({ braiderId }: { braiderId: string }) {
  const [supabase] = useState(() => createClient());
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [style, setStyle] = useState(STYLES[0]);
  const [texture, setTexture] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPortfolio(supabase, braiderId).then(setItems).catch(() => setError("Couldn't load your photos."));
  }, [supabase, braiderId]);

  async function handleUpload() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      await uploadPortfolioItem(supabase, braiderId, file, { style, texture, caption });
      setItems(await getPortfolio(supabase, braiderId));
      setFile(null);
      setCaption("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item: PortfolioItem) {
    await deletePortfolioItem(supabase, item);
    setItems(await getPortfolio(supabase, braiderId));
  }

  return (
    <section className="flex flex-col gap-5">
      <h2 className="font-display font-soft text-2xl font-semibold">Photos and videos of your work</h2>

      {items.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {items.map((item) => (
            <li key={item.id} className="relative overflow-hidden rounded-lg bg-latte">
              {item.media_type === "video" ? (
                <video src={item.media_url} className="aspect-square w-full object-cover" muted playsInline controls />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.media_url} alt={item.caption ?? item.style ?? "Braiding work"} className="aspect-square w-full object-cover" />
              )}
              <p className="truncate px-1.5 py-1 text-[11px] text-cocoa">{item.style}{item.texture ? ` · ${item.texture}` : ""}</p>
              <button
                type="button"
                onClick={() => handleDelete(item)}
                aria-label="Delete"
                className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-espresso/80 text-sm text-cream"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleUpload();
        }}
        className="flex flex-col gap-5 rounded-2xl bg-latte/50 p-5"
      >
        <Field label="Photo or short video" htmlFor="media">
          <input
            id="media"
            type="file"
            accept="image/*,video/*"
            required
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-cinnamon file:px-4 file:font-semibold file:text-white"
          />
        </Field>

        <Field label="Style shown" htmlFor="pstyle">
          <select id="pstyle" value={style} onChange={(e) => setStyle(e.target.value)} className="min-h-12 w-full rounded-[10px] border-[1.5px] border-toffee bg-card px-3.5 text-[15px]">
            {STYLES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>

        <Field label="Client's hair texture (optional)">
          <div className="flex flex-wrap gap-2">
            {TEXTURES.map((t) => (
              <Chip key={t} selected={texture === t} onClick={() => setTexture(texture === t ? null : t)}>
                {t}
              </Chip>
            ))}
          </div>
        </Field>

        <Field label="Caption (optional)" htmlFor="caption">
          <TextInput id="caption" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Medium knotless, waist length" />
        </Field>

        {error && <p role="alert" className="rounded-xl bg-card px-4 py-3 text-sm text-cocoa">{error}</p>}

        <Button type="submit" disabled={busy || !file}>
          {busy ? "Uploading…" : "Add to portfolio"}
        </Button>
      </form>
    </section>
  );
}
