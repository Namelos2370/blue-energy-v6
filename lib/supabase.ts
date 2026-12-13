import { createClient } from '@supabase/supabase-js';
import { Product, DeliveryZone, PromoCode, INITIAL_PRODUCTS } from '../data/store';

// Clés publiques (anon) : la sécurité repose sur les règles RLS côté base.
const URL = 'https://xhsybovyqpgqlsfmutla.supabase.co';
const KEY = 'sb_publishable_g2m8SYkUcisLGfnK-NnjSg_bx5GvAOp';

export const supabase = createClient(URL, KEY, {
  auth: { persistSession: true, storageKey: 'be-admin-auth', autoRefreshToken: true },
});

export const DEFAULT_ZONES: DeliveryZone[] = [
  { city: 'Yaoundé', fee: 1000 },
  { city: 'Douala', fee: 2500 },
  { city: 'Bafoussam', fee: 2500 },
  { city: 'Autre ville (à confirmer)', fee: 0 },
];

export const DEFAULT_PROMOS: PromoCode[] = [
  { code: 'VISION2026', percent: 10, minAmount: 25000 },
  { code: 'NOEL', percent: 10, minAmount: 15000, endsAt: '2026-12-31T23:59:59+01:00' },
];

type ProductRow = { id: number; active: boolean; data: Omit<Product, 'id' | 'stock' | 'variantStock'> };
type StockRow = { product_id: number; color: string; size: string; qty: number };

export const vkey = (color: string, size: string) => `${color}|${size}`;

export async function loadCatalogue(): Promise<{ products: Product[]; zones: DeliveryZone[]; promos: PromoCode[]; live: boolean }> {
  try {
    const [p, s, z, pr] = await Promise.all([
      supabase.from('be_products').select('id,active,data').order('sort'),
      supabase.from('be_stock').select('product_id,color,size,qty'),
      supabase.from('be_delivery_zones').select('city,fee').order('sort'),
      supabase.from('be_promos').select('code,percent,min_amount,ends_at,active'),
    ]);
    if (p.error || s.error || !p.data || p.data.length === 0) throw p.error ?? s.error ?? new Error('vide');
    const stock = (s.data ?? []) as StockRow[];
    const products: Product[] = (p.data as ProductRow[]).map((row) => {
      const variantStock: Record<string, number> = {};
      let total = 0;
      stock.filter((x) => x.product_id === row.id).forEach((x) => { variantStock[vkey(x.color, x.size)] = x.qty; total += x.qty; });
      return { ...row.data, id: row.id, stock: total, variantStock, colorImages: row.data.colorImages ?? undefined } as Product;
    });
    const zones = !z.error && z.data && z.data.length ? (z.data as DeliveryZone[]) : DEFAULT_ZONES;
    const promos: PromoCode[] = !pr.error && pr.data ? (pr.data as { code: string; percent: number; min_amount: number; ends_at: string | null; active: boolean }[]).filter(x => x.active).map(x => ({ code: x.code, percent: x.percent, minAmount: x.min_amount, endsAt: x.ends_at })) : DEFAULT_PROMOS;
    return { products, zones, promos, live: true };
  } catch {
    return { products: INITIAL_PRODUCTS, zones: DEFAULT_ZONES, promos: DEFAULT_PROMOS, live: false };
  }
}
