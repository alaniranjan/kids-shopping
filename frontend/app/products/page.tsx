import { Suspense } from "react";
import ProductBrowser from "@/components/ProductBrowser";
import { Breadcrumb } from "@/components/ui";

export const metadata = { title: "Shop toys & games | Little Factory" };

export default function ProductsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <Breadcrumb items={[{ label: "Toys & Games" }]} />
      <div className="mt-3">
        <Suspense fallback={<p className="py-20 text-center text-slate-500">Loading toys…</p>}>
          <ProductBrowser mode="list" />
        </Suspense>
      </div>
    </div>
  );
}
