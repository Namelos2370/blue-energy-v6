import type { Metadata } from 'next';
import { loadCatalogue } from '../../../lib/supabase';
import { isNoelNow, NOEL_PROMO } from '../../../lib/seasonal';
import GoToArticle from './GoToArticle';

export const revalidate = 600;
const SITE = 'https://blue-energy-store.vercel.app';

async function find(id: string) {
  const { products } = await loadCatalogue();
  return products.find((p) => String(p.id) === id);
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await find(id);
  if (!p) return { title: 'Blue Energy' };
  const noel = isNoelNow();
  const price = `${p.price.toLocaleString('fr-FR')} FCFA`;
  const title = noel ? `🎄 ${p.title} — ${price} | Blue Energy Spécial Noël` : `${p.title} — ${price} | Blue Energy`;
  const base = `${p.desc} Disponible en ${p.colors.join(', ')}.`;
  const description = noel ? `Une idée cadeau Blue Energy. ${base} ${NOEL_PROMO}` : base;
  const image = p.images[0];
  return {
    metadataBase: new URL(SITE),
    title,
    description,
    alternates: { canonical: `/produit/${p.id}` },
    openGraph: { type: 'website', url: `${SITE}/produit/${p.id}`, siteName: 'Blue Energy', locale: 'fr_FR', title, description, images: [{ url: image, width: 1200, height: 1500, alt: p.title }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await find(id);
  return (
    <main className="min-h-screen flex items-center justify-center bg-white text-[#0A1128] font-bold p-6 text-center">
      <GoToArticle id={id} />
      <span>{p ? `${p.title} — ouverture de la boutique Blue Energy…` : 'Ouverture de la boutique Blue Energy…'}</span>
    </main>
  );
}
