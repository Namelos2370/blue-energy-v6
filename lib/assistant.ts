import { Product, DeliveryZone } from '../data/store';
import { supabase, vkey } from './supabase';

export type Action = { label: string; productId: number; color?: string };
export type Reply = { text: string; actions?: Action[] };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const fmt = (n: number) => n.toLocaleString('fr-FR') + ' FCFA';

const CATS: [RegExp, string][] = [
  [/hoodie|pull|capuche|sweat/, 'hoodie'], [/t-?shirt|tee/, 't-shirt'], [/polo/, 'polo'],
  [/casquette|cap\b|bonnet/, 'accessoire'], [/ensemble|jogging|survet/, 'jogging'],
];

function findProducts(t: string, products: Product[]) {
  const byTitle = products.filter(p => norm(p.title).split(' ').some(w => w.length > 4 && t.includes(w)));
  const cats = CATS.filter(([r]) => r.test(t)).map(([, c]) => c);
  const byCat = products.filter(p => cats.includes(p.category));
  const set = new Map<number, Product>();
  [...byCat, ...byTitle].forEach(p => set.set(p.id, p));
  let list = [...set.values()];
  // un ensemble précisé par couleur : "ensemble rouge"
  if (cats.includes('jogging')) { const c = colorIn(t, list); if (c) list = list.filter(p => p.colors.some(x => norm(x) === norm(c))); }
  return list;
}

function colorIn(t: string, products: Product[]): string | undefined {
  const all = Array.from(new Set(products.flatMap(p => p.colors))).sort((a, b) => b.length - a.length);
  return all.find(c => t.includes(norm(c)));
}
function sizeIn(t: string): string | undefined {
  const m = t.match(/\b(xxl|xl|s|m|l)\b/); return m ? m[1].toUpperCase() : undefined;
}

export async function answer(input: string, products: Product[], zones: DeliveryZone[]): Promise<Reply> {
  const t = norm(input);
  const found = findProducts(t, products);
  const color = colorIn(t, found.length ? found : products);

  // Suivi de commande : "commande 12 0658980051"
  if (/commande|suivi|colis/.test(t) && /\d/.test(t)) {
    const nums = t.match(/\d+/g) ?? [];
    const phone = nums.find(n => n.length >= 8) ?? nums.join('').slice(-9);
    const id = nums.find(n => n.length < 8);
    if (id && phone && phone !== id) {
      const { data } = await supabase.rpc('be_order_status', { p_id: Number(id), p_phone: phone });
      if (data) {
        const st: Record<string, string> = { nouvelle: 'bien reçue, en attente de confirmation', confirmee: 'confirmée, en préparation', livree: 'livrée', annulee: 'annulée' };
        return { text: `Commande n°${data.id} : ${st[data.status] ?? data.status}. Total ${fmt(data.total)}.` };
      }
      return { text: "Je ne trouve pas cette commande avec ce numéro de téléphone. Vérifiez le numéro de commande (reçu sur WhatsApp) et le téléphone utilisé." };
    }
    return { text: "Pour suivre votre commande, écrivez : « commande 12 658980051 » (numéro de commande puis votre téléphone)." };
  }

  // Taille conseillée : "1m80 75kg", "180 cm"
  const h = t.match(/(?:1\s?[m,.]\s?(\d{2}))|(\b1[5-9]\d\b)\s?cm/);
  if (h || /taille|size|guide/.test(t)) {
    if (h) {
      const cm = h[1] ? 100 + Number(h[1]) : Number(h[2]);
      const kg = Number((t.match(/(\d{2,3})\s?kg/) ?? [])[1] ?? 0);
      let s = cm < 170 ? 'S' : cm < 175 ? 'M' : cm < 180 ? 'L' : cm < 185 ? 'XL' : 'XXL';
      if (kg > 95 && s !== 'XXL') s = s === 'XL' ? 'XXL' : 'XL';
      return { text: `Pour ${cm} cm${kg ? ` et ${kg} kg` : ''}, je vous conseille la ${s}. Nos coupes sont oversize : prenez une taille en dessous pour un rendu plus ajusté. La casquette est en taille unique réglable.` };
    }
    return { text: "Guide : S 165-170 cm · M 170-175 · L 175-180 · XL 180-185 · XXL 185-190. Donnez-moi votre taille et votre poids (ex : « 1m78 80kg ») et je vous conseille la bonne taille." };
  }

  // Stock : "il reste hoodie rose L ?"
  if (/stock|dispo|reste|rupture|epuise/.test(t)) {
    const p = found[0];
    if (!p) return { text: "De quel article parlez-vous ? Par exemple : « hoodie rose en L disponible ? »" };
    const c = color ?? undefined; const s = sizeIn(t);
    if (c && s && p.variantStock) {
      const q = p.variantStock[vkey(c, s)] ?? 0;
      return { text: q > 0 ? `Oui ! ${p.title} ${c} en ${s} : ${q <= 3 ? `plus que ${q} en stock` : 'en stock'}.` : `Désolé, ${p.title} ${c} en ${s} est en rupture pour le moment.`, actions: [{ label: `Voir ${p.title}`, productId: p.id, color: c }] };
    }
    const avail = p.colors.filter(col => !p.variantStock || p.sizes.some(sz => (p.variantStock![vkey(col, sz)] ?? 0) > 0));
    return { text: p.stock > 0 ? `${p.title} est disponible en : ${avail.join(', ')}. Dites-moi la couleur et la taille pour que je vérifie.` : `${p.title} est en rupture de stock actuellement.`, actions: [{ label: `Voir ${p.title}`, productId: p.id }] };
  }

  // Budget : "j'ai 15000"
  const b = t.match(/(?:budget|j'?ai|moins de|max(?:imum)?)\D{0,12}(\d[\d\s.]{2,7})/);
  if (b) {
    const amount = Number(b[1].replace(/\D/g, ''));
    if (amount >= 1000) {
      const ok = products.filter(p => p.price <= amount && p.stock > 0).sort((x, y) => y.price - x.price);
      if (!ok.length) return { text: `Notre article le plus accessible est à ${fmt(Math.min(...products.map(p => p.price)))}.` };
      return { text: `Avec ${fmt(amount)}, vous pouvez prendre : ${ok.map(p => `${p.title} (${fmt(p.price)})`).join(', ')}.${amount >= 15000 ? ' Code NOEL : -10 % dès 15.000 FCFA jusqu\'au 31 décembre !' : ''}`, actions: ok.slice(0, 4).map(p => ({ label: p.title, productId: p.id })) };
    }
  }

  // Idées cadeaux (Noël)
  if (/cadeau|noel|fetes|offrir/.test(t)) {
    const ok = products.filter(p => p.stock > 0).sort((x, y) => x.price - y.price);
    const pick = [ok.find(p => p.price <= 7000), ok.filter(p => p.price > 7000 && p.price <= 10000).pop(), ok.filter(p => p.price > 10000).pop()].filter(Boolean) as Product[];
    return { text: `Pour offrir un cadeau Blue Energy : ${pick.map(p => `${p.title} (${fmt(p.price)})`).join(', ')}. Code NOEL : -10 % dès 15.000 FCFA jusqu'au 31 décembre, livraison offerte dès 20.000 FCFA. Joyeuses fêtes ! 🎄`, actions: pick.map(p => ({ label: p.title, productId: p.id })) };
  }

  // Parrainage
  if (/parrain|filleul|ami(s)? (qui|qu)|recompense|cadeau mystere/.test(t))
    return { text: "Parrainage Blue Energy : après votre première commande, vous recevez votre code personnel. Vos amis ont -10 % sur leur première commande avec ce code. Dès 3 amis livrés, vous choisissez -15 % sur votre prochaine commande ou un cadeau mystère 🎁. Suivez votre progression dans la section Parrainage du site." };

  // Livraison par ville
  if (/livraison|livrer|delai|expedi|recevoir|frais/.test(t)) {
    const z = zones.find(zz => t.includes(norm(zz.city.split(' ')[0])));
    if (z) return { text: z.fee ? `Livraison à ${z.city} : ${fmt(z.fee)}, offerte dès 20.000 FCFA d'achat. Délai habituel 24 à 72 h.` : `Pour ${z.city}, les frais sont confirmés par WhatsApp selon la destination. Livraison offerte dès 20.000 FCFA.` };
    return { text: `Frais de livraison : ${zones.filter(x => x.fee).map(x => `${x.city} ${fmt(x.fee)}`).join(' · ')}. Autres villes : à confirmer. Livraison offerte dès 20.000 FCFA d'achat. Délai : 24 h Yaoundé/Douala, 48 à 72 h ailleurs.` };
  }

  // Prix / produit / couleurs
  if (found.length) {
    const lines = found.map(p => `• ${p.title} : ${fmt(p.price)} — ${p.colors.join(', ')} (${p.sizes.join('/')})`).join('\n');
    return { text: `${lines}`, actions: found.slice(0, 4).map(p => ({ label: `Voir ${p.title}`, productId: p.id, color: color && p.colors.some(x => norm(x) === norm(color)) ? color : undefined })) };
  }
  if (color) {
    const ps = products.filter(p => p.colors.some(x => norm(x) === norm(color)));
    if (ps.length) return { text: `En ${color}, nous avons : ${ps.map(p => p.title).join(', ')}.`, actions: ps.slice(0, 4).map(p => ({ label: p.title, productId: p.id, color })) };
  }
  if (/prix|combien|tarif|cout|catalogue|collection|nouveau|nouveaute|quoi/.test(t))
    return { text: products.map(p => `• ${p.title} : ${fmt(p.price)}`).join('\n') + '\nCode NOEL : -10 % dès 15.000 FCFA (jusqu\'au 31/12) ou VISION2026 : -10 % dès 25.000 FCFA.', actions: products.slice(0, 4).map(p => ({ label: p.title, productId: p.id })) };
  if (/couleur|coloris/.test(t)) return { text: products.map(p => `• ${p.title} : ${p.colors.join(', ')}`).join('\n') };

  if (/promo|reduc|code|remise/.test(t)) return { text: "Code NOEL : -10 % dès 15.000 FCFA d'achat, valable jusqu'au 31 décembre. Code VISION2026 : -10 % dès 25.000 FCFA. À saisir dans le panier. Livraison offerte dès 20.000 FCFA." };
  if (/qualite|tissu|matiere|gsm|lavage|broderie/.test(t)) return { text: "Molleton lourd gratté pour les hoodies et ensembles, coton jersey pour les T-shirts, broderie haute définition Blue Energy. Les pièces gardent leur forme et leurs couleurs au lavage." };
  if (/paiement|payer|momo|mobile money|orange|cash|espece/.test(t)) return { text: "Vous passez commande sur le site, nous confirmons par WhatsApp, et vous payez à la livraison ou par Mobile Money selon l'accord avec l'équipe. Le paiement en ligne automatique arrive bientôt." };
  if (/retour|echange|rembours/.test(t)) return { text: "Un souci de taille ? Contactez-nous sur WhatsApp dans les 48 h après réception pour organiser un échange selon disponibilité." };
  if (/ou|adresse|boutique|localisation|situe/.test(t) && /boutique|adresse|situe|localisation|ou etes/.test(t)) return { text: "Blue Energy est une marque basée à Yaoundé, vendue en ligne, avec livraison partout au Cameroun. Pas de boutique physique pour l'instant." };
  if (/humain|whatsapp|contact|parler|telephone|appeler|numero/.test(t)) return { text: "Écrivez-nous sur WhatsApp au +237 6 58 98 00 51 ou appelez le +237 6 88 38 64 17. Instagram et TikTok : @blueenergy237.", actions: [] };
  if (/merci|thanks|super|top/.test(t)) return { text: "Avec plaisir ! Elevate your standard. ⚡" };
  if (/bonjour|salut|coucou|hello|bonsoir|hey/.test(t)) return { text: "Bonjour ! Je peux vous aider à choisir un article, vérifier le stock, conseiller une taille, calculer la livraison ou suivre une commande." };
  return { text: "Je n'ai pas bien compris. Essayez par exemple : « hoodie rose en L dispo ? », « livraison à Douala », « j'ai 15000 FCFA », « 1m78 80kg » ou « commande 12 658980051 ». Sinon, écrivez-nous sur WhatsApp au +237 6 58 98 00 51." };
}
