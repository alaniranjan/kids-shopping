import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { SHOP, STORES } from "@/lib/config";
import Logo from "./Logo";

const cols = [
  { title: "Shop", links: [["All toys", "/products"], ["Offers", "/products?sort=discount"], ["New arrivals", "/products?sort=new"], ["Wishlist", "/wishlist"]] },
  { title: "Help", links: [["Track order", "/account"], ["Delivery area", "/#delivery"], ["My cart", "/cart"], ["My account", "/account"]] },
];

export default function Footer() {
  return (
    <footer className="mt-16 bg-ink text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">
            A happy toy shop for kids to play, learn and grow. Visit us in Yelahanka or order for home delivery.
          </p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h3 className="mb-3 font-display text-lg font-semibold">{c.title}</h3>
            <ul className="space-y-2 text-sm text-white/70">
              {c.links.map(([label, href]) => (
                <li key={href + label}><Link href={href} className="hover:text-sun">{label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <h3 className="mb-3 font-display text-lg font-semibold">Visit or contact us</h3>
          <ul className="space-y-2.5 text-sm text-white/70">
            {STORES.map((s) => (
              <li key={s.id} className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-sun" />{s.address}</li>
            ))}
            <li className="flex gap-2"><Phone className="size-4 shrink-0 text-sun" />{SHOP.phoneDisplay}</li>
            {SHOP.email && <li className="flex gap-2"><Mail className="size-4 shrink-0 text-sun" />{SHOP.email}</li>}
          </ul>
          <a
            href={`https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent("Hi Little Factory!")}`}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-mint px-4 py-2 text-sm font-extrabold hover:brightness-110"
          >
            <MessageCircle className="size-4" /> Chat on WhatsApp
          </a>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/50">
        © {new Date().getFullYear()} {SHOP.name}. Product listings shown are samples while our catalogue is being added. Product photos are stock images (<Link href="/image-credits" className="underline hover:text-sun">credits</Link>).
      </div>
    </footer>
  );
}
