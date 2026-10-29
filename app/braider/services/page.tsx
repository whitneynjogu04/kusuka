"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  addService,
  durationLabel,
  getServices,
  LENGTHS,
  priceLabel,
  removeService,
  SIZES,
  STYLES,
  type Service,
} from "@/lib/queries/services";
import { getPortfolio, uploadPortfolioItem, type PortfolioItem } from "@/lib/queries/portfolio";
import { Button, Field, TextInput } from "@/components/ui";
import PortfolioUploader from "@/components/PortfolioUploader";

const fieldBox =
  "min-h-12 w-full rounded-[10px] border-[1.5px] border-toffee bg-card px-3.5 text-[15px] focus:border-cinnamon focus:outline-none";

// Braiders describe each service in their own words, set the price, and add photos of it.
export default function BraiderServicesPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [braiderId, setBraiderId] = useState<string | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [photos, setPhotos] = useState<PortfolioItem[]>([]);

  // form
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [size, setSize] = useState("");
  const [length, setLength] = useState("");
  const [hairIncluded, setHairIncluded] = useState(false);
  const [price, setPrice] = useState("");
  const [priceType, setPriceType] = useState<"fixed" | "starting_at">("fixed");
  const [hrs, setHrs] = useState("3");
  const [mins, setMins] = useState("0");
  const [deposit, setDeposit] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [inputKey, setInputKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reload(id: string) {
    const [s, p] = await Promise.all([getServices(supabase, id), getPortfolio(supabase, id)]);
    setServices(s);
    setPhotos(p);
  }

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return router.replace("/login?as=braider");
      setBraiderId(data.user.id);
      const [s, p] = await Promise.all([getServices(supabase, data.user.id), getPortfolio(supabase, data.user.id)]);
      setServices(s);
      setPhotos(p);
    });
  }, [supabase, router]);

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  async function handleAdd() {
    if (!braiderId) return;
    const minutes = Number(hrs) * 60 + Number(mins);
    if (minutes <= 0) return setError("Add how long this service takes.");
    setBusy(true);
    setError(null);
    try {
      const serviceId = await addService(supabase, braiderId, {
        style: name.trim(),
        description: description.trim() || null,
        size: size.trim() || null,
        length: length.trim() || null,
        hair_included: hairIncluded,
        price_cents: Math.round(Number(price) * 100),
        price_type: priceType,
        duration_min: minutes,
        deposit_cents: Math.round(Number(deposit || 0) * 100),
      });
      for (const file of files) {
        await uploadPortfolioItem(supabase, braiderId, file, { style: name.trim(), texture: null, caption: "", serviceId });
      }
      await reload(braiderId);
      setName("");
      setDescription("");
      setSize("");
      setLength("");
      setHairIncluded(false);
      setPrice("");
      setPriceType("fixed");
      setHrs("3");
      setMins("0");
      setDeposit("");
      setFiles([]);
      setInputKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That service wasn't saved.");
    } finally {
      setBusy(false);
    }
  }

  async function addPhotos(service: Service, list: FileList | null) {
    if (!braiderId || !list?.length) return;
    setError(null);
    try {
      for (const file of Array.from(list)) {
        await uploadPortfolioItem(supabase, braiderId, file, { style: service.style, texture: null, caption: "", serviceId: service.id });
      }
      await reload(braiderId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    }
  }

  async function handleRemove(id: string) {
    if (!braiderId || !window.confirm("Remove this service?")) return;
    await removeService(supabase, id);
    await reload(braiderId);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-6 pb-12 pt-10">
      <Link href="/braider/dashboard" className="text-sm text-cocoa underline underline-offset-4">Back to dashboard</Link>
      <h1 className="font-display font-soft text-3xl font-semibold leading-tight">My services</h1>

      {error && <p role="alert" className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa">{error}</p>}

      {/* Service menu */}
      {services.length === 0 ? (
        <p className="rounded-xl bg-card px-4 py-6 text-center text-sm text-mocha">No services yet. Add your first one below.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {services.map((s) => {
            const pics = photos.filter((p) => p.service_id === s.id);
            return (
              <li key={s.id} className="flex flex-col gap-3 rounded-2xl border-[1.5px] border-sand bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-semibold">{s.style}</span>
                    {(s.size || s.length || s.hair_included) && (
                      <span className="text-sm text-mocha">
                        {[s.size, s.length, s.hair_included ? "hair included" : null].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </div>
                  <span className="whitespace-nowrap font-semibold">{priceLabel(s)}</span>
                </div>
                {s.description && <p className="text-sm leading-relaxed text-cocoa">{s.description}</p>}
                <p className="text-sm text-mocha">
                  {durationLabel(s.duration_min)} · deposit ${(s.deposit_cents / 100).toFixed(0)}
                </p>

                <div className="flex gap-2 overflow-x-auto pb-1">
                  {pics.map((p) =>
                    p.media_type === "video" ? (
                      <video key={p.id} src={p.media_url} className="h-20 w-20 flex-none rounded-lg object-cover" muted playsInline />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={p.id} src={p.media_url} alt={s.style} className="h-20 w-20 flex-none rounded-lg object-cover" />
                    ),
                  )}
                  <label className="flex h-20 w-20 flex-none cursor-pointer items-center justify-center rounded-lg border-[1.5px] border-dashed border-toffee text-center text-xs font-semibold text-cocoa hover:bg-latte">
                    + Add photos
                    <input type="file" accept="image/*,video/*" multiple className="sr-only" onChange={(e) => addPhotos(s, e.target.files)} />
                  </label>
                </div>

                <button type="button" onClick={() => handleRemove(s.id)} className="min-h-11 self-start text-sm text-cocoa underline underline-offset-4">
                  Remove service
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Add a service */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAdd();
        }}
        className="flex flex-col gap-5 rounded-2xl bg-latte/50 p-5"
      >
        <h2 className="text-lg font-semibold">Add a service</h2>

        <Field label="Service name" htmlFor="sname">
          <TextInput id="sname" list="style-suggestions" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Knotless box braids" />
          <datalist id="style-suggestions">
            {STYLES.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>

        <Field label="Description (optional)" htmlFor="sdesc">
          <textarea
            id="sdesc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What's included, hair colour/brand, wash, how long it lasts…"
            className={`${fieldBox} min-h-24 py-3`}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Size (optional)" htmlFor="ssize">
            <TextInput id="ssize" list="size-suggestions" value={size} onChange={(e) => setSize(e.target.value)} placeholder="Medium" />
            <datalist id="size-suggestions">
              {SIZES.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          <Field label="Length (optional)" htmlFor="slength">
            <TextInput id="slength" list="length-suggestions" value={length} onChange={(e) => setLength(e.target.value)} placeholder="Mid-back" />
            <datalist id="length-suggestions">
              {LENGTHS.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </Field>
        </div>

        <label className="flex min-h-11 items-center gap-3 text-[15px]">
          <input type="checkbox" checked={hairIncluded} onChange={(e) => setHairIncluded(e.target.checked)} className="h-5 w-5 accent-cinnamon" />
          Hair is included in the price
        </label>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Price ($)" htmlFor="sprice">
            <TextInput id="sprice" type="number" min={1} step="1" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder="180" />
          </Field>
          <Field label="Price type" htmlFor="sptype">
            <select id="sptype" value={priceType} onChange={(e) => setPriceType(e.target.value as "fixed" | "starting_at")} className={fieldBox}>
              <option value="fixed">Fixed</option>
              <option value="starting_at">Starting at</option>
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Hours" htmlFor="shrs">
            <select id="shrs" value={hrs} onChange={(e) => setHrs(e.target.value)} className={fieldBox}>
              {Array.from({ length: 13 }, (_, i) => (
                <option key={i} value={i}>{i}</option>
              ))}
            </select>
          </Field>
          <Field label="Minutes" htmlFor="smins">
            <select id="smins" value={mins} onChange={(e) => setMins(e.target.value)} className={fieldBox}>
              {[0, 15, 30, 45].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </Field>
          <Field label="Deposit ($)" htmlFor="sdep">
            <TextInput id="sdep" type="number" min={0} step="1" required value={deposit} onChange={(e) => setDeposit(e.target.value)} placeholder="40" />
          </Field>
        </div>

        <Field label="Photos of this style (optional)" htmlFor="sphotos">
          {previews.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {previews.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt={`New photo ${i + 1}`} className="h-20 w-20 flex-none rounded-lg object-cover" />
              ))}
            </div>
          )}
          <input
            key={inputKey}
            id="sphotos"
            type="file"
            accept="image/*,video/*"
            multiple
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            className="text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-cinnamon file:px-4 file:font-semibold file:text-white"
          />
        </Field>

        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Add service"}</Button>
      </form>

      {braiderId && (
        <div id="portfolio">
          <PortfolioUploader braiderId={braiderId} />
        </div>
      )}
    </main>
  );
}
