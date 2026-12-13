"use client";
import React, { useState } from 'react';
import { X, MessageCircle } from 'lucide-react';
import { CartItem, DeliveryZone } from '../data/store';
import { supabase } from '../lib/supabase';

interface CheckoutProps {
  cart: CartItem[];
  total: number;
  subtotal: number;
  promoCode: string;
  zones: DeliveryZone[];
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function CheckoutForm({ cart, total, subtotal, promoCode, zones, isOpen, onClose, onSuccess }: CheckoutProps) {
  const [city, setCity] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ orderId: number | null; ref: string | null; note: string | null } | null>(null);
  if (!isOpen) return null;

  const zoneFee = zones.find(z => z.city === city)?.fee ?? 0;
  const fee = subtotal >= 20000 ? 0 : zoneFee;
  const grandTotal = total + fee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const name = String(formData.get('name') ?? '');
    const phone = String(formData.get('phone') ?? '');
    setBusy(true);
    setError('');

    // 1. Enregistrer la commande et réserver le stock (prix et frais recalculés côté serveur)
    let orderId: number | null = null;
    let finalTotal = grandTotal;
    let finalFee = fee;
    let ref: string | null = null;
    let note: string | null = null;
    try {
      const { data, error: err } = await supabase.rpc('be_place_order', {
        p_name: name, p_phone: phone, p_city: city,
        p_items: cart.map(i => ({ id: i.id, qty: i.quantity, color: i.selectedColor, size: i.selectedSize })),
        p_code: promoCode || null,
      });
      if (err) throw err;
      orderId = data.order_id; finalTotal = data.total; finalFee = data.delivery_fee; ref = data.referral_code ?? null; note = data.code_note ?? null;
    } catch (ex: any) {
      const msg = String(ex?.message ?? '');
      if (msg.includes('Stock insuffisant')) {
        setError(msg.replace(/^.*Stock insuffisant/, 'Stock insuffisant') + '. Retirez cet article du panier ou changez de taille/couleur.');
        setBusy(false);
        return;
      }
      // Base injoignable : la commande part quand même sur WhatsApp, confirmée à la main
    }

    // 2. Message WhatsApp
    let message = `*NOUVELLE COMMANDE - BLUE ENERGY*${orderId ? ` n°${orderId}` : ''}\n`;
    message += `👤 Client: ${name}\n📍 Ville: ${city}\n📱 Tel: ${phone}\n\n*🛒 PANIER :*\n`;
    cart.forEach(item => {
      message += `▪ ${item.quantity}x ${item.title}\n   └ Taille: ${item.selectedSize} | Couleur: ${item.selectedColor}\n`;
    });
    message += `\n🚚 Livraison : ${finalFee === 0 ? 'offerte / à confirmer' : finalFee.toLocaleString() + ' FCFA'}`;
    message += `\n💰 *TOTAL : ${finalTotal.toLocaleString()} FCFA*\n----------------------------\nMerci de confirmer ma commande.`;
    window.open(`https://wa.me/237658980051?text=${encodeURIComponent(message)}`, '_blank');

    setBusy(false);
    setCity('');
    onSuccess();
    setDone({ orderId, ref, note });
  };

  const closeAll = () => { setDone(null); onClose(); };

  if (done) {
    const shareText = done.ref ? `Je viens de commander chez Blue Energy 🔥 Utilise mon code de parrainage ${done.ref} pour avoir -10 % sur ta première commande : https://blue-energy-store.vercel.app` : '';
    return (
      <div className="fixed inset-0 z-[70] flex items-end md:items-center justify-center px-4 pb-4 md:pb-0">
        <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={closeAll}></div>
        <div className="relative bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl text-center">
          <div className="text-5xl mb-2">✅</div>
          <h2 className="text-2xl font-black mb-1">Commande envoyée !</h2>
          <p className="text-gray-500 text-sm mb-4">{done.orderId ? `Commande n°${done.orderId}. ` : ''}Finalisez la confirmation dans WhatsApp si la conversation ne s'est pas ouverte.</p>
          {done.note && <p className="text-sm bg-orange-50 text-orange-700 rounded-xl p-3 mb-4 font-medium">Code non appliqué : {done.note}.</p>}
          {done.ref && (
            <div className="bg-blue-50 rounded-2xl p-4 mb-4">
              <p className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-1">Votre code de parrainage</p>
              <p className="text-3xl font-black text-[#0A1128] tracking-wider mb-2">{done.ref}</p>
              <p className="text-sm text-gray-600 mb-3">Vos amis ont -10 % sur leur 1re commande. Dès 3 amis livrés, choisissez -15 % ou un cadeau mystère !</p>
              <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white font-bold px-5 py-3 rounded-xl transition"><MessageCircle size={18} /> Partager sur WhatsApp</a>
            </div>
          )}
          <button onClick={closeAll} className="w-full py-3 rounded-xl border-2 border-gray-200 font-bold hover:border-gray-400 transition">Fermer</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end md:items-center justify-center px-4 pb-4 md:pb-0">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose}></div>
      
      <div className="relative bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl animate-in slide-in-from-bottom-10 duration-300">
        <div className="flex justify-between items-center mb-6 border-b pb-4">
          <h2 className="text-2xl font-black">Vos Coordonnées</h2>
          <button onClick={onClose}><X /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-gray-500 mb-1">Nom complet</label>
            <input name="name" required placeholder="Votre nom et prénom" className="w-full p-3 bg-gray-50 rounded-xl border border-gray-200 font-bold focus:ring-2 ring-blue-500 outline-none" />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
             <div>
                <label className="block text-sm font-bold text-gray-500 mb-1">Ville</label>
                <select name="city" required value={city} onChange={(e) => setCity(e.target.value)} className="w-full p-3 bg-gray-50 rounded-xl border border-gray-200 font-bold focus:ring-2 ring-blue-500 outline-none">
                  <option value="" disabled>Choisir…</option>
                  {zones.map(z => <option key={z.city} value={z.city}>{z.city}</option>)}
                </select>
             </div>
             <div>
                <label className="block text-sm font-bold text-gray-500 mb-1">Téléphone</label>
                <input name="phone" type="tel" required placeholder="Votre numéro WhatsApp" className="w-full p-3 bg-gray-50 rounded-xl border border-gray-200 font-bold focus:ring-2 ring-blue-500 outline-none" />
             </div>
          </div>

          <div className="bg-blue-50 p-4 rounded-xl mt-4">
            <div className="flex justify-between text-sm text-gray-600 mb-1">
               <span>Articles ({cart.length})</span>
               <span>{total.toLocaleString()} FCFA</span>
            </div>
            <div className="flex justify-between text-sm text-gray-600 mb-1">
               <span>Livraison</span>
               <span>{!city ? 'selon la ville' : fee === 0 ? (subtotal >= 20000 ? 'Offerte' : 'À confirmer') : `${fee.toLocaleString()} FCFA`}</span>
            </div>
            <div className="flex justify-between font-black text-lg text-blue-900">
               <span>Total à payer</span>
               <span>{grandTotal.toLocaleString()} FCFA</span>
            </div>
          </div>
          {error && <p className="text-sm font-bold text-red-600">{error}</p>}

          <button type="submit" disabled={busy} className="w-full bg-[#0A1128] text-white py-4 rounded-xl font-bold hover:bg-green-600 transition disabled:opacity-60 flex items-center justify-center gap-2 shadow-xl mt-4">
             <MessageCircle /> {busy ? 'Enregistrement…' : 'Confirmer sur WhatsApp'}
          </button>
        </form>
      </div>
    </div>
  );
}