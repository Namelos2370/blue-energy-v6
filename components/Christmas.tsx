"use client";
import React, { useEffect, useRef, useState } from 'react';
import { Gift } from 'lucide-react';
import { Product } from '../data/store';

// Mode Noël : actif automatiquement du 1er décembre au 6 janvier.
// Aperçu / forçage : ajouter ?noel=1 (ou ?noel=0 pour couper) à l'adresse du site.
export function useChristmas() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('noel');
    if (p === '1') return setOn(true);
    if (p === '0') return setOn(false);
    const d = new Date();
    const m = d.getMonth(), day = d.getDate();
    setOn(m === 11 || (m === 0 && day <= 6));
  }, []);
  return on;
}

export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    let w = 0, h = 0, raf = 0;
    const resize = () => { w = cv.width = window.innerWidth; h = cv.height = window.innerHeight; };
    resize(); window.addEventListener('resize', resize);
    const n = window.innerWidth < 640 ? 35 : 80;
    const flakes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2.6, s: 0.4 + Math.random() * 1.1, d: Math.random() * Math.PI * 2 }));
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.shadowColor = 'rgba(120,160,255,0.7)'; ctx.shadowBlur = 4;
      for (const f of flakes) {
        f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.5;
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);
  return <canvas ref={ref} aria-hidden className="fixed inset-0 w-full h-full pointer-events-none z-[55]" />;
}

// Guirlande lumineuse sous la barre du haut
export function Lights() {
  const colors = ['#ef4444', '#facc15', '#22c55e', '#60a5fa'];
  return (
    <div aria-hidden className="fixed top-8 left-0 w-full h-3 z-[59] pointer-events-none flex justify-between overflow-hidden px-1">
      {Array.from({ length: 40 }).map((_, i) => (
        <span key={i} className="noel-light shrink-0 mt-0.5 w-2 h-2 rounded-full" style={{ backgroundColor: colors[i % 4], color: colors[i % 4], animationDelay: `${(i % 7) * 0.3}s` }} />
      ))}
    </div>
  );
}

export function NoelHero() {
  const [t, setT] = useState<{ d: number; h: number; m: number } | null>(null);
  useEffect(() => {
    const calc = () => {
      const now = new Date();
      let xmas = new Date(now.getFullYear(), 11, 25, 0, 0, 0);
      if (now > xmas) return setT(null);
      const diff = xmas.getTime() - now.getTime();
      setT({ d: Math.floor(diff / 864e5), h: Math.floor(diff / 36e5) % 24, m: Math.floor(diff / 6e4) % 60 });
    };
    calc(); const i = setInterval(calc, 30000); return () => clearInterval(i);
  }, []);
  return (
    <div className="mb-6 flex flex-col items-center gap-3">
      <div className="inline-flex items-center gap-2 bg-gradient-to-r from-red-700 to-red-600 text-white px-5 py-2 rounded-full shadow-lg text-xs md:text-sm font-black tracking-widest uppercase">🎄 Joyeuses fêtes avec Blue Energy 🎁</div>
      {t && (
        <div className="flex gap-3 text-center" aria-label="Compte à rebours avant Noël">
          {[[t.d, 'jours'], [t.h, 'heures'], [t.m, 'min']].map(([v, l]) => (
            <div key={l as string} className="bg-white border border-red-100 rounded-2xl px-4 py-2 shadow-sm min-w-[64px]">
              <div className="text-2xl font-black text-red-600 leading-none">{String(v).padStart(2, '0')}</div>
              <div className="text-[10px] uppercase tracking-widest text-gray-400 font-bold mt-1">{l}</div>
            </div>
          ))}
          <div className="self-center text-xs font-bold text-gray-400 uppercase tracking-widest text-left leading-tight">avant<br />Noël</div>
        </div>
      )}
    </div>
  );
}

export function GiftIdeas({ products, onOpen }: { products: Product[]; onOpen: (p: Product) => void }) {
  const inStock = products.filter(p => p.stock > 0);
  const tiers: { label: string; sub: string; pick?: Product }[] = [
    { label: 'Petit cadeau', sub: "jusqu'à 7.000 FCFA", pick: inStock.filter(p => p.price <= 7000).sort((a, b) => b.price - a.price)[0] },
    { label: 'Le classique', sub: "jusqu'à 10.000 FCFA", pick: inStock.filter(p => p.price > 7000 && p.price <= 10000).sort((a, b) => b.price - a.price)[0] },
    { label: 'Le cadeau ultime', sub: 'Le look complet', pick: inStock.filter(p => p.price > 10000).sort((a, b) => b.price - a.price)[0] },
  ];
  const shown = tiers.filter(t => t.pick);
  if (!shown.length) return null;
  return (
    <section id="cadeaux" className="py-20 px-4 bg-gradient-to-b from-red-50 to-white">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 text-red-600 font-black text-xs tracking-widest uppercase mb-2"><Gift size={16} /> Idées cadeaux</div>
          <h2 className="text-4xl font-black tracking-tight text-[#0A1128] mb-2">OFFREZ DU STYLE CE NOËL</h2>
          <p className="text-gray-500 font-medium">Code NOEL : -10 % dès 15.000 FCFA jusqu'au 31 décembre. Livraison offerte dès 20.000 FCFA.</p>
        </div>
        <div className="grid sm:grid-cols-3 gap-6">
          {shown.map(({ label, sub, pick }) => (
            <button key={label} onClick={() => onOpen(pick!)} className="text-left bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition border border-red-100 group">
              <div className="relative aspect-[4/5] bg-gray-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pick!.images[0]} alt={pick!.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-700" loading="lazy" />
                <span className="absolute top-3 left-3 bg-red-600 text-white text-[11px] font-black uppercase tracking-widest px-3 py-1 rounded-full">{label}</span>
              </div>
              <div className="p-4">
                <p className="font-bold leading-tight">{pick!.title}</p>
                <p className="text-xs text-gray-400 mb-1">{sub}</p>
                <p className="text-red-600 font-black">{pick!.price.toLocaleString()} FCFA</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
