// Generates 500 SAMPLE products into data/products.json.
// These are placeholders until the store gives its real stock list.
// Run: node scripts/generate-products.mjs [count]
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const COUNT = Number(process.argv[2] || 500);

// Seeded random so the catalogue is the same every time.
let seed = 20261230;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (min, max) => min + Math.floor(rand() * (max - min + 1));

const BRANDS = ["Little Factory", "PlayCraft", "TinyTots", "BrightBox", "ZoomKids", "FunForge", "WonderWorks", "HappyHands"];

// category -> name templates, emojis, price range, ages
const CATEGORIES = {
  "building-blocks": {
    items: [["Building Blocks Set", "🧱"], ["Magnetic Tiles", "🧲"], ["Wooden Block Tower", "🏗️"], ["Construction Bricks", "🧱"], ["Castle Builder Kit", "🏰"], ["City Builder Set", "🏙️"]],
    sizes: ["(50 Pieces)", "(100 Pieces)", "(150 Pieces)", "(250 Pieces)", "Jumbo Pack", "Starter Pack"],
    price: [299, 2499], ages: ["1-3", "3-5", "6-8"],
  },
  "remote-control": {
    items: [["Remote Control Car", "🏎️"], ["RC Rock Crawler", "🚙"], ["RC Stunt Car", "🚗"], ["RC Racing Boat", "🚤"], ["RC Helicopter", "🚁"], ["RC Motorbike", "🏍️"], ["Mini Drone", "🛸"], ["RC Monster Truck", "🛻"]],
    sizes: ["(Speedster)", "2.4 GHz", "Rechargeable", "1:16 Scale", "1:24 Scale", "with Lights"],
    price: [599, 4999], ages: ["6-8", "9+"],
  },
  puzzles: {
    items: [["Jigsaw Puzzle", "🧩"], ["Floor Puzzle", "🧩"], ["Wooden Shape Puzzle", "🔷"], ["World Map Puzzle", "🗺️"], ["Animal Puzzle Set", "🦁"], ["3D Puzzle", "🧊"]],
    sizes: ["(24 Pieces)", "(48 Pieces)", "(100 Pieces)", "(250 Pieces)", "(Animal World)", "(Space Theme)"],
    price: [199, 1499], ages: ["1-3", "3-5", "6-8", "9+"],
  },
  "soft-toys": {
    items: [["Teddy Bear", "🧸"], ["Plush Elephant", "🐘"], ["Bunny Soft Toy", "🐰"], ["Unicorn Plush", "🦄"], ["Panda Cuddle Toy", "🐼"], ["Puppy Plush", "🐶"], ["Kitty Soft Toy", "🐱"], ["Dino Plush", "🦖"]],
    sizes: ["(25 cm)", "(35 cm)", "(50 cm)", "(Teddy Buddy)", "Super Soft", "Jumbo"],
    price: [249, 1999], ages: ["0-12m", "1-3", "3-5", "6-8"],
  },
  "art-craft": {
    items: [["Art Set for Kids", "🎨"], ["Colouring Kit", "🖍️"], ["Clay Modelling Set", "🏺"], ["Slime Making Kit", "🫧"], ["Bracelet Making Kit", "📿"], ["Sticker Activity Book", "📒"], ["Paint by Numbers", "🖌️"]],
    sizes: ["(150 Pieces)", "(68 Pieces)", "Deluxe Box", "Starter Kit", "Glitter Edition", "Mega Pack"],
    price: [149, 1499], ages: ["3-5", "6-8", "9+"],
  },
  "pretend-play": {
    items: [["Kitchen Play Set", "🍳"], ["Doctor Kit", "🩺"], ["Tool Kit Set", "🛠️"], ["Tea Party Set", "🫖"], ["Supermarket Play Set", "🛒"], ["Beauty Salon Set", "💄"], ["Ice Cream Cart", "🍦"]],
    sizes: ["(20 Pieces)", "(32 Pieces)", "with Sounds", "Mini", "Deluxe", "Carry Case"],
    price: [299, 3499], ages: ["3-5", "6-8"],
  },
  "baby-toddler": {
    items: [["Wooden Stacking Rings Toy", "🌈"], ["Baby Rattle Set", "🪇"], ["Musical Activity Cube", "🎵"], ["Teether Toy", "🍼"], ["Shape Sorter", "🔶"], ["Push Along Walker", "🚼"], ["Bath Toys Set", "🛁"], ["Soft Book", "📘"]],
    sizes: ["(Pack of 3)", "(Pack of 6)", "BPA Free", "with Lights", "Classic", "Pastel"],
    price: [99, 1999], ages: ["0-12m", "1-3"],
  },
  "outdoor-games": {
    items: [["Kids Scooter", "🛴"], ["Football", "⚽"], ["Badminton Set", "🏸"], ["Cricket Kit", "🏏"], ["Bubble Gun", "🫧"], ["Skipping Rope", "🪢"], ["Frisbee Disc", "🥏"], ["Basketball Hoop", "🏀"]],
    sizes: ["(Adjustable)", "Size 3", "Size 5", "Junior", "with Bag", "Light Up"],
    price: [149, 3999], ages: ["3-5", "6-8", "9+"],
  },
  dolls: {
    items: [["Fashion Doll", "👸"], ["Princess Doll", "👑"], ["Baby Doll", "👶"], ["Doll House", "🏠"], ["Doll Wardrobe Set", "👗"], ["Rag Doll", "🪆"]],
    sizes: ["with Accessories", "(30 cm)", "Party Edition", "Dress Up Set", "Deluxe", "Mini"],
    price: [399, 3999], ages: ["3-5", "6-8", "9+"],
  },
  "board-games": {
    items: [["Ludo & Snakes Ladders", "🎲"], ["Chess Set", "♟️"], ["Business Board Game", "💰"], ["Memory Card Game", "🃏"], ["Carrom Board", "🎯"], ["Word Building Game", "🔤"], ["Family Quiz Game", "❓"]],
    sizes: ["2-in-1", "Travel Size", "Wooden", "Classic", "Deluxe", "Junior"],
    price: [199, 2499], ages: ["3-5", "6-8", "9+"],
  },
  "learning-stem": {
    items: [["Learning Laptop", "💻"], ["Science Experiment Kit", "🔬"], ["Robotics Kit", "🤖"], ["Solar Car Kit", "☀️"], ["Chemistry Lab Set", "🧪"], ["Magnetic Number Board", "🔢"], ["Telescope for Kids", "🔭"], ["Dinosaur Toy Set", "🦕"]],
    sizes: ["(for Kids)", "(3 pcs)", "Junior", "Pro", "(30 Experiments)", "Bilingual"],
    price: [299, 3999], ages: ["3-5", "6-8", "9+"],
  },
  "ride-ons": {
    items: [["Ride-on Car", "🚙"], ["Kids Tricycle", "🚲"], ["Balance Bike", "🚲"], ["Battery Jeep", "🛻"], ["Swing Car", "🏎️"], ["Rocking Horse", "🐴"]],
    sizes: ["12V", "6V", "with Remote", "Classic", "with Music", "Deluxe"],
    price: [1499, 14999], ages: ["1-3", "3-5", "6-8"],
  },
};

const COLORS = ["#FFE8A3", "#CDE7FF", "#D9F5DD", "#FFD9E1", "#E8DDFF", "#FFE2C6", "#D2F4F1", "#F9E1FF"];

const roundPrice = (p) => Math.max(99, Math.round(p / 50) * 50 - 1);
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const catKeys = Object.keys(CATEGORIES);
const products = [];
const usedSlugs = new Set();

for (let i = 0; i < COUNT; i++) {
  const category = catKeys[i % catKeys.length];
  const c = CATEGORIES[category];
  const [base, emoji] = pick(c.items);
  const name = `${base} ${pick(c.sizes)}`;
  const brand = pick(BRANDS);
  const price = roundPrice(between(c.price[0], c.price[1]));
  const discount = pick([0, 0, 10, 15, 20, 25, 30]);
  const mrp = discount ? roundPrice(price / (1 - discount / 100)) : price;
  let slug = slugify(name);
  if (usedSlugs.has(slug)) slug = `${slug}-${i + 1}`;
  usedSlugs.add(slug);

  products.push({
    id: `LF${String(i + 1).padStart(4, "0")}`,
    slug,
    name,
    category,
    brand,
    age: pick(c.ages),
    price,
    mrp,
    discount: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0,
    rating: Math.round((3.8 + rand() * 1.1) * 10) / 10,
    reviews: between(12, 12000),
    emoji,
    image: `/products/${slugify(base)}.jpg`, // stock photo per toy type, see data/image-credits.json
    color: pick(COLORS),
    inStock: rand() > 0.08,
    bestseller: rand() > 0.85,
    isNew: rand() > 0.88,
    sample: true,
  });
}

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "products.json");
writeFileSync(out, JSON.stringify(products, null, 1));
console.log(`Wrote ${products.length} sample products to ${out}`);
