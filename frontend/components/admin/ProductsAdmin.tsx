"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CircleAlert, Download, ImagePlus, LayoutGrid, List, Search, Trash2, Upload, X } from "lucide-react";
import { AGES, CATEGORIES, categoryName, rupees, type Product } from "@/lib/catalog";
import { api } from "@/lib/auth-client";
import { ProductImage } from "@/components/ui";
import { Badge, Button, Card, Empty, PageHeader, Tabs, field, label, td, th } from "./ui";

const PAGE = 50;
type Filter = "all" | "active" | "draft" | "low";

const stockText = (p: Product) =>
  p.stock === undefined ? (p.inStock ? "In stock" : "Out of stock") : p.stock === 0 ? "0 in stock" : `${p.stock} in stock`;

// ── Product list (master catalogue) ─────────────────────────────────────────
export function ProductsList({ notify, open }: { notify: (m: string) => void; open: (id: string) => void }) {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [tab, setTab] = useState<Filter>("all");
  const [view, setView] = useState<"list" | "category">("list");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(PAGE);
  const [importErrors, setImportErrors] = useState<string[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () => api<{ products: Product[] }>("/api/admin/products").then((d) => setProducts(d.products)).catch((e) => notify(e.message));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const all = products ?? [];
  const counts = {
    all: all.length,
    active: all.filter((p) => p.published !== false).length,
    draft: all.filter((p) => p.published === false).length,
    low: all.filter((p) => p.stock !== undefined && p.stock <= 5).length,
  };
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter((p) => {
      if (tab === "active" && p.published === false) return false;
      if (tab === "draft" && p.published !== false) return false;
      if (tab === "low" && !(p.stock !== undefined && p.stock <= 5)) return false;
      if (cat && p.category !== cat) return false;
      const hay = `${p.id} ${p.name} ${p.brand}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [all, q, cat, tab]);

  const patch = async (id: string, body: Partial<Product>) => {
    try {
      const { product } = await api<{ product: Product }>(`/api/admin/products/${id}`, body, "PATCH");
      setProducts((list) => list && list.map((p) => (p.id === id ? product : p)));
    } catch (e) { notify((e as Error).message); }
  };

  const bulk = async (body: { published?: boolean; inStock?: boolean }, done: string) => {
    try {
      const { changed } = await api<{ changed: number }>("/api/admin/products/bulk", { ids: [...selected], ...body });
      notify(`${changed} product${changed === 1 ? "" : "s"} ${done}`);
      setSelected(new Set());
      await load();
    } catch (e) { notify((e as Error).message); }
  };

  const importCsv = async (file: File) => {
    setImportErrors(null);
    const res = await fetch("/api/admin/products/import", { method: "POST", body: await file.text(), headers: { "Content-Type": "text/csv" } });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setImportErrors([...(d.errors ?? [d.error ?? "Upload failed."]), ...(d.errorCount > 20 ? [`…and ${d.errorCount - 20} more.`] : [])]);
    notify(`Import done: ${d.added} added, ${d.updated} updated`);
    await load();
  };

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const pageRows = shown.slice(0, limit);
  const allSel = pageRows.length > 0 && pageRows.every((p) => selected.has(p.id));

  return (
    <>
      <PageHeader
        title="Products"
        actions={<>
          <Button href="/api/admin/products/export"><Download className="size-4" />Export</Button>
          <Button onClick={() => fileRef.current?.click()}><Upload className="size-4" />Import</Button>
          <Button primary onClick={() => open("new")}>Add product</Button>
        </>}
      />
      <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importCsv(f); e.target.value = ""; }} />

      {importErrors && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <div className="flex items-center justify-between font-semibold"><span className="flex items-center gap-2"><CircleAlert className="size-4" />Import failed. Nothing was saved. Fix these rows and try again:</span><button onClick={() => setImportErrors(null)} aria-label="Close"><X className="size-4" /></button></div>
          <ul className="mt-2 list-disc space-y-0.5 pl-6">{importErrors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}

      <Card pad={false}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <Tabs<Filter> value={tab} onChange={(t) => { setTab(t); setLimit(PAGE); }} tabs={[
            { id: "all", label: "All", count: counts.all }, { id: "active", label: "Active", count: counts.active },
            { id: "draft", label: "Draft", count: counts.draft }, { id: "low", label: "Low stock", count: counts.low },
          ]} />
          <div className="mr-2 mt-2 flex rounded-lg border border-slate-200 p-0.5">
            <button onClick={() => setView("list")} aria-label="List view" title="List view" className={`rounded-md p-1.5 ${view === "list" ? "bg-slate-200/70" : ""}`}><List className="size-4" /></button>
            <button onClick={() => setView("category")} aria-label="Category view" title="Category view" className={`rounded-md p-1.5 ${view === "category" ? "bg-slate-200/70" : ""}`}><LayoutGrid className="size-4" /></button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-2">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input className={`${field} pl-8`} placeholder="Search products" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} />
          </div>
          <select className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-slate-900" value={cat} onChange={(e) => { setCat(e.target.value); setLimit(PAGE); }} aria-label="Category">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2">
            <span className="mr-1 text-sm font-semibold">{selected.size} selected</span>
            <Button small onClick={() => bulk({ published: true }, "set to active")}>Set as active</Button>
            <Button small onClick={() => bulk({ published: false }, "set to draft")}>Set as draft</Button>
            <Button small onClick={() => bulk({ inStock: false }, "marked out of stock")}>Mark out of stock</Button>
            <button onClick={() => setSelected(new Set())} className="ml-auto text-xs font-semibold text-slate-600 hover:underline">Clear selection</button>
          </div>
        )}

        {!products ? <p className="p-8 text-center text-sm text-slate-500">Loading…</p> : shown.length === 0 ? (
          <Empty title="No products found" text="Try changing the filters or search." />
        ) : view === "list" ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-slate-100 bg-slate-50/60">
                  <tr>
                    <th className={`${th} w-8`}><input type="checkbox" checked={allSel} onChange={() => setSelected(allSel ? new Set() : new Set(pageRows.map((p) => p.id)))} aria-label="Select all" /></th>
                    <th className={th}>Product</th><th className={th}>Status</th><th className={th}>Inventory</th><th className={th}>Category</th><th className={`${th} text-right`}>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((p) => (
                    <tr key={p.id} onClick={() => open(p.id)} className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50">
                      <td className={td} onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} aria-label={`Select ${p.name}`} /></td>
                      <td className={td}>
                        <div className="flex items-center gap-3">
                          <span className="size-10 shrink-0 overflow-hidden rounded-lg border border-slate-200"><ProductImage product={p} size="sm" /></span>
                          <span className="min-w-0"><span className="line-clamp-1 font-semibold text-slate-900">{p.name}</span><span className="text-xs text-slate-500">{p.id}</span></span>
                        </div>
                      </td>
                      <td className={td} onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => patch(p.id, { published: p.published === false })} title="Click to switch Active / Draft">
                          {p.published === false ? <Badge>Draft</Badge> : <Badge tone="green">Active</Badge>}
                        </button>
                      </td>
                      <td className={td} onClick={(e) => e.stopPropagation()}><StockCell product={p} onSave={(stock) => patch(p.id, { stock })} /></td>
                      <td className={`${td} text-slate-600`}>{categoryName(p.category)}</td>
                      <td className={`${td} text-right`}>{rupees(p.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-3 py-2 text-xs text-slate-500">
              <span>Showing {pageRows.length} of {shown.length}</span>
              {shown.length > limit && <Button small onClick={() => setLimit(limit + PAGE)}>Load more</Button>}
            </div>
          </>
        ) : (
          <div className="divide-y divide-slate-100">
            {CATEGORIES.map((c) => {
              const items = shown.filter((p) => p.category === c.slug);
              if (!items.length) return null;
              const active = items.filter((p) => p.published !== false).length;
              const units = items.reduce((s, p) => s + (p.stock ?? 0), 0);
              return (
                <div key={c.slug} className="p-4">
                  <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
                    <h3 className="font-semibold text-slate-900">{c.emoji} {c.name}</h3>
                    <span className="text-xs text-slate-500">{items.length} products · {active} active · {units} units in stock</span>
                    {items.length > 12 && <button onClick={() => { setView("list"); setCat(c.slug); }} className="ml-auto text-xs font-semibold text-slate-700 hover:underline">View all {items.length}</button>}
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                    {items.slice(0, 12).map((p) => (
                      <button key={p.id} onClick={() => open(p.id)} className="group rounded-lg border border-slate-200 p-1.5 text-left hover:border-slate-400">
                        <div className="aspect-square overflow-hidden rounded-md"><ProductImage product={p} size="sm" /></div>
                        <p className="mt-1.5 line-clamp-1 text-xs font-semibold">{p.name}</p>
                        <div className="mt-1 flex items-center justify-between gap-1">
                          <span className="text-xs text-slate-600">{rupees(p.price)}</span>
                          {p.published === false ? <Badge>Draft</Badge> : <Badge tone="green">Active</Badge>}
                        </div>
                        <p className={`mt-0.5 text-[11px] ${p.stock === 0 ? "text-rose-600" : "text-slate-500"}`}>{stockText(p)}</p>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
      <p className="mt-3 text-xs text-slate-500">Tip: <b>Export</b> the catalogue, change prices or stock in Excel or Google Sheets, then <b>Import</b> it back. Rows with an id update that product; rows without an id add new products.</p>
    </>
  );
}

function StockCell({ product, onSave }: { product: Product; onSave: (n: number) => void }) {
  const [v, setV] = useState(String(product.stock ?? ""));
  useEffect(() => setV(String(product.stock ?? "")), [product.stock]);
  const save = () => { const n = Math.floor(Number(v)); if (v !== "" && n >= 0 && n !== product.stock) onSave(n); else setV(String(product.stock ?? "")); };
  const tone = product.stock === 0 ? "border-rose-300 text-rose-700" : product.stock !== undefined && product.stock <= 5 ? "border-amber-300 text-amber-700" : "border-slate-300";
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <input value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ""))} onBlur={save} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        inputMode="numeric" aria-label={`Stock for ${product.name}`} className={`w-14 rounded-md border bg-white px-2 py-0.5 text-right outline-none focus:border-slate-900 ${tone}`} />
      <span className={product.stock === 0 ? "text-rose-600" : "text-slate-500"}>in stock</span>
    </span>
  );
}

// ── Product page (add / edit) ───────────────────────────────────────────────
type Draft = Partial<Product> & { name: string };
const blank: Draft = { name: "", category: CATEGORIES[0].slug, age: "3-5", price: 0, mrp: 0, stock: 10, published: false, brand: "Little Factory" };

export function ProductDetail({ id, notify, back, open }: { id: string; notify: (m: string) => void; back: () => void; open: (id: string) => void }) {
  const isNew = id === "new";
  const [p, setP] = useState<Draft | null>(isNew ? blank : null);
  const [saved, setSaved] = useState<string>(isNew ? JSON.stringify(blank) : "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isNew) return;
    api<{ products: Product[] }>("/api/admin/products").then((d) => {
      const found = d.products.find((x) => x.id === id);
      if (!found) { notify("Product not found"); back(); return; }
      setP(found); setSaved(JSON.stringify(found));
    }).catch((e) => notify(e.message));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return <p className="p-8 text-center text-sm text-slate-500">Loading…</p>;
  const dirty = JSON.stringify(p) !== saved;
  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((x) => (x ? { ...x, [k]: v } : x));
  const num = (v: string) => Number(v.replace(/\D/g, "")) || 0;

  const upload = async (file: File) => {
    const fd = new FormData(); fd.append("file", file);
    setBusy(true);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(d.error ?? "Upload failed.");
    set("image", d.url);
  };

  const save = async () => {
    setError(null); setBusy(true);
    try {
      const body = { name: p.name, category: p.category, brand: p.brand, age: p.age, price: p.price, mrp: p.mrp, stock: p.stock, published: p.published === true, bestseller: !!p.bestseller, isNew: !!p.isNew, image: p.image ?? "", description: p.description ?? "", emoji: p.emoji };
      const { product } = isNew ? await api<{ product: Product }>("/api/admin/products", body) : await api<{ product: Product }>(`/api/admin/products/${id}`, body, "PATCH");
      setP(product); setSaved(JSON.stringify(product));
      notify(isNew ? "Product created" : "Product saved");
      if (isNew) open(product.id);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };

  const remove = async () => {
    if (!confirm(`Delete "${p.name}"? This can't be undone. Past orders keep their details.`)) return;
    try { await api(`/api/admin/products/${id}`, undefined, "DELETE"); notify("Product deleted"); back(); } catch (e) { notify((e as Error).message); }
  };

  const preview = { ...p, emoji: p.emoji ?? CATEGORIES.find((c) => c.slug === p.category)?.emoji ?? "🧸", color: p.color ?? "#FFE8A3" } as Product;
  const margin = p.mrp && p.price && p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;

  return (
    <>
      <PageHeader
        title={isNew ? "Add product" : p.name || "Untitled product"}
        back={back}
        sub={!isNew && <span className="flex items-center gap-2">{p.published === false ? <Badge>Draft</Badge> : <Badge tone="green">Active</Badge>}<span>{p.id}</span></span>}
        actions={<>
          {dirty && <span className="text-xs text-slate-500">Unsaved changes</span>}
          {!isNew && <a href={`/products/${p.slug}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-slate-700 hover:underline">View in shop</a>}
          <Button primary onClick={save} disabled={busy || !dirty}>{busy ? "Saving…" : "Save"}</Button>
        </>}
      />
      {error && <p className="mb-4 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><CircleAlert className="size-4 shrink-0" />{error}</p>}

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <Card>
            <label className={label} htmlFor="pname">Title</label>
            <input id="pname" className={field} value={p.name} onChange={(e) => set("name", e.target.value)} placeholder="Wooden train set" />
            <label className={`${label} mt-4`} htmlFor="pdesc">Description</label>
            <textarea id="pdesc" className={field} rows={5} value={p.description ?? ""} onChange={(e) => set("description", e.target.value)} placeholder="What is it, what's in the box, who is it for…" />
          </Card>

          <Card title="Media">
            <div className="flex flex-wrap items-start gap-4">
              <div className="size-36 overflow-hidden rounded-lg border border-slate-200"><ProductImage product={preview} size="md" /></div>
              <div className="space-y-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-slate-400 px-4 py-6 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  <ImagePlus className="size-5" />{p.image ? "Replace photo" : "Upload photo"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
                </label>
                <p className="text-xs text-slate-500">JPG, PNG or WebP, up to 5 MB</p>
                {p.image && <button onClick={() => set("image", undefined)} className="text-xs font-semibold text-rose-600 hover:underline">Remove photo</button>}
              </div>
            </div>
          </Card>

          <Card title="Pricing">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className={label} htmlFor="price">Price (₹)</label><input id="price" className={field} inputMode="numeric" value={p.price || ""} onChange={(e) => set("price", num(e.target.value))} /></div>
              <div><label className={label} htmlFor="mrp">Compare-at price / MRP (₹)</label><input id="mrp" className={field} inputMode="numeric" value={p.mrp || ""} onChange={(e) => set("mrp", num(e.target.value))} /></div>
            </div>
            {margin > 0 && <p className="mt-2 text-xs text-slate-500">Customers see {margin}% off.</p>}
          </Card>

          <Card title="Inventory">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className={label} htmlFor="stock">Quantity in stock</label><input id="stock" className={field} inputMode="numeric" value={p.stock ?? ""} onChange={(e) => set("stock", e.target.value === "" ? undefined : num(e.target.value))} /></div>
              <div><label className={label}>SKU</label><input className={`${field} bg-slate-50`} value={isNew ? "Assigned when saved" : p.id ?? ""} readOnly /></div>
            </div>
            <p className="mt-2 text-xs text-slate-500">Orders reduce stock automatically. At 0 the product shows as out of stock.</p>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Status">
            <select className={field} value={p.published === true || (p.published === undefined && !isNew) ? "active" : "draft"} onChange={(e) => set("published", e.target.value === "active")} aria-label="Status">
              <option value="active">Active</option><option value="draft">Draft</option>
            </select>
            <p className="mt-2 text-xs text-slate-500">Active products are visible to customers. Drafts are hidden.</p>
          </Card>

          <Card title="Product organization">
            <label className={label} htmlFor="cat">Category</label>
            <select id="cat" className={field} value={p.category} onChange={(e) => set("category", e.target.value)}>{CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
            <label className={`${label} mt-3`} htmlFor="brand">Brand</label>
            <input id="brand" className={field} value={p.brand ?? ""} onChange={(e) => set("brand", e.target.value)} />
            <label className={`${label} mt-3`} htmlFor="age">Age group</label>
            <select id="age" className={field} value={p.age} onChange={(e) => set("age", e.target.value)}>{AGES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select>
          </Card>

          <Card title="Highlights">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!p.bestseller} onChange={(e) => set("bestseller", e.target.checked)} />Bestseller</label>
            <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={!!p.isNew} onChange={(e) => set("isNew", e.target.checked)} />New arrival</label>
          </Card>

          {!isNew && <Button danger onClick={remove}><Trash2 className="size-4" />Delete product</Button>}
        </div>
      </div>
    </>
  );
}
