import type { Metadata } from "next";
import { Fredoka, Nunito } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { CatalogProvider } from "@/lib/catalog-context";
import { AuthProvider } from "@/lib/auth-client";
import { autoWhatsApp, currentCharges, currentDelivery, publishedProducts } from "@/lib/server/products";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ShopChrome from "@/components/ShopChrome";
import LocationModal from "@/components/LocationModal";
import Toast from "@/components/Toast";

const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka", weight: ["500", "600", "700"] });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito" });

export const metadata: Metadata = {
  title: "Little Factory | Toys, Games & Gifts in Yelahanka, Bengaluru",
  description: "Toys, games, dolls, RC cars and learning kits for every little explorer. Home delivery, express delivery nearby, and store pickup.",
};

// Products and orders change from the admin panel, so render pages on each request.
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [products, charges, delivery, auto] = await Promise.all([publishedProducts(), currentCharges(), currentDelivery(), autoWhatsApp()]);
  return (
    <html lang="en" className={`${fredoka.variable} ${nunito.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <CatalogProvider products={products} charges={charges} delivery={delivery} autoWhatsApp={auto}>
        <AuthProvider>
        <StoreProvider>
          <ShopChrome header={<Header />} footer={<Footer />}>{children}</ShopChrome>
          <LocationModal />
          <Toast />
        </StoreProvider>
        </AuthProvider>
        </CatalogProvider>
      </body>
    </html>
  );
}
