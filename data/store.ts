// Types définis pour toute l'application
export type Category = 'hoodie' | 't-shirt' | 'polo' | 'jogging' | 'accessoire';

export type DeliveryZone = { city: string; fee: number };

export type PromoCode = {
  code: string;
  percent: number;
  minAmount: number;
  endsAt?: string | null;
  kind?: string;
};

export type Product = {
    id: number;
    title: string;
    price: number;
    tag: string;
    desc: string;
    category: Category;
    images: string[]; // Tableau d'images pour la galerie
    stock: number;
    sizes: string[];  // ex: ['S', 'M', 'L']
    colors: string[]; // ex: ['Navy', 'Black']
    colorImages?: Record<string, number>; // couleur -> index de la photo à afficher
    variantStock?: Record<string, number>; // "couleur|taille" -> quantité (venant de la base)
  };
  
  export type CartItem = Product & { 
    quantity: number;
    selectedSize: string;
    selectedColor: string;
  };
  
  // Catalogue (grille des prix professionnelle — broderie uniquement)
export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 1,
    title: "The Signature Hoodie",
    price: 10000,
    tag: "Best Seller",
    desc: "Pull à capuche en molleton lourd, intérieur gratté, broderie Blue Energy. Coupe oversize intemporelle.",
    category: 'hoodie',
    images: ["/images/pull-blanc.jpg", "/images/pull-rouge.jpg", "/images/pull-bleu-roi.jpg", "/images/pull-rose.jpg", "/images/pull-marine.jpg", "/images/pull-bleu-ciel.jpg", "/images/pull-marron.jpg", "/images/pull-blanc-2.jpg", "/images/pull-blanc-3.jpg", "/images/pull-blanc-4.jpg"],
    stock: 10,
    sizes: ["M", "L", "XL", "XXL"],
    colors: ["Blanc", "Rouge", "Bleu roi", "Rose", "Marine", "Bleu ciel", "Marron"],
    colorImages: { "Blanc": 0, "Rouge": 1, "Bleu roi": 2, "Rose": 3, "Marine": 4, "Bleu ciel": 5, "Marron": 6 }
  },
  {
    id: 3,
    title: "Casquette Blue Energy",
    price: 5000,
    tag: "Accessoire",
    desc: "Casquette en coton épais, visière courbée avec surpiqûres, œillets de ventilation, fermeture ajustable et broderie Blue Energy en relief.",
    category: 'accessoire',
    images: [
      "/images/casquette-navy.jpg",
      "/images/casquette-bordeaux.jpg",
      "/images/casquette-kaki.jpg",
      "/images/casquette-bleu-ciel.jpg"
    ],
    stock: 15,
    sizes: ["Unique"],
    colors: ["Navy", "Bordeaux", "Kaki", "Bleu ciel"],
    colorImages: { "Navy": 0, "Bordeaux": 1, "Kaki": 2, "Bleu ciel": 3 }
  },
  {
    id: 4,
    title: "Ensemble Bleu Ciel",
    price: 18000,
    tag: "Nouveau",
    desc: "Pull à capuche + pantalon jogging assortis en molleton épais, bleu ciel, broderie Blue Energy sur les deux pièces. Le look complet.",
    category: 'jogging',
    images: ["/images/ensemble-1.jpg", "/images/ensemble-2.jpg"],
    stock: 10,
    sizes: ["M", "L", "XL", "XXL"],
    colors: ["Bleu ciel"]
  },
  {
    id: 7,
    title: "Ensemble Blanc",
    price: 18000,
    tag: "Nouveau",
    desc: "Pull à capuche + pantalon jogging assortis en molleton épais, blanc, broderie Blue Energy bleu roi sur les deux pièces. Le look complet, version blanche.",
    category: 'jogging',
    images: ["/images/ensemble-blanc-studio-1.jpg", "/images/ensemble-blanc-studio-2.jpg", "/images/ensemble-blanc-a.jpg", "/images/ensemble-blanc-b.jpg", "/images/ensemble-blanc-c.jpg"],
    stock: 10,
    sizes: ["M", "L", "XL", "XXL"],
    colors: ["Blanc"]
  },
  {
    id: 8,
    title: "Ensemble Rouge",
    price: 18000,
    tag: "Nouveau",
    desc: "Pull à capuche + pantalon jogging assortis en molleton épais, rouge, broderie Blue Energy blanche sur les deux pièces. Un look qui ne passe pas inaperçu.",
    category: 'jogging',
    images: ["/images/ensemble-rouge-1.jpg", "/images/ensemble-rouge-2.jpg"],
    stock: 10,
    sizes: ["M", "L", "XL", "XXL"],
    colors: ["Rouge"]
  },
  {
    id: 5,
    title: "Polo Manches Longues",
    price: 7000,
    tag: "Nouveau",
    desc: "Polo à manches longues : col chemise sur encolure en V, manches rayées et broderie Blue Energy. Une pièce habillée et confortable, disponible en trois couleurs.",
    category: 'polo',
    images: ["/images/polo-ml-navy.jpg", "/images/polo-ml-bordeaux.jpg", "/images/polo-ml-kaki.jpg"],
    stock: 10,
    sizes: ["M", "L", "XL", "XXL"],
    colors: ["Navy", "Bordeaux", "Kaki"],
    colorImages: { "Navy": 0, "Bordeaux": 1, "Kaki": 2 }
  },
  {
    id: 6,
    title: "T-shirt Signature",
    price: 6500,
    tag: "Nouveau",
    desc: "T-shirt en coton jersey, col côtelé et coupe ajustée, avec la broderie Blue Energy sur la poitrine, disponible en 7 coloris.",
    category: 't-shirt',
    images: ["/images/tshirt-sauge.jpg", "/images/tshirt-noir-1.jpg", "/images/tshirt-rose.jpg", "/images/tshirt-violet.jpg", "/images/tshirt-vert-foret.jpg", "/images/tshirt-vert-pomme.jpg", "/images/tshirt-marron.jpg", "/images/tshirt-noir-2.jpg", "/images/tshirt-noir-3.jpg", "/images/tshirt-noir-4.jpg", "/images/tshirt-noir-5.jpg", "/images/tshirt-rose-modele-1.jpg", "/images/tshirt-rose-modele-2.jpg"],
    stock: 20,
    sizes: ["S", "M", "L", "XL"],
    colors: ["Sauge", "Noir", "Rose", "Violet", "Vert forêt", "Vert pomme", "Marron"],
    colorImages: { Sauge: 0, Noir: 1, Rose: 2, Violet: 3, "Vert forêt": 4, "Vert pomme": 5, Marron: 6 }
  }
];


// Lookbook : photos portées, chaque photo ouvre l'article correspondant
export const LOOKBOOK: { src: string; productId: number; color?: string; label: string }[] = [
  { src: "/images/ensemble-rouge-1.jpg", productId: 8, label: "Ensemble Rouge" },
  { src: "/images/pull-bleu-ciel.jpg", productId: 1, color: "Bleu ciel", label: "Hoodie Bleu ciel" },
  { src: "/images/ensemble-blanc-studio-1.jpg", productId: 7, label: "Ensemble Blanc" },
  { src: "/images/pull-marron.jpg", productId: 1, color: "Marron", label: "Hoodie Marron" },
  { src: "/images/tshirt-rose-modele-1.jpg", productId: 6, color: "Rose", label: "T-shirt Rose" },
  { src: "/images/ensemble-rouge-2.jpg", productId: 8, label: "Ensemble Rouge" },
  { src: "/images/ensemble-blanc-studio-2.jpg", productId: 7, label: "Ensemble Blanc" },
  { src: "/images/tshirt-rose-modele-2.jpg", productId: 6, color: "Rose", label: "T-shirt Rose" },
];
