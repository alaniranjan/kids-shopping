import Link from "next/link";
import { EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12">
      <EmptyState emoji="🧸" title="Oops! Page not found" text="This toy seems to have rolled away." action={<Link href="/" className="rounded-full bg-sun px-6 py-3 font-extrabold">Go home</Link>} />
    </div>
  );
}
