"use client";
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Les robots de partage (WhatsApp, Facebook) lisent l'aperçu de la page ; les visiteurs sont envoyés vers la boutique avec la fiche ouverte.
export default function GoToArticle({ id }: { id: string }) {
  const router = useRouter();
  useEffect(() => { router.replace(`/?article=${encodeURIComponent(id)}`); }, [router, id]);
  return null;
}
