import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

const SITE = "https://blue-energy-store.vercel.app";
const TITLE = "Blue Energy | Streetwear premium made in Cameroon";
const DESC = "Hoodies, T-shirts, polos, casquettes et ensembles brodés Blue Energy. Elevate your standard. Livraison à Yaoundé, Douala et partout au Cameroun.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESC,
  applicationName: "Blue Energy",
  keywords: ["Blue Energy", "streetwear", "Cameroun", "Yaoundé", "hoodie", "T-shirt", "casquette", "ensemble jogging", "mode"],
  alternates: { canonical: "/" },
  icons: { icon: "/logo.jpeg", apple: "/logo.jpeg" },
  openGraph: {
    type: "website",
    url: SITE,
    siteName: "Blue Energy",
    locale: "fr_FR",
    title: TITLE,
    description: DESC,
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Blue Energy — Elevate your standard" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.jpg"] },
};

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
