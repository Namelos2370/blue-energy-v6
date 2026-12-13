import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { isNoelNow, NOEL_PROMO } from "../lib/seasonal";

const inter = Inter({ subsets: ["latin"] });

const SITE = "https://blue-energy-store.vercel.app";

// Régénéré toutes les heures : l'aperçu de partage passe tout seul en « spécial Noël » du 1er décembre au 6 janvier.
export const revalidate = 3600;

export function generateMetadata(): Metadata {
  const noel = isNoelNow();
  const title = noel ? "🎄 Blue Energy | Spécial Noël : offrez du style" : "Blue Energy | Streetwear premium made in Cameroon";
  const desc = noel
    ? `Joyeux Noël avec Blue Energy ! Hoodies, ensembles, T-shirts et casquettes brodés à offrir. ${NOEL_PROMO}`
    : "Hoodies, T-shirts, polos, casquettes et ensembles brodés Blue Energy. Elevate your standard. Livraison à Yaoundé, Douala et partout au Cameroun.";
  const image = noel ? "/og-noel.jpg" : "/og.jpg";
  return {
    metadataBase: new URL(SITE),
    title,
    description: desc,
    applicationName: "Blue Energy",
    keywords: ["Blue Energy", "streetwear", "Cameroun", "Yaoundé", "hoodie", "T-shirt", "casquette", "ensemble jogging", "mode", "cadeau Noël"],
    alternates: { canonical: "/" },
    icons: { icon: "/logo.jpeg", apple: "/logo.jpeg" },
    openGraph: {
      type: "website", url: SITE, siteName: "Blue Energy", locale: "fr_FR", title, description: desc,
      images: [{ url: image, width: 1200, height: 630, alt: "Blue Energy — Elevate your standard" }],
    },
    twitter: { card: "summary_large_image", title, description: desc, images: [image] },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
