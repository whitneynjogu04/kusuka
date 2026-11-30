"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { BraiderNav } from "@/components/AppNav";
import { braiderPageRedirect } from "@/lib/queries/braiders";
import { addService, durationLabel, getServices, LENGTHS, priceLabel, removeService, SIZES, STYLES, type Service } from "@/lib/queries/services";
import { addCategory, deleteCategory, getCategories, moveServiceToCategory, renameCategory, type Category } from "@/lib/queries/categories";
import { getPortfolio, uploadPortfolioItem, type PortfolioItem } from "@/lib/queries/portfolio";
import { Button, Field, TextInput } from "@/components/ui";
import PortfolioUploader from "@/components/PortfolioUploader";

const box = "min-h-12 w-full rounded-[10px] border-[1.5px] border-toffee bg-card px-3.5 text-[15px] focus:border-cinnamon focus:outline-none";
const CATEGORY_IDEAS = ["Braids", "Twists", "Locs", "Weaves + sew-ins", "Hair included deals", "Kids", "Maintenance + styling"];

// Braiders build their own menu: categories they name, services inside them, photos on each service.
export default function BraiderServicesPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [braiderId, setBraiderId] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [photos, setPhotos] = useState<PortfolioItem[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [error, setError] = useState<string | null>(null);

  // add-service form
  const [categoryId, setCategoryId] = useState("");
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

  async function load(id: string) {
    const [c, s, p] = await Promise.all([getCategories(supabase, id), getServices(supabase, id), getPortfolio(supabase, id)]);
    return { c, s, p };
  }
  async function reload() {
    if (!braiderId) return;
    const { c, s, p } = await load(braiderId);
    setCategories(c);
    setServices(s);
    setPhotos(p);
  }

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return router.replace("/login?as=braider");
      const away = await braiderPageRedirect(supabase, data.user.id);
      if (away) return router.replace(away); // clients go home, new braiders finish joining
      setBraiderId(data.user.id);
      const [c, s, p] = await Promise.all([
        getCategories(supabase, data.user.id),
        getServices(supabase, data.user.id),
        getPortfolio(supabase, data.user.id),
      ]);
      setCategories(c);
      setServices(s);
      setPhotos(p);
    });
  }, [supabase, router]);

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  async function run(fn: () => Promise<void>) {
    setError(null);
    try {
      await fn();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't save. Try again.");
    }
  }

  async function handleAddCategory(nameToAdd: string) {
    if (!braiderId || !nameToAdd.trim()) return;
    await run(async () => {
      const id = await addCategory(supabase, braiderId, nameToAdd.trim(), categories.length);
      setCategoryId(id);
      setNewCategory("");
    });
  }

  async function handleAddService() {
    if (!braiderId) return;
    const minutes = Number(hrs) * 60 + Number(mins);
    if (minutes <= 0) return setError("Add how long this service takes.");
    setBusy(true);
    await run(async () => {
      const serviceId = await addService(supabase, braiderId, {
        category_id: categoryId || null,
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
    });
    setBusy(false);
  }

  const groups: { category: Category | null; items: Service[] }[] = [
    ...categories.map((c) => ({ category: c, items: services.filter((s) => s.category_id === c.id) })),
    { category: null, items: services.filter((s) => !s.category_id || !categories.some((c) => c.id === s.category_id)) },
  ];

  return (
    <>
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-6 pb-28 pt-10">
      <Link href="/braider/dashboard" className="text-sm text-cocoa underline underline-offset-4">Back to dashboard</Link>
      <h1 className="font-display font-soft text-3xl font-semibold leading-tight">My service menu</h1>
      <p className="-mt-3 text-sm text-mocha">Group your services into categories, the way clients will see them.</p>

      {error && <p role="alert" className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa">{error}</p>}

      {/* Categories */}
      <section className="flex flex-col gap-3 rounded-2xl bg-latte/50 p-5">
        <h2 className="text-lg font-semibold">Categories</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAddCategory(newCategory);
          }}
          className="flex gap-2"
        >
          <div className="flex-1">
            <TextInput aria-label="New category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="e.g. Braids, Hair included deals" />
          </div>
          <button type="submit" className="min-h-12 rounded-xl bg-cinnamon px-4 font-semibold text-white">Add</button>
        </form>
        {categories.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {CATEGORY_IDEAS.map((idea) => (
              <button key={idea} type="button" onClick={() => handleAddCategory(idea)} className="min-h-10 rounded-full border-[1.5px] border-toffee bg-card px-3 text-sm">
                + {idea}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Menu */}
      {groups.map(({ category, items }) =>
        category || items.length ? (
          <section key={category?.id ?? "other"} className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-sand pb-2">
              <h2 className="font-display text-xl font-semibold uppercase tracking-wide text-cocoa">{category?.name ?? "Other services"}</h2>
              {category && (
                <div className="flex gap-3 text-sm">
                  <button
                    type="button"
                    className="min-h-11 text-cocoa underline underline-offset-4"
                    onClick={() => {
                      const next = window.prompt("Rename category", category.name);
                      if (next?.trim()) run(() => renameCategory(supabase, category.id, next.trim()));
                    }}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    className="min-h-11 text-cocoa underline underline-offset-4"
                    onClick={() => window.confirm(`Delete "${category.name}"? Its services move to Other services.`) && run(() => deleteCategory(supabase, category.id))}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
            {items.length === 0 && <p className="text-sm text-mocha">No services here yet.</p>}
            {items.map((s) => (
              <ServiceCard
                key={s.id}
                service={s}
                photos={photos.filter((p) => p.service_id === s.id)}
                categories={categories}
                onMove={(cat) => run(() => moveServiceToCategory(supabase, s.id, cat))}
                onRemove={() => window.confirm("Remove this service?") && run(() => removeService(supabase, s.id))}
                onAddPhotos={(list) =>
                  braiderId &&
                  run(async () => {
                    for (const file of Array.from(list)) {
                      await uploadPortfolioItem(supabase, braiderId, file, { style: s.style, texture: null, caption: "", serviceId: s.id });
                    }
                  })
                }
              />
            ))}
          </section>
        ) : null,
      )}

      {/* Add a service */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAddService();
        }}
        className="flex flex-col gap-5 rounded-2xl bg-latte/50 p-5"
      >
        <h2 className="text-lg font-semibold">Add a service</h2>

        <Field label="Category" htmlFor="scat">
          <select id="scat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={box}>
            <option value="">Other services</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>

        <Field label="Service name" htmlFor="sname">
          <TextInput id="sname" list="style-suggestions" required value={name} onChange={(e) => setName(e.target.value)} placeholder='e.g. 16" closure sew-in, hair included' />
          <datalist id="style-suggestions">
            {STYLES.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>

        <Field label="Description (optional)" htmlFor="sdesc">
          <textarea id="sdesc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What's included: hair brand and length, wash, braid down, styling…" className={`${box} min-h-28 py-3`} />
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
            <select id="sptype" value={priceType} onChange={(e) => setPriceType(e.target.value as "fixed" | "starting_at")} className={box}>
              <option value="fixed">Fixed</option>
              <option value="starting_at">Starting at</option>
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Hours" htmlFor="shrs">
            <select id="shrs" value={hrs} onChange={(e) => setHrs(e.target.value)} className={box}>
              {Array.from({ length: 13 }, (_, i) => (
                <option key={i} value={i}>{i}</option>
              ))}
            </select>
          </Field>
          <Field label="Minutes" htmlFor="smins">
            <select id="smins" value={mins} onChange={(e) => setMins(e.target.value)} className={box}>
              {[0, 10, 15, 20, 30, 40, 45, 50].map((m) => (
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
      <BraiderNav />
    </>
  );
}

function ServiceCard({
  service: s,
  photos,
  categories,
  onMove,
  onRemove,
  onAddPhotos,
}: {
  service: Service;
  photos: PortfolioItem[];
  categories: Category[];
  onMove: (categoryId: string | null) => void;
  onRemove: () => void;
  onAddPhotos: (files: FileList) => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border-[1.5px] border-sand bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-semibold">{s.style}</span>
          <span className="text-sm text-mocha">
            {durationLabel(s.duration_min)} @ {priceLabel(s)}
            {s.hair_included ? " · hair included" : ""}
          </span>
        </div>
      </div>
      {s.description && <p className="line-clamp-3 text-sm leading-relaxed text-cocoa">{s.description}</p>}

      <div className="flex gap-2 overflow-x-auto pb-1">
        {photos.map((p) =>
          p.media_type === "video" ? (
            <video key={p.id} src={p.media_url} className="h-20 w-20 flex-none rounded-lg object-cover" muted playsInline />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.id} src={p.media_url} alt={s.style} className="h-20 w-20 flex-none rounded-lg object-cover" />
          ),
        )}
        <label className="flex h-20 w-20 flex-none cursor-pointer items-center justify-center rounded-lg border-[1.5px] border-dashed border-toffee text-center text-xs font-semibold text-cocoa hover:bg-latte">
          + Add photos
          <input type="file" accept="image/*,video/*" multiple className="sr-only" onChange={(e) => e.target.files?.length && onAddPhotos(e.target.files)} />
        </label>
      </div>

      <div className="flex items-center justify-between gap-3">
        <select
          aria-label="Move to category"
          value={s.category_id ?? ""}
          onChange={(e) => onMove(e.target.value || null)}
          className="min-h-11 rounded-[10px] border-[1.5px] border-toffee bg-card px-2 text-sm"
        >
          <option value="">Other services</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <button type="button" onClick={onRemove} className="min-h-11 text-sm text-cocoa underline underline-offset-4">
          Remove
        </button>
      </div>
    </div>
  );
}
