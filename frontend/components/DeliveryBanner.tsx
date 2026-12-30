"use client";

import dynamic from "next/dynamic";
import { Bike, Clock, MapPin, Store, Zap } from "lucide-react";
import { useDelivery } from "@/lib/catalog-context";
import { hoursText } from "@/lib/delivery";
import { useStore } from "@/lib/store";

const ServiceMap = dynamic(() => import("@/components/map/ServiceMap"), { ssr: false, loading: () => <div className="h-72 animate-pulse rounded-3xl bg-white/10" /> });

// Homepage section: shows where we deliver before the customer picks a location.
export default function DeliveryBanner() {
  const { openLocation, location, ready } = useStore();
  const delivery = useDelivery();
  const express = delivery.zones.find((z) => z.kind === "express");
  return (
    <section id="delivery" className="grid items-center gap-6 rounded-[32px] bg-ink p-6 text-white md:grid-cols-[1fr_1.1fr] md:p-10">
      <div>
        <h2 className="font-display text-3xl font-semibold">Toys delivered to your door 🛵</h2>
        <p className="mt-2 max-w-lg text-white/70">
          We deliver inside the coloured areas on the map. Outside them? Order online and pick up from our Yelahanka store.
        </p>
        <ul className="mt-4 space-y-2 text-sm">
          <li className="flex gap-2"><Bike className="size-5 shrink-0 text-[#7db7f5]" /><span><b>Home delivery</b> — blue area, choose a time slot</span></li>
          {express && <li className="flex gap-2"><Zap className="size-5 shrink-0 text-[#ff9b5e]" /><span><b>Express delivery</b> — orange area{express.eta && `, ${express.eta.toLowerCase()}`}</span></li>}
          <li className="flex gap-2"><Store className="size-5 shrink-0 text-sun" /><span><b>Store pickup</b> — for everyone</span></li>
          <li className="flex gap-2"><Clock className="size-5 shrink-0 text-white/60" /><span>Open {hoursText(delivery.hours)}</span></li>
        </ul>
        <button onClick={() => openLocation(true)} className="mt-5 inline-flex items-center gap-2 rounded-full bg-sun px-6 py-3 font-extrabold text-ink hover:bg-sun-dark">
          <MapPin className="size-4" />
          {ready && location ? (location.deliverable ? "Delivery available ✓ — change" : "Check another location") : "Check my location"}
        </button>
      </div>
      <ServiceMap delivery={delivery} pin={ready ? location : null} className="h-72 md:h-80" />
    </section>
  );
}
