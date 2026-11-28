import { createClient } from '@supabase/supabase-js';
import { Product, DeliveryZone, INITIAL_PRODUCTS } from '../data/store';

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

type ProductRow = { id: number; active: boolean; data: Omit<Product, 'id' | 'stock' | 'variantStock'> };
type StockRow = { product_id: number; color: string; size: string; qty: number };

export const vkey = (color: string, size: string) => `${color}|${size}`;

export async function loadCatalogue(): Promise<{ products: Product[]; zones: DeliveryZone[]; live: boolean }> {
  try {
    const [p, s, z] = await Promise.all([
      supabase.from('be_products').select('id,active,data').order('sort'),
      supabase.from('be_stock').select('product_id,color,size,qty'),
      supabase.from('be_delivery_zones').select('city,fee').order('sort'),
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
    return { products, zones, live: true };
  } catch {
    return { products: INITIAL_PRODUCTS, zones: DEFAULT_ZONES, live: false };
  }
}
