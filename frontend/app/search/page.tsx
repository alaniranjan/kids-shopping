import { Suspense } from "react";
import ProductBrowser from "@/components/ProductBrowser";
import { Breadcrumb } from "@/components/ui";

export const metadata = { title: "Search | Little Factory" };

export default function SearchPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <Breadcrumb items={[{ label: "Search" }]} />
      <div className="mt-3">
        <Suspense fallback={<p className="py-20 text-center text-slate-500">Searching…</p>}>
          <ProductBrowser mode="search" />
        </Suspense>
      </div>
    </div>
  );
}
