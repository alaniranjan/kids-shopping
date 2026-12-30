"use client";

import { CircleCheck } from "lucide-react";
import { useStore } from "@/lib/store";

export default function Toast() {
  const { toast } = useStore();
  if (!toast) return null;
  return (
    <div role="status" className="animate-pop fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-bold text-white shadow-xl">
      <CircleCheck className="size-4 text-sun" /> {toast}
    </div>
  );
}
