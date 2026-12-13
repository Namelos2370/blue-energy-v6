"use client";
import React, { useState } from 'react';
import { Gift, Users, Sparkles, MessageCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Status = { code: string; name: string; delivered: number; pending: number; threshold: number; earned: number; claimed: number; available: number; rewards: { choice: string; promo_code: string | null; status: string }[] };

export default function Referral() {
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [st, setSt] = useState<Status | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const check = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true); setMsg('');
    const { data, error } = await supabase.rpc('be_referral_status', { p_code: code.trim(), p_phone: phone.trim() });
    setBusy(false);
    if (error) return setMsg("Service indisponible pour le moment, réessayez plus tard.");
    if (!data) { setSt(null); return setMsg("Code ou téléphone incorrect. Utilisez le téléphone de votre commande."); }
    setSt(data as Status);
  };

  const claim = async (choice: 'reduction' | 'cadeau') => {
    setBusy(true); setMsg('');
    const { data, error } = await supabase.rpc('be_referral_claim', { p_code: st!.code, p_phone: phone.trim(), p_choice: choice });
    setBusy(false);
    if (error) return setMsg(error.message);
    setSt(data as Status);
    setMsg(choice === 'reduction' ? "Votre code -15 % est prêt, notez-le ci-dessous !" : "Cadeau mystère enregistré 🎁 Nous vous contactons sur WhatsApp pour le remettre avec votre prochaine livraison.");
  };

  const progress = st ? (st.available > 0 ? st.threshold : st.delivered % st.threshold) : 0;
  const shareText = st ? `Commande chez Blue Energy 🔥 Utilise mon code de parrainage ${st.code} pour avoir -10 % sur ta première commande : https://blue-energy-store.vercel.app` : '';

  return (
    <section id="parrainage" className="py-20 px-4 bg-[#0A1128] text-white">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 text-blue-300 font-black text-xs tracking-widest uppercase mb-2"><Users size={16} /> Parrainage</div>
          <h2 className="text-4xl font-black tracking-tight mb-3">PARRAINE 3 AMIS, GAGNE UNE RÉCOMPENSE</h2>
          <p className="text-blue-100/80 font-medium max-w-2xl mx-auto">Après votre première commande, vous recevez votre code personnel. Vos amis ont -10 % sur leur première commande avec votre code.</p>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 mb-10 text-center">
          {[['1', 'Commandez', 'Votre code personnel s\'affiche après votre première commande.'], ['2', 'Partagez', '3 amis commandent avec votre code et reçoivent leur commande.'], ['3', 'Choisissez', '-15 % sur votre prochaine commande, ou un cadeau mystère 🎁']].map(([n, t, d]) => (
            <div key={n} className="bg-white/5 border border-white/10 rounded-2xl p-5">
              <div className="w-10 h-10 mx-auto rounded-full bg-blue-500 font-black flex items-center justify-center mb-3">{n}</div>
              <p className="font-black mb-1">{t}</p><p className="text-sm text-blue-100/70">{d}</p>
            </div>
          ))}
        </div>

        <div className="bg-white text-[#0A1128] rounded-3xl p-6 max-w-xl mx-auto">
          <h3 className="font-black text-lg mb-3 flex items-center gap-2"><Gift size={20} /> Suivre mon parrainage</h3>
          {!st ? (
            <form onSubmit={check} className="space-y-3">
              <input required value={code} onChange={e => setCode(e.target.value)} placeholder="Votre code (ex: AMINA-7K2)" className="w-full p-3 bg-gray-50 rounded-xl border border-gray-200 font-bold uppercase outline-none focus:ring-2 ring-blue-500" />
              <input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Téléphone utilisé pour la commande" className="w-full p-3 bg-gray-50 rounded-xl border border-gray-200 font-bold outline-none focus:ring-2 ring-blue-500" />
              <button disabled={busy} className="w-full bg-[#0A1128] text-white py-3 rounded-xl font-bold hover:bg-blue-900 transition disabled:opacity-60">{busy ? 'Vérification…' : 'Voir ma progression'}</button>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-500">Bonjour {st.name.split(' ')[0]}, votre code : <b className="text-[#0A1128]">{st.code}</b></p>
                <div className="flex gap-2 my-3">{Array.from({ length: st.threshold }).map((_, i) => <div key={i} className={`flex-1 h-3 rounded-full ${i < progress ? 'bg-green-500' : 'bg-gray-200'}`} />)}</div>
                <p className="text-sm font-bold">{st.delivered} ami(s) livré(s) · {st.pending} en cours · objectif {st.threshold}</p>
              </div>
              {st.available > 0 ? (
                <div className="bg-green-50 border border-green-200 rounded-2xl p-4">
                  <p className="font-black mb-3 flex items-center gap-2"><Sparkles size={18} className="text-green-600" /> Bravo ! Choisissez votre récompense ({st.available} disponible{st.available > 1 ? 's' : ''})</p>
                  <div className="grid grid-cols-2 gap-3">
                    <button disabled={busy} onClick={() => claim('reduction')} className="bg-[#0A1128] text-white rounded-xl py-3 font-bold hover:bg-blue-900 disabled:opacity-60">-15 % sur ma prochaine commande</button>
                    <button disabled={busy} onClick={() => claim('cadeau')} className="bg-red-600 text-white rounded-xl py-3 font-bold hover:bg-red-700 disabled:opacity-60">🎁 Cadeau mystère</button>
                  </div>
                </div>
              ) : <p className="text-sm text-gray-500">Encore {st.threshold - (st.delivered % st.threshold)} ami(s) livré(s) pour débloquer votre prochaine récompense.</p>}
              {st.rewards.length > 0 && (
                <div className="text-sm space-y-1">
                  {st.rewards.map((r, i) => <p key={i} className="bg-gray-50 rounded-lg p-2">{r.choice === 'reduction' ? <>Code -15 % : <b>{r.promo_code}</b> (valable 60 jours, 1 utilisation)</> : <>🎁 Cadeau mystère : {r.status === 'donne' ? 'remis' : 'en préparation'}</>}</p>)}
                </div>
              )}
              <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 text-white font-bold py-3 rounded-xl transition"><MessageCircle size={18} /> Partager mon code sur WhatsApp</a>
              <button onClick={() => { setSt(null); setMsg(''); }} className="text-xs text-gray-400 underline">Changer de code</button>
            </div>
          )}
          {msg && <p className="mt-3 text-sm font-bold text-blue-700">{msg}</p>}
        </div>
      </div>
    </section>
  );
}
