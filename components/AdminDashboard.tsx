"use client";
import React, { useCallback, useEffect, useState } from 'react';
import { X, Eye, Package, Tag, Trash2, Plus, Lock, Search, ClipboardList, Truck, LogOut, Gift } from 'lucide-react';
import { Product, DeliveryZone } from '../data/store';
import { supabase, vkey } from '../lib/supabase';

interface AdminProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  zones: DeliveryZone[];
  reload: () => Promise<void> | void;
  views: number;
}

type Order = { referral_code: string | null; id: number; created_at: string; customer_name: string; phone: string; city: string; items: { title: string; qty: number; color: string; size: string }[]; total: number; status: string };
type Tab = 'products' | 'orders' | 'delivery' | 'promos' | 'referral';
type PromoRow = { code: string; percent: number; min_amount: number; ends_at: string | null; max_uses: number | null; uses: number; active: boolean };
type RefRow = { code: string; name: string; phone: string; claims: number };
type RewardRow = { id: number; created_at: string; referral_code: string; choice: string; promo_code: string | null; status: string };

export default function AdminDashboard({ isOpen, onClose, products, zones, reload, views }: AdminProps) {
  const [authState, setAuthState] = useState<'checking' | 'out' | 'in'>('checking');
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>('products');
  const [searchTerm, setSearchTerm] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoRow[]>([]);
  const [refCodes, setRefCodes] = useState<RefRow[]>([]);
  const [rewards, setRewards] = useState<RewardRow[]>([]);
  const [refCounts, setRefCounts] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newPercent, setNewPercent] = useState(10);
  const [newMin, setNewMin] = useState(0);
  const [newEnd, setNewEnd] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [np, setNp] = useState({ title: "", price: 0, category: "t-shirt", tag: "Nouveau", image: "", colors: "", sizes: "S, M, L, XL", qty: 5, desc: "" });
  const [editRef, setEditRef] = useState<{ old: string; code: string; name: string; phone: string } | null>(null);
  const [refName, setRefName] = useState("");
  const [refPhone, setRefPhone] = useState("");
  const [zoneCity, setZoneCity] = useState("");
  const [zoneFee, setZoneFee] = useState(0);

  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(""), 3000); };

  const checkAdmin = useCallback(async () => {
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session) return setAuthState('out');
    const { data } = await supabase.rpc('be_is_admin');
    if (data === true) setAuthState('in'); else { await supabase.auth.signOut(); setAuthState('out'); }
  }, []);

  useEffect(() => { if (isOpen) checkAdmin(); }, [isOpen, checkAdmin]);

  const loadOrders = useCallback(async () => {
    const { data } = await supabase.from('be_orders').select('*').order('created_at', { ascending: false }).limit(100);
    setOrders((data ?? []) as Order[]);
  }, []);
  const loadPromos = useCallback(async () => {
    const { data } = await supabase.from('be_promos').select('*').order('code');
    setPromoCodes((data ?? []) as PromoRow[]);
  }, []);
  const loadReferral = useCallback(async () => {
    const [c, r, o] = await Promise.all([
      supabase.from('be_referral_codes').select('code,name,phone,claims').order('created_at', { ascending: false }),
      supabase.from('be_referral_rewards').select('*').order('created_at', { ascending: false }),
      supabase.from('be_orders').select('referral_code,phone_norm,status').not('referral_code', 'is', null),
    ]);
    setRefCodes((c.data ?? []) as RefRow[]);
    setRewards((r.data ?? []) as RewardRow[]);
    const counts: Record<string, Set<string>> = {};
    ((o.data ?? []) as { referral_code: string; phone_norm: string; status: string }[]).filter(x => x.status === 'livree').forEach(x => { (counts[x.referral_code] ??= new Set()).add(x.phone_norm); });
    setRefCounts(Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v.size])));
  }, []);
  useEffect(() => {
    if (authState !== 'in') return;
    if (activeTab === 'orders') loadOrders();
    if (activeTab === 'promos') loadPromos();
    if (activeTab === 'referral') loadReferral();
  }, [authState, activeTab, loadOrders, loadPromos, loadReferral]);

  if (!isOpen) return null;

  const handleLogin = async () => {
    setAuthError("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return setAuthError("Identifiants incorrects");
    setPassword("");
    const { data } = await supabase.rpc('be_is_admin');
    if (data === true) setAuthState('in');
    else { await supabase.auth.signOut(); setAuthError("Ce compte n'a pas accès à l'administration"); }
  };

  const logout = async () => { await supabase.auth.signOut(); setAuthState('out'); };

  const run = async (p: PromiseLike<{ error: { message: string } | null }>, ok = "Enregistré ✓") => {
    const { error } = await p;
    if (error) flash("Erreur : " + error.message); else { flash(ok); await reload(); }
  };

  const saveProductData = (p: Product, patch: Record<string, unknown>) => {
    const { id, stock, variantStock, ...rest } = p; void id; void stock; void variantStock;
    return run(supabase.from('be_products').update({ data: { ...rest, ...patch }, updated_at: new Date().toISOString() }).eq('id', p.id));
  };

  const setQty = (p: Product, color: string, size: string, qty: number) =>
    run(supabase.from('be_stock').upsert({ product_id: p.id, color, size, qty: Math.max(0, qty) }), "Stock mis à jour ✓");

  const deleteProduct = async (p: Product) => {
    if (confirm(`Supprimer définitivement « ${p.title} » ?`)) await run(supabase.from('be_products').delete().eq('id', p.id), "Supprimé");
  };

  const addProduct = async () => {
    const colors = np.colors.split(',').map(s => s.trim()).filter(Boolean);
    const sizes = np.sizes.split(',').map(s => s.trim()).filter(Boolean);
    if (!np.title || !np.price || !np.image || !colors.length || !sizes.length) return flash("Nom, prix, photo, couleurs et tailles requis");
    const id = Math.max(0, ...products.map(p => p.id)) + 1;
    const data = { title: np.title, price: Number(np.price), tag: np.tag, desc: np.desc, category: np.category, images: [np.image], sizes, colors, colorImages: null };
    const r1 = await supabase.from('be_products').insert({ id, sort: id, data });
    if (r1.error) return flash("Erreur : " + r1.error.message);
    const rows = colors.flatMap(c => sizes.map(s => ({ product_id: id, color: c, size: s, qty: Number(np.qty) })));
    await run(supabase.from('be_stock').insert(rows), "Produit ajouté ✓");
    setShowAdd(false);
    setNp({ ...np, title: "", price: 0, image: "", colors: "", desc: "" });
  };

  const setStatus = async (id: number, status: string) => {
    const { error } = await supabase.from('be_orders').update({ status }).eq('id', id);
    if (error) flash("Erreur : " + error.message); else loadOrders();
  };

  const addZone = () => zoneCity && run(supabase.from('be_delivery_zones').upsert({ city: zoneCity.trim(), fee: Number(zoneFee), sort: zones.length }), "Ville enregistrée ✓").then(() => setZoneCity(""));

  const handleAddPromo = async () => {
    const code = newCode.toUpperCase().trim();
    if (!code) return;
    if (promoCodes.find(p => p.code === code)) return flash("Ce code existe déjà");
    await run(supabase.from('be_promos').insert({ code, percent: Number(newPercent), min_amount: Number(newMin), ends_at: newEnd ? new Date(newEnd + 'T23:59:59+01:00').toISOString() : null }), "Code ajouté ✓");
    loadPromos();
    setNewCode(""); setNewPercent(10); setNewMin(0); setNewEnd("");
  };

  // --- CONNEXION ---
  if (authState !== 'in') {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
        <div className="bg-white p-8 rounded-2xl w-full max-w-sm text-center shadow-2xl">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6"><Lock size={32} className="text-[#0A1128]" /></div>
          <h2 className="text-2xl font-black text-[#0A1128] mb-2">ACCÈS RESTREINT</h2>
          <p className="text-gray-400 text-sm mb-6">Connexion réservée à l'administrateur de la boutique.</p>
          {authState === 'checking' ? <p className="text-gray-400 animate-pulse">Vérification…</p> : (
            <>
              <input type="email" placeholder="Email" autoComplete="username" className="w-full border-2 border-gray-200 rounded-xl p-3 mb-3 font-bold focus:border-[#0A1128] outline-none" value={email} onChange={(e) => setEmail(e.target.value)} />
              <input type="password" placeholder="Mot de passe" autoComplete="current-password" className="w-full border-2 border-gray-200 rounded-xl p-3 mb-3 font-bold focus:border-[#0A1128] outline-none" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleLogin()} />
              {authError && <p className="text-sm text-red-600 font-bold mb-3">{authError}</p>}
              <button onClick={handleLogin} className="w-full bg-[#0A1128] text-white py-3 rounded-xl font-bold hover:bg-blue-900 transition">ENTRER</button>
            </>
          )}
          <button onClick={onClose} className="mt-4 text-xs text-gray-400 hover:text-black underline">Retour au site</button>
        </div>
      </div>
    );
  }

  const tabBtn = (t: Tab, icon: React.ReactNode, label: string) => (
    <button onClick={() => setActiveTab(t)} className={`flex-1 shrink-0 whitespace-nowrap px-3 py-3 md:p-4 text-xs md:text-base font-bold flex items-center justify-center gap-2 border-b-4 transition ${activeTab === t ? 'border-[#0A1128] text-[#0A1128] bg-white' : 'border-transparent text-gray-400 hover:bg-gray-100'}`}>{icon}{label}</button>
  );
  const inp = "p-2 rounded border w-full";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-5xl rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90dvh]">
        <div className="bg-[#0A1128] text-white p-5 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-xl md:text-2xl font-black tracking-tight">ADMIN</h2>
            <div className="hidden sm:flex gap-2 text-xs font-bold bg-white/10 px-3 py-1 rounded-full items-center"><Eye size={14} /> {views} Vues</div>
            {msg && <span className="text-xs font-bold bg-green-500/20 text-green-200 px-3 py-1 rounded-full">{msg}</span>}
          </div>
          <div className="flex gap-2">
            <button onClick={logout} title="Se déconnecter" className="p-2 hover:bg-white/20 rounded-full transition"><LogOut size={20} /></button>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-full transition"><X /></button>
          </div>
        </div>

        <div className="flex border-b bg-gray-50 overflow-x-auto">
          {tabBtn('products', <Package size={16} />, 'Produits')}
          {tabBtn('orders', <ClipboardList size={16} />, 'Commandes')}
          {tabBtn('delivery', <Truck size={16} />, 'Livraison')}
          {tabBtn('promos', <Tag size={16} />, 'Promos')}
          {tabBtn('referral', <Gift size={16} />, 'Parrainage')}
        </div>

        <div className="overflow-y-auto p-4 md:p-6 flex-grow bg-gray-50/50 space-y-4">
          {activeTab === 'products' && (
            <>
              <div className="flex gap-3 justify-between">
                <div className="relative flex-1 max-w-xs">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                  <input type="text" placeholder="Rechercher…" className="pl-10 pr-4 py-2 rounded-lg border border-gray-200 w-full focus:outline-none focus:border-blue-600" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                </div>
                <button onClick={() => setShowAdd(!showAdd)} className="bg-[#0A1128] text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 hover:bg-blue-900 transition"><Plus size={18} /> {showAdd ? 'Annuler' : 'Ajouter'}</button>
              </div>

              {showAdd && (
                <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl space-y-3">
                  <h3 className="font-bold text-blue-900">Nouveau produit</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <input className={inp} placeholder="Nom" value={np.title} onChange={e => setNp({ ...np, title: e.target.value })} />
                    <input className={inp} type="number" placeholder="Prix FCFA" value={np.price || ''} onChange={e => setNp({ ...np, price: Number(e.target.value) })} />
                    <select className={inp} value={np.category} onChange={e => setNp({ ...np, category: e.target.value })}>
                      <option value="t-shirt">T-Shirt</option><option value="hoodie">Hoodie</option><option value="polo">Polo</option><option value="jogging">Jogging / Ensemble</option><option value="accessoire">Accessoire</option>
                    </select>
                    <input className={inp} placeholder="Étiquette (Nouveau…)" value={np.tag} onChange={e => setNp({ ...np, tag: e.target.value })} />
                    <input className={`${inp} col-span-2`} placeholder="Photo, ex: /images/mon-article.jpg" value={np.image} onChange={e => setNp({ ...np, image: e.target.value })} />
                    <input className={`${inp} col-span-2`} placeholder="Couleurs : Noir, Blanc" value={np.colors} onChange={e => setNp({ ...np, colors: e.target.value })} />
                    <input className={`${inp} col-span-2`} placeholder="Tailles : S, M, L, XL" value={np.sizes} onChange={e => setNp({ ...np, sizes: e.target.value })} />
                    <input className={inp} type="number" placeholder="Stock / variante" value={np.qty} onChange={e => setNp({ ...np, qty: Number(e.target.value) })} />
                    <input className={`${inp} col-span-2 md:col-span-4`} placeholder="Description" value={np.desc} onChange={e => setNp({ ...np, desc: e.target.value })} />
                  </div>
                  <p className="text-xs text-gray-500">La photo doit d'abord être ajoutée au dossier public/images du site (demande-le moi et je m'en occupe).</p>
                  <button onClick={addProduct} className="bg-blue-600 text-white px-6 py-3 rounded-lg font-bold w-full hover:bg-blue-700 transition">CONFIRMER L'AJOUT</button>
                </div>
              )}

              {products.filter(p => p.title.toLowerCase().includes(searchTerm.toLowerCase())).map(p => (
                <div key={p.id} className={`bg-white rounded-xl shadow-sm border ${p.stock === 0 ? 'border-red-200' : 'border-gray-100'}`}>
                  <div className="p-3 flex items-center gap-3">
                    <img src={p.images[0]} alt="" className="w-12 h-12 rounded-lg object-cover border" />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold truncate">{p.title}</p>
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <input type="number" defaultValue={p.price} onBlur={(e) => Number(e.target.value) !== p.price && saveProductData(p, { price: Number(e.target.value) })} className="w-20 border-b border-gray-200 bg-transparent outline-none" /> FCFA · stock total {p.stock}
                      </div>
                    </div>
                    <button onClick={() => setOpenId(openId === p.id ? null : p.id)} className="text-xs font-bold text-blue-600 hover:underline">{openId === p.id ? 'Fermer' : 'Stock'}</button>
                    <button onClick={() => deleteProduct(p)} className="text-gray-300 hover:text-red-500 p-2" title="Supprimer"><Trash2 size={18} /></button>
                  </div>
                  {openId === p.id && (
                    <div className="border-t p-3 overflow-x-auto">
                      <table className="text-sm w-full">
                        <thead><tr><th className="text-left text-xs text-gray-400 uppercase pb-1">Couleur</th>{p.sizes.map(s => <th key={s} className="text-xs text-gray-400 uppercase pb-1">{s}</th>)}</tr></thead>
                        <tbody>
                          {p.colors.map(c => (
                            <tr key={c}>
                              <td className="font-bold pr-3 py-1 whitespace-nowrap">{c}</td>
                              {p.sizes.map(s => {
                                const q = p.variantStock?.[vkey(c, s)] ?? 0;
                                return <td key={s} className="px-1 py-1 text-center"><input type="number" min={0} defaultValue={q} key={`${p.id}-${c}-${s}-${q}`} onBlur={(e) => Number(e.target.value) !== q && setQty(p, c, s, Number(e.target.value))} className={`w-14 text-center border rounded p-1 font-bold ${q === 0 ? 'border-red-300 text-red-600' : 'border-gray-200'}`} /></td>;
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="text-xs text-gray-400 mt-2">Modifie une quantité puis clique en dehors de la case : c'est enregistré pour tous les visiteurs.</p>
                    </div>
                  )}
                </div>
              ))}
            </>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-3">
              {orders.length === 0 && <p className="text-center text-gray-400 py-10">Aucune commande enregistrée pour l'instant.</p>}
              {orders.map(o => (
                <div key={o.id} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
                  <div className="flex flex-wrap justify-between gap-2 mb-2">
                    <div><span className="font-black">#{o.id}</span> · <span className="font-bold">{o.customer_name}</span> · <a className="text-blue-600" href={`tel:${o.phone}`}>{o.phone}</a> · {o.city}</div>
                    <select value={o.status} onChange={(e) => setStatus(o.id, e.target.value)} className="border rounded-lg px-2 py-1 text-sm font-bold">
                      <option value="nouvelle">Nouvelle</option><option value="confirmee">Confirmée</option><option value="livree">Livrée</option><option value="annulee">Annulée</option>
                    </select>
                  </div>
                  {o.referral_code && <p className="text-xs text-blue-600 font-bold mb-1">Parrainé avec le code {o.referral_code} (-10 %)</p>}
                  <ul className="text-sm text-gray-600">{o.items.map((it, i) => <li key={i}>{it.qty}× {it.title} — {it.color} / {it.size}</li>)}</ul>
                  <p className="text-sm font-black mt-2">{o.total.toLocaleString()} FCFA <span className="font-normal text-gray-400">· {new Date(o.created_at).toLocaleString('fr-FR')}</span></p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'delivery' && (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">Frais de livraison par ville. Livraison offerte dès 20.000 FCFA d'achat.</p>
              {zones.map(z => (
                <div key={z.city} className="bg-white p-3 rounded-xl flex items-center gap-3 border border-gray-100">
                  <span className="flex-1 font-bold">{z.city}</span>
                  <input type="number" defaultValue={z.fee} onBlur={(e) => Number(e.target.value) !== z.fee && run(supabase.from('be_delivery_zones').update({ fee: Number(e.target.value) }).eq('city', z.city))} className="w-24 border rounded p-1 text-right font-bold" /> <span className="text-xs text-gray-400">FCFA</span>
                  <button onClick={() => run(supabase.from('be_delivery_zones').delete().eq('city', z.city), "Supprimée")} className="text-gray-300 hover:text-red-500"><Trash2 size={18} /></button>
                </div>
              ))}
              <div className="flex gap-2"><input className={inp} placeholder="Nouvelle ville" value={zoneCity} onChange={e => setZoneCity(e.target.value)} /><input className="p-2 rounded border w-28" type="number" value={zoneFee} onChange={e => setZoneFee(Number(e.target.value))} /><button onClick={addZone} className="bg-[#0A1128] text-white px-4 rounded-lg font-bold">Ajouter</button></div>
            </div>
          )}

          {activeTab === 'referral' && (
            <div className="space-y-5">
              <div>
                <h3 className="font-black mb-2">🎁 Cadeaux mystère à préparer</h3>
                {rewards.filter(r => r.choice === 'cadeau' && r.status === 'a_donner').length === 0 && <p className="text-sm text-gray-400">Aucun cadeau en attente.</p>}
                {rewards.filter(r => r.choice === 'cadeau' && r.status === 'a_donner').map(r => {
                  const rc = refCodes.find(c => c.code === r.referral_code);
                  return (
                    <div key={r.id} className="bg-white p-3 rounded-xl border border-orange-200 flex justify-between items-center gap-3 mb-2">
                      <div><span className="font-black">{rc?.name ?? r.referral_code}</span> <span className="text-sm text-gray-500">· {rc ? <a className="text-blue-600" href={`tel:${rc.phone}`}>{rc.phone}</a> : ''} · code {r.referral_code} · {new Date(r.created_at).toLocaleDateString('fr-FR')}</span></div>
                      <button onClick={async () => { await run(supabase.from('be_referral_rewards').update({ status: 'donne' }).eq('id', r.id), "Marqué comme donné ✓"); loadReferral(); }} className="bg-green-600 text-white text-sm font-bold px-3 py-2 rounded-lg whitespace-nowrap">Cadeau donné</button>
                    </div>
                  );
                })}
              </div>
              <div className="bg-white p-3 rounded-xl border border-blue-100">
                <h3 className="font-black mb-2">➕ Créer un code de parrainage</h3>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
                  <input value={refName} onChange={e => setRefName(e.target.value)} placeholder="Nom du parrain" className="w-full p-2 bg-gray-50 rounded-lg border border-gray-200 text-sm" />
                  <input value={refPhone} onChange={e => setRefPhone(e.target.value)} type="tel" placeholder="Téléphone" className="w-full p-2 bg-gray-50 rounded-lg border border-gray-200 text-sm" />
                  <button onClick={async () => {
                    const { data, error } = await supabase.rpc('be_admin_create_referral', { p_name: refName, p_phone: refPhone });
                    if (error) return flash(error.message);
                    flash(`Code : ${data} ✓`); setRefName(""); setRefPhone(""); loadReferral();
                  }} className="bg-blue-600 text-white text-sm font-bold px-4 py-3 rounded-lg w-full sm:w-auto">Créer</button>
                </div>
                <p className="text-xs text-gray-400 mt-2">Si ce numéro a déjà un code, il est simplement réaffiché.</p>
              </div>
              <div>
                <h3 className="font-black mb-2">Parrains</h3>
                {refCodes.length === 0 && <p className="text-sm text-gray-400">Aucun code de parrainage pour l'instant (créé à la 1re commande de chaque client, ou à la main ci-dessus).</p>}
                {refCodes.map(c => (
                  editRef?.old === c.code ? (
                    <div key={c.code} className="bg-white p-3 rounded-xl border-2 border-blue-300 mb-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input value={editRef.code} onChange={e => setEditRef({ ...editRef, code: e.target.value })} placeholder="Code" className="w-full p-2 bg-gray-50 rounded-lg border border-gray-200 text-sm font-black uppercase" />
                      <input value={editRef.name} onChange={e => setEditRef({ ...editRef, name: e.target.value })} placeholder="Nom" className="w-full p-2 bg-gray-50 rounded-lg border border-gray-200 text-sm" />
                      <input value={editRef.phone} onChange={e => setEditRef({ ...editRef, phone: e.target.value })} type="tel" placeholder="Téléphone" className="w-full p-2 bg-gray-50 rounded-lg border border-gray-200 text-sm" />
                      <div className="flex gap-2">
                        <button onClick={async () => {
                          const { data, error } = await supabase.rpc('be_admin_update_referral', { p_old: editRef.old, p_new: editRef.code, p_name: editRef.name, p_phone: editRef.phone });
                          if (error) return flash(error.message);
                          flash(`Code modifié : ${data} ✓`); setEditRef(null); loadReferral();
                        }} className="flex-1 bg-blue-600 text-white text-sm font-bold px-4 py-3 rounded-lg">Enregistrer</button>
                        <button onClick={() => setEditRef(null)} className="bg-gray-200 text-sm font-bold px-4 py-3 rounded-lg">Annuler</button>
                      </div>
                    </div>
                  ) : (
                  <div key={c.code} className="bg-white p-3 rounded-xl border border-gray-100 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-2">
                    <div><span className="font-black">{c.code}</span> <span className="text-sm text-gray-500">· {c.name} · {c.phone}</span></div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold">{refCounts[c.code] ?? 0} ami(s) livré(s) · {c.claims} récompense(s) réclamée(s)</span>
                      <button onClick={() => setEditRef({ old: c.code, code: c.code, name: c.name, phone: c.phone })} className="bg-gray-100 text-sm font-bold px-3 py-2 rounded-lg whitespace-nowrap">✏️ Modifier</button>
                    </div>
                  </div>
                  )
                ))}
              </div>
              <p className="text-xs text-gray-400">Un filleul compte quand sa commande passe en « Livrée » dans l'onglet Commandes. À 3 amis livrés, le parrain réclame sa récompense sur le site. Les réductions -15 % sont générées automatiquement ; les cadeaux mystère apparaissent ici.</p>
            </div>
          )}

          {activeTab === 'promos' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-gray-100 flex gap-3 flex-wrap items-center">
                <input type="text" placeholder="Code (ex: VIP2026)" className="flex-1 min-w-40 border-2 border-gray-200 rounded-lg p-3 font-bold uppercase focus:border-blue-600 outline-none" value={newCode} onChange={(e) => setNewCode(e.target.value)} />
                <div className="flex items-center gap-1 bg-gray-100 rounded-lg px-3 py-2">- <input type="number" className="w-12 bg-transparent font-bold outline-none text-center" value={newPercent} onChange={(e) => setNewPercent(Number(e.target.value))} /> %</div>
                <div className="flex items-center gap-1 bg-gray-100 rounded-lg px-3 py-2 text-sm">dès <input type="number" className="w-20 bg-transparent font-bold outline-none text-center" value={newMin} onChange={(e) => setNewMin(Number(e.target.value))} /> FCFA</div>
                <div className="flex items-center gap-1 bg-gray-100 rounded-lg px-3 py-2 text-sm">jusqu'au <input type="date" className="bg-transparent font-bold outline-none" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} /></div>
                <button onClick={handleAddPromo} className="bg-[#0A1128] text-white px-6 py-3 rounded-lg font-bold">AJOUTER</button>
              </div>
              <p className="text-xs text-gray-400">Les codes ne sont visibles de personne sur le site : seul celui qui connaît le code peut l'utiliser. Le serveur vérifie seuil, pourcentage, date de fin et nombre d'utilisations.</p>
              {promoCodes.map((promo) => (
                <div key={promo.code} className="bg-white p-4 rounded-xl flex justify-between items-center border border-gray-100">
                  <div><span className="font-black text-lg">{promo.code}</span> <span className="text-green-600 font-bold">-{promo.percent}%</span> <span className="text-sm text-gray-500">dès {promo.min_amount.toLocaleString()} FCFA{promo.ends_at ? ` · jusqu'au ${new Date(promo.ends_at).toLocaleDateString('fr-FR')}` : ''}{promo.max_uses ? ` · ${promo.uses}/${promo.max_uses} utilisation` : ''}</span></div>
                  <button onClick={async () => { await run(supabase.from('be_promos').delete().eq('code', promo.code), "Code supprimé"); loadPromos(); }} className="text-gray-300 hover:text-red-500"><Trash2 size={20} /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
