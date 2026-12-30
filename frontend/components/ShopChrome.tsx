"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Shop header/footer on customer pages; the admin panel gets a clean full screen.
export default function ShopChrome({ header, footer, children }: { header: ReactNode; footer: ReactNode; children: ReactNode }) {
  const path = usePathname() ?? "";
  const admin = path.startsWith("/admin") || path.startsWith("/invoice");
  if (admin) return <main>{children}</main>;
  return (<>{header}<main>{children}</main>{footer}</>);
}
