// Spécial Noël : du 1er décembre au 6 janvier (heure du Cameroun, UTC+1)
export function isNoelNow(now = new Date()) {
  const d = new Date(now.getTime() + 3600_000);
  const m = d.getUTCMonth(), day = d.getUTCDate();
  return m === 11 || (m === 0 && day <= 6);
}
export const NOEL_PROMO = "Code NOEL : -10 % dès 15.000 FCFA jusqu'au 31 décembre. Livraison offerte dès 20.000 FCFA.";
