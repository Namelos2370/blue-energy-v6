"use client";

import React, { useState, useEffect, useRef } from 'react';
import { 
  ShoppingBag, ArrowRight, Menu, X, Trash2, CheckCircle, 
  Plus, Lock, Tag 
} from 'lucide-react';
import Image from 'next/image';

// IMPORTATIONS
import { Product, CartItem, PromoCode, Category, DeliveryZone, INITIAL_PRODUCTS, LOOKBOOK } from '../data/store';
import { loadCatalogue, vkey, DEFAULT_ZONES, supabase } from '../lib/supabase';
import ProductModal from '../components/ProductModal';
import CheckoutForm from '../components/CheckoutForm';
import AdminDashboard from '../components/AdminDashboard';
import ChatBot from '../components/ChatBot';
import Referral from '../components/Referral';
import { useChristmas, Snow, Lights, NoelHero, GiftIdeas } from '../components/Christmas';

const COLOR_HEX: Record<string, string> = { Navy: '#14213d', Bordeaux: '#6d1a2b', Kaki: '#5b6340', Sauge: '#a9b8a0', Rouge: '#c8102e', Rose: '#f4b6c2', Marine: '#14285a', 'Bleu roi': '#1f4fd1', Noir: '#111111', Violet: '#7a2fb0', 'Vert forêt': '#146c3a', 'Vert pomme': '#8fd14f', Marron: '#6b3420', Blanc: '#ffffff', 'Bleu ciel': '#8ec5ea' };

export default function Home() {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const noel = useChristmas();
  const [zones, setZones] = useState<DeliveryZone[]>(DEFAULT_ZONES);
  const [cardColor, setCardColor] = useState<Record<number, string>>({});
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<'all' | Category>('all');
  
  // États Promo
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [promoMessage, setPromoMessage] = useState("");

  // États UI
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null); 
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  
  // ÉTAT VUES
  const [siteViews, setSiteViews] = useState(0);

  // Catalogue + stock réels (base Supabase), repli sur le catalogue intégré si indisponible
  const reloadCatalogue = async () => {
    const { products: p, zones: z } = await loadCatalogue();
    setProducts(p);
    setZones(z);
  };

  // --- SAUVEGARDE & LOGIQUE ---
  useEffect(() => {
    const savedCart = localStorage.getItem('be-cart');
    
    try { localStorage.removeItem('be-stock-v22'); } catch {}
    reloadCatalogue();
    if (savedCart) setCart(JSON.parse(savedCart));
    try { localStorage.removeItem('be-promos'); } catch {}

    const fetchRealViews = async () => {
      try {
        const sessionKey = 'be_session_visited';
        const hasVisited = sessionStorage.getItem(sessionKey);
        
        const { data, error } = await supabase.rpc('be_hit', { p_count: !hasVisited });
        if (error) throw error;
        setSiteViews(Number(data));

        if (!hasVisited) sessionStorage.setItem(sessionKey, 'true');
      } catch (error) {
        console.error("Erreur compteur:", error);
        setSiteViews(1); 
      }
    };

    fetchRealViews();
    setIsLoaded(true);
  }, []);

  useEffect(() => { if (isLoaded) localStorage.setItem('be-cart', JSON.stringify(cart)); }, [cart, isLoaded]);

  const filteredProducts = selectedCategory === 'all' ? products : products.filter(p => p.category === selectedCategory);

  // Quantité encore disponible pour une variante (stock base - déjà dans le panier)
  const getAvailable = (product: Product, color: string, size: string) => {
    const inCart = cart.filter(i => i.id === product.id && (!product.variantStock || (i.selectedColor === color && i.selectedSize === size))).reduce((n, i) => n + i.quantity, 0);
    const base = product.variantStock ? (product.variantStock[vkey(color, size)] ?? 0) : product.stock;
    return Math.max(0, base - inCart);
  };

  const addToCart = (product: Product, size: string, color: string) => {
    if (getAvailable(product, color, size) <= 0) return;
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id && item.selectedSize === size && item.selectedColor === color);
      if (existing) return prev.map(item => (item.id === product.id && item.selectedSize === size && item.selectedColor === color) ? { ...item, quantity: item.quantity + 1 } : item);
      return [...prev, { ...product, quantity: 1, selectedSize: size, selectedColor: color }];
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (indexToRemove: number) => {
    setCart(prev => prev.filter((_, index) => index !== indexToRemove));
  };

  // Lien partagé d'un article : /?article=ID ouvre directement la fiche
  const articleOpened = useRef(false);
  useEffect(() => {
    if (articleOpened.current || !isLoaded) return;
    const id = new URLSearchParams(window.location.search).get('article');
    if (!id) { articleOpened.current = true; return; }
    const pr = products.find(x => String(x.id) === id);
    if (pr) { articleOpened.current = true; setSelectedProduct(pr); }
  }, [products, isLoaded]);

  const cartSubTotal = cart.reduce((total, item) => total + (item.price * item.quantity), 0);
  const promoOk = (p: PromoCode | null) => !!p && cartSubTotal >= p.minAmount && (!p.endsAt || new Date(p.endsAt) > new Date());
  const discountAmount = appliedPromo && promoOk(appliedPromo) ? Math.floor((cartSubTotal * appliedPromo.percent) / 100) : 0;
  const cartFinalTotal = cartSubTotal - discountAmount;
  const cartCount = cart.reduce((count, item) => count + item.quantity, 0);

  const handleApplyPromo = async () => {
    if (!promoInput) return;
    let found: PromoCode | null = null;
    try {
      const { data, error } = await supabase.rpc('be_check_code', { p_code: promoInput.trim(), p_phone: null });
      if (error) throw error;
      if (!data?.ok) { setPromoMessage(`${data?.reason ?? 'Code invalide'} ❌`); return; }
      found = { code: data.code, percent: data.percent, minAmount: data.min_amount, endsAt: data.ends_at, kind: data.kind };
    } catch { setPromoMessage("Impossible de vérifier le code pour le moment, réessayez."); return; }
    if (found) {
        setAppliedPromo(found);
        setPromoMessage(cartSubTotal >= found.minAmount ? `Code ${found.code} appliqué (-${found.percent}%)` : `Code ${found.code} enregistré : la réduction s'applique dès ${found.minAmount.toLocaleString()} FCFA d'achat`);
        setPromoInput("");
    } else {
        setPromoMessage("Code invalide ❌");
    }
  };

  if (!isLoaded) return <div className="min-h-screen bg-white flex items-center justify-center text-[#0A1128] font-bold animate-pulse">Chargement 2026...</div>;

  return (
    <div className="min-h-screen bg-white text-[#0A1128] font-sans selection:bg-blue-100 overflow-x-hidden pt-8"> 
      
      <ProductModal key={selectedProduct?.id ?? 'none'} isOpen={!!selectedProduct} product={selectedProduct} onClose={() => setSelectedProduct(null)} onAddToCart={addToCart} getAvailable={getAvailable} initialColor={selectedProduct ? cardColor[selectedProduct.id] : undefined} />
      
      <CheckoutForm 
        isOpen={isCheckoutOpen} 
        cart={cart} 
        total={cartFinalTotal} 
        subtotal={cartSubTotal}
        promoCode={appliedPromo && promoOk(appliedPromo) ? appliedPromo.code : ''}
        zones={zones}
        onClose={() => setIsCheckoutOpen(false)} 
        onSuccess={() => { setCart([]); setAppliedPromo(null); setPromoMessage(''); reloadCatalogue(); }} 
      />

      <AdminDashboard 
        isOpen={isAdminOpen} 
        onClose={() => setIsAdminOpen(false)} 
        products={products} 
        zones={zones}
        reload={reloadCatalogue}
        views={siteViews}
      />
      
      <ChatBot products={products} zones={zones} onOpenProduct={(id, color) => { const pr = products.find(x => x.id === id); if (!pr) return; if (color) setCardColor(prev => ({ ...prev, [id]: color })); setSelectedProduct(pr); }} />

      {noel && <><Snow /><Lights /></>}
      <div className={`fixed top-0 left-0 w-full h-8 ${noel ? 'bg-red-700' : 'bg-[#0A1128]'} text-white z-[60] flex items-center overflow-hidden border-b border-white/10`}>
          <div className="flex whitespace-nowrap text-xs font-bold uppercase tracking-widest animate-marquee">
              {[0, 1].map(k => (
                <div key={k} className="flex shrink-0 items-center" aria-hidden={k === 1}>
                  {[0, 1, 2].map(j => (
                    <React.Fragment key={j}>
                      {noel && <><span className="px-8">🎄 Joyeuses fêtes de fin d'année</span><span>•</span></>}
                      {noel && <><span className="px-8">🎁 Code NOEL : -10% dès 15.000fr jusqu'au 31 décembre</span><span>•</span></>}
                      <span className="px-8">⚡ Profitez de 10% de réduction dès 25.000fr d'achat</span>
                      <span>•</span>
                      <span className="px-8">🚚 Livraison gratuite pour les commandes de plus de 20.000fr</span>
                      <span>•</span>
                    </React.Fragment>
                  ))}
                </div>
              ))}
          </div>
      </div>

      <nav className="fixed w-full top-8 bg-white/90 backdrop-blur-md z-50 border-b border-gray-100 transition-all">
        <div className="max-w-7xl mx-auto px-4 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer group">
            <div className="relative w-10 h-10 shrink-0">
              <div className="relative w-10 h-10 shadow-md rounded-full overflow-hidden group-hover:scale-110 transition duration-300">
                 <Image src="/logo.jpeg" alt="Logo" fill className="object-cover" />
              </div>
              {noel && (
                <svg aria-hidden viewBox="0 0 64 56" className="absolute -top-2.5 -left-2 w-9 h-8 -rotate-12 pointer-events-none drop-shadow">
                  <path d="M8 40 C14 14 30 6 46 8 C44 18 50 30 58 40 Z" fill="#d61e2d" />
                  <path d="M46 8 C44 18 50 30 58 40 L50 40 C46 28 42 18 46 8Z" fill="#b01427" />
                  <rect x="4" y="36" width="58" height="12" rx="6" fill="#fff" />
                  <circle cx="46" cy="8" r="6" fill="#fff" />
                </svg>
              )}
            </div>
            <span className="font-extrabold text-xl tracking-tight text-slate-900">BLUE ENERGY</span>
          </div>

          <div className="flex items-center gap-6">
            <div className="hidden md:flex gap-8 text-sm font-bold text-gray-500 uppercase tracking-widest">
              <a href="#philosophie" className="hover:text-[#0A1128] transition">L'Esprit</a>
              <a href="#collection" className="hover:text-[#0A1128] transition">Collection</a>
              <a href="#lookbook" className="hover:text-[#0A1128] transition">Lookbook</a>
              <a href="#parrainage" className="hover:text-[#0A1128] transition">Parrainage</a>
            </div>
            <div className="flex items-center gap-4">
              <button onClick={() => setIsCartOpen(true)} className="relative p-2 hover:bg-gray-100 rounded-full transition group">
                <ShoppingBag size={24} className="text-[#0A1128]" />
                {cartCount > 0 && <span className="absolute -top-1 -right-1 bg-blue-600 text-white text-[10px] w-5 h-5 flex items-center justify-center rounded-full font-bold shadow-sm animate-bounce">{cartCount}</span>}
              </button>
              <button className="md:hidden" onClick={() => setIsMenuOpen(!isMenuOpen)}>{isMenuOpen ? <X /> : <Menu />}</button>
            </div>
          </div>
        </div>
        {isMenuOpen && (
          <div className="md:hidden bg-white border-t p-4 flex flex-col gap-4 absolute w-full shadow-xl">
             <a href="#philosophie" onClick={() => setIsMenuOpen(false)} className="font-bold text-lg">L'Esprit</a>
             <a href="#collection" onClick={() => setIsMenuOpen(false)} className="font-bold text-lg">Collection</a>
             <a href="#lookbook" onClick={() => setIsMenuOpen(false)} className="font-bold text-lg">Lookbook</a>
          </div>
        )}
      </nav>

      {isCartOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end">
          <div className="absolute inset-0 bg-[#0A1128]/20 backdrop-blur-sm" onClick={() => setIsCartOpen(false)}></div>
          <div className="relative w-full max-w-md bg-white h-full shadow-2xl p-8 flex flex-col animate-in slide-in-from-right duration-300 mt-8">
            <div className="flex justify-between items-center mb-6 border-b pb-4">
               <h2 className="text-2xl font-black tracking-tight">VOTRE PANIER</h2>
               <button onClick={() => setIsCartOpen(false)} className="p-2 hover:bg-gray-100 rounded-full"><X /></button>
            </div>
            
            <div className="flex-grow overflow-y-auto space-y-4 pr-2">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 gap-4"><ShoppingBag size={48} opacity={0.2} /><p>Votre panier est vide.</p><button onClick={() => setIsCartOpen(false)} className="text-blue-600 font-bold hover:underline">Continuer mes achats</button></div>
              ) : (
                cart.map((item, idx) => (
                  <div key={idx} className="flex gap-4 group">
                    <div className="w-20 h-20 bg-gray-50 rounded-xl relative overflow-hidden border border-gray-100 shrink-0"><Image src={item.images[0]} alt={item.title} fill className="object-cover" /></div>
                    <div className="flex-grow flex flex-col justify-between py-1">
                      <div>
                        <h4 className="font-bold text-sm leading-tight">{item.title}</h4>
                        <p className="text-gray-500 text-xs mt-1"><span className="bg-gray-100 px-2 py-0.5 rounded text-black font-bold mr-2">{item.selectedSize}</span><span className="text-gray-400">{item.selectedColor}</span></p>
                      </div>
                      <div className="flex justify-between items-center"><span className="text-blue-700 font-bold text-sm">{item.price.toLocaleString()} FCFA</span><button onClick={() => removeFromCart(idx)} className="text-gray-300 hover:text-red-500 transition"><Trash2 size={16}/></button></div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t pt-4 mt-4 bg-gray-50 -mx-8 px-8 pb-8">
               <div className="mb-4">
                  <label className="text-xs font-bold uppercase text-gray-500 mb-1 block">Code Promo</label>
                  <div className="flex gap-2">
                      <input 
                        type="text" 
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder="Entrez votre code"
                        className="flex-1 border p-2 rounded-lg text-sm uppercase font-bold focus:outline-none focus:border-blue-600"
                        disabled={!!appliedPromo}
                      />
                      {!appliedPromo ? (
                        <button onClick={handleApplyPromo} className="bg-black text-white px-3 py-2 rounded-lg font-bold text-xs">OK</button>
                      ) : (
                        <button onClick={() => { setAppliedPromo(null); setPromoMessage(""); setPromoInput(""); }} className="bg-red-500 text-white px-3 py-2 rounded-lg font-bold text-xs">X</button>
                      )}
                  </div>
                  {promoMessage && <p className="text-xs text-blue-600 mt-1 font-medium">{promoMessage}</p>}
               </div>

               <div className="space-y-2 mb-4">
                   <div className="flex justify-between text-sm text-gray-500"><span>Sous-total</span><span>{cartSubTotal.toLocaleString()} FCFA</span></div>
                   {appliedPromo && (
                       <div className="flex justify-between text-sm text-green-600 font-bold">
                           <span>Réduction ({appliedPromo.code})</span>
                           <span>- {discountAmount.toLocaleString()} FCFA</span>
                       </div>
                   )}
                   <div className="flex justify-between text-xl font-black text-[#0A1128]"><span>Total</span><span>{cartFinalTotal.toLocaleString()} FCFA</span></div>
                   <p className="text-xs text-gray-400">{cartSubTotal >= 20000 ? '🚚 Livraison offerte' : 'Frais de livraison selon votre ville, ajoutés à l\'étape suivante'}</p>
               </div>

               <button onClick={() => { setIsCartOpen(false); setIsCheckoutOpen(true); }} disabled={cart.length === 0} className="w-full bg-[#0A1128] text-white py-4 rounded-xl font-bold hover:bg-blue-900 transition flex items-center justify-center gap-2 shadow-xl disabled:opacity-50">
                 Passer la commande
               </button>
            </div>
          </div>
        </div>
      )}

      <section className="pt-48 pb-16 px-4 text-center max-w-5xl mx-auto relative">
         <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-blue-100 rounded-full blur-[100px] -z-10 opacity-50"></div>
         {noel && <NoelHero />}
         <div className="inline-flex items-center gap-2 bg-white border border-blue-100 px-4 py-1.5 rounded-full mb-8 shadow-sm animate-in fade-in slide-in-from-bottom-4 duration-700"><span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span><span className="text-xs font-bold text-blue-900 tracking-widest uppercase">Collection Vision 2026</span></div>
         <h1 className="text-5xl md:text-8xl font-black mb-6 leading-[1.1] tracking-tighter text-[#0A1128] animate-in fade-in zoom-in duration-1000">ELEVATE <br/> <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-800 to-blue-500">YOUR STANDARD</span></h1>
         <p className="text-gray-500 text-lg mb-10 max-w-xl mx-auto leading-relaxed font-medium">Blue Energy redéfinit l'essentiel. Coupes oversize, matières lourdes (200gsm+). Le luxe n'a jamais été aussi simple.</p>
         <div className="flex justify-center animate-in fade-in slide-in-from-bottom-10 duration-1000 delay-300"><a href="#collection" className="bg-[#0A1128] text-white px-8 py-3 rounded-full font-bold hover:bg-blue-900 transition flex items-center gap-2 shadow-xl hover:-translate-y-1">Découvrir le Drop 2026 <ArrowRight size={18} /></a></div>
      </section>

      <div className="w-full bg-[#0A1128] text-white py-4 border-y border-blue-900 flex justify-center">
        <div className="flex flex-wrap gap-4 md:gap-12 justify-center items-center font-bold tracking-[0.2em] uppercase text-xs md:text-sm px-4">
           <span className="text-gray-300">Blue Energy</span>
           <span className="hidden md:block w-1.5 h-1.5 rounded-full bg-blue-500"></span>
           <span className="text-white">Qualité Premium 2026</span>
           <span className="hidden md:block w-1.5 h-1.5 rounded-full bg-blue-500"></span>
           <span className="text-gray-300 text-center">Livraison internationale</span>
        </div>
      </div>

      <section id="philosophie" className="py-20 bg-white relative overflow-hidden">
         <div className="max-w-6xl mx-auto px-4 grid md:grid-cols-2 gap-16 items-center">
           <div className="order-2 md:order-1 h-[500px] bg-gray-100 rounded-3xl relative overflow-hidden group">
              <Image src="/images/ensemble-1.jpg" alt="Lifestyle" fill className="object-cover object-top group-hover:scale-105 transition duration-700 opacity-90" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-8"><div><p className="text-white font-bold text-2xl">Designed in Cameroon.</p><p className="text-gray-300 text-sm">Crafted for the world.</p></div></div>
           </div>
           <div className="order-1 md:order-2">
             <h2 className="text-3xl md:text-4xl font-black mb-6 leading-tight text-[#0A1128]">PLUS QU'UNE MARQUE,<br/>UNE EMPREINTE.</h2>
             <p className="text-gray-500 mb-8 text-lg leading-relaxed">Nous avons abandonné le superflu pour revenir à l'essentiel. Des coupes parfaites, des matières nobles et ce bleu profond qui nous caractérise.</p>
             <div className="space-y-4">{["Coton premium certifié (220 GSM)", "Finition broderie haute définition", "Design universel & intemporel"].map((item, i) => (<div key={i} className="flex items-center gap-4 p-3 rounded-xl hover:bg-gray-50 transition border border-transparent hover:border-gray-100"><CheckCircle className="text-blue-600 shrink-0" size={20}/> <span className="font-bold text-gray-800">{item}</span></div>))}</div>
           </div>
         </div>
      </section>

      {noel && <GiftIdeas products={products} onOpen={(p) => setSelectedProduct(p)} />}

      <section id="collection" className="py-24 px-4 max-w-7xl mx-auto">
        <div className="text-center mb-12"><h2 className="text-4xl font-black mb-2 tracking-tight text-[#0A1128]">LES ESSENTIELS 2026</h2><p className="text-gray-400 font-medium">Les pièces maîtresses pour refaire votre garde-robe.</p></div>
        <div className="flex justify-center gap-3 mb-12 overflow-x-auto pb-4 scrollbar-hide">
          {(['all', 'hoodie', 't-shirt', 'polo', 'jogging', 'accessoire'] as const).map((cat) => (
            <button key={cat} onClick={() => setSelectedCategory(cat)} className={`px-6 py-2 rounded-full font-bold uppercase text-xs tracking-wider transition whitespace-nowrap border ${selectedCategory === cat ? 'bg-[#0A1128] text-white border-[#0A1128]' : 'bg-white text-gray-500 border-gray-200 hover:border-gray-400'}`}>{cat === 'all' ? 'Tout voir' : cat + 's'}</button>
          ))}
        </div>
        <div className="grid md:grid-cols-3 gap-10">
          {filteredProducts.map((product) => (
            <div key={product.id} onClick={() => setSelectedProduct(product)} className="group cursor-pointer">
              <div className="relative aspect-[4/5] bg-gray-100 rounded-[2rem] overflow-hidden mb-4 shadow-sm group-hover:shadow-2xl transition duration-500 border border-gray-100">
                <div className="absolute top-4 left-4 z-10 bg-white/90 backdrop-blur px-3 py-1 text-xs font-bold rounded-full uppercase text-[#0A1128] shadow-sm">{product.tag}</div>
                {product.stock === 0 && <div className="absolute top-4 right-4 z-10 bg-red-600 text-white px-3 py-1 text-xs font-bold rounded-full uppercase">Épuisé</div>}
                <Image src={product.images[(product.colorImages && cardColor[product.id] !== undefined ? product.colorImages[cardColor[product.id]] : 0) ?? 0]} alt={product.title} fill className={`object-cover transition duration-700 ${product.stock === 0 ? 'grayscale' : 'group-hover:scale-105'}`} />
                <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition flex items-end justify-center p-6"><span className="w-full bg-white text-[#0A1128] py-3 rounded-xl font-bold shadow-xl transform translate-y-4 group-hover:translate-y-0 transition flex items-center justify-center gap-2"><Plus size={18} /> Voir détails</span></div>
              </div>
              <div className="px-2">
                 <div className="flex justify-between items-start mb-1"><h3 className="font-bold text-lg leading-tight">{product.title}</h3><p className="text-blue-700 font-bold">{product.price.toLocaleString()} FCFA</p></div>
                 {product.colorImages && product.colors.length > 1 && (
                   <div className="flex gap-2 mb-2" onClick={(e) => e.stopPropagation()}>
                     {product.colors.map(c => (
                       <button key={c} type="button" title={c} aria-label={c} onClick={() => setCardColor(prev => ({ ...prev, [product.id]: c }))} className={`w-6 h-6 rounded-full border-2 transition ${(cardColor[product.id] ?? product.colors[0]) === c ? 'border-[#0A1128] scale-110' : 'border-gray-200'}`} style={{ backgroundColor: COLOR_HEX[c] ?? '#ccc' }} />
                     ))}
                   </div>
                 )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="lookbook" className="py-24 px-4 bg-[#0A1128] text-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-black mb-2 tracking-tight">LOOKBOOK</h2>
            <p className="text-blue-200/70 font-medium">Blue Energy porté. Touchez une photo pour découvrir l'article.</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">
            {LOOKBOOK.map((item, i) => {
              const prod = products.find(pr => pr.id === item.productId);
              if (!prod) return null;
              return (
                <button key={i} type="button" onClick={() => { if (item.color) setCardColor(prev => ({ ...prev, [prod.id]: item.color as string })); setSelectedProduct(prod); }} className="group relative aspect-[4/5] rounded-2xl overflow-hidden text-left">
                  <Image src={item.src} alt={item.label} fill sizes="(min-width: 768px) 25vw, 50vw" className="object-cover transition duration-700 group-hover:scale-105" />
                  <div className="absolute inset-x-0 bottom-0 p-3 md:p-4 bg-gradient-to-t from-black/70 to-transparent">
                    <span className="text-xs md:text-sm font-bold">{item.label}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <Referral />

      <footer className="py-16 border-t border-gray-100 text-center bg-white relative">
        <div className="relative w-12 h-12 mx-auto mb-6 shadow-xl rounded-full overflow-hidden">
            <Image src="/logo.jpeg" alt="Logo" fill className="object-cover" />
        </div>
        <p className="font-black text-2xl tracking-tighter mb-6 text-[#0A1128]">BLUE ENERGY</p>
        
        <div className="flex justify-center gap-8 mb-8 text-sm font-bold text-gray-400 uppercase tracking-widest flex-wrap px-4">
            <a href="https://www.instagram.com/blueenergy237?igsh=ODlqdnkxb255YnA4&utm_source=qr" target="_blank" className="hover:text-[#0A1128] transition">Instagram</a>
            <a href="https://www.tiktok.com/@bluenergy237?_r=1&_t=ZN-92D2KTJMpQU" target="_blank" className="hover:text-[#0A1128] transition">TikTok</a>
            <a href="https://whatsapp.com/channel/0029VaR2SDvCxoAunCACDW1E" target="_blank" className="hover:text-[#0A1128] transition">Chaîne WhatsApp</a>
        </div>
        
        <div className="text-gray-400 text-sm space-y-2">
            <p>© 2026 Blue Energy. All rights reserved.</p>
            <p className="text-xs opacity-60">Designed in Yaoundé, Cameroon.</p>
        </div>
        <div className="absolute bottom-4 right-4 opacity-50 hover:opacity-100 transition z-10">
          <button onClick={() => setIsAdminOpen(true)} className="flex items-center gap-2 text-xs font-bold text-gray-300 hover:text-[#0A1128]"><Lock size={12} /> Admin</button>
        </div>
      </footer>
    </div>
  );
}