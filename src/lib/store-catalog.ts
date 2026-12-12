// Everything the store sells: the one copy of the catalogue (the old app had three). The browser
// shows it; the server checks prices and slots against it, so neither can be faked.

export type Slot = "hat" | "shirt" | "pants" | "shoes" | "accessory";
export type ItemCurrency = "free" | "points" | "coins";

export type StoreItem = {
  id: string;
  slot: Slot;
  name: string;
  emoji: string;
  color: string;
  price: number;
  currency: ItemCurrency;
  desc: string;
};

export const SLOTS: readonly Slot[] = ["hat", "shirt", "pants", "shoes", "accessory"];

// prettier-ignore
export const STORE_ITEMS: readonly StoreItem[] = [
  { id: "hat_beanie", slot: "hat", name: "Beanie", emoji: "🧢", color: "#ef4444", price: 0, currency: "free", desc: "Classic streetwear" },
  { id: "hat_cap", slot: "hat", name: "Snapback", emoji: "🧢", color: "#3b82f6", price: 80, currency: "points", desc: "Front to back" },
  { id: "hat_cowboy", slot: "hat", name: "Cowboy Hat", emoji: "🤠", color: "#d97706", price: 150, currency: "points", desc: "Yeehaw" },
  { id: "hat_tophat", slot: "hat", name: "Top Hat", emoji: "🎩", color: "#1a1a2e", price: 250, currency: "points", desc: "Fancy" },
  { id: "hat_crown", slot: "hat", name: "Crown", emoji: "👑", color: "#fbbf24", price: 500, currency: "points", desc: "For legends" },
  { id: "hat_bucket", slot: "hat", name: "Bucket Hat", emoji: "🪣", color: "#22c55e", price: 120, currency: "points", desc: "Festival essential" },
  { id: "hat_beret", slot: "hat", name: "Beret", emoji: "🎨", color: "#a855f7", price: 180, currency: "points", desc: "Very artistic" },
  { id: "hat_halo", slot: "hat", name: "Halo", emoji: "😇", color: "#fef3c7", price: 2, currency: "coins", desc: "Angelic edition" },
  { id: "shirt_black", slot: "shirt", name: "Black Tee", emoji: "👕", color: "#1a1a1a", price: 0, currency: "free", desc: "The classic" },
  { id: "shirt_band", slot: "shirt", name: "Band Tee", emoji: "👕", color: "#7c3aed", price: 100, currency: "points", desc: "Vintage feel" },
  { id: "shirt_flannel", slot: "shirt", name: "Flannel", emoji: "🟥", color: "#dc2626", price: 140, currency: "points", desc: "Indie crowd" },
  { id: "shirt_denim", slot: "shirt", name: "Denim Jacket", emoji: "🫐", color: "#1d4ed8", price: 220, currency: "points", desc: "Toronto winter" },
  { id: "shirt_leather", slot: "shirt", name: "Leather Jacket", emoji: "🖤", color: "#18181b", price: 350, currency: "points", desc: "Punk approved" },
  { id: "shirt_hoodie", slot: "shirt", name: "Hoodie", emoji: "👕", color: "#64748b", price: 160, currency: "points", desc: "Comfy" },
  { id: "shirt_neon", slot: "shirt", name: "Neon Windbreaker", emoji: "🌈", color: "#ec4899", price: 3, currency: "coins", desc: "Glow in dark" },
  { id: "shirt_suit", slot: "shirt", name: "Suit Jacket", emoji: "🤵", color: "#1e293b", price: 400, currency: "points", desc: "Jazz approved" },
  { id: "pants_black", slot: "pants", name: "Black Jeans", emoji: "👖", color: "#18181b", price: 0, currency: "free", desc: "Classic" },
  { id: "pants_ripped", slot: "pants", name: "Ripped Jeans", emoji: "👖", color: "#1e40af", price: 120, currency: "points", desc: "Pre-distressed" },
  { id: "pants_cargos", slot: "pants", name: "Cargo Pants", emoji: "🟩", color: "#4d7c0f", price: 150, currency: "points", desc: "Pockets for merch" },
  { id: "pants_plaid", slot: "pants", name: "Plaid Trousers", emoji: "🟧", color: "#c2410c", price: 200, currency: "points", desc: "Vintage find" },
  { id: "pants_leather", slot: "pants", name: "Leather Pants", emoji: "🖤", color: "#292524", price: 300, currency: "points", desc: "Stage presence" },
  { id: "pants_track", slot: "pants", name: "Track Pants", emoji: "👟", color: "#0ea5e9", price: 90, currency: "points", desc: "Festival ready" },
  { id: "shoes_sneaker", slot: "shoes", name: "White Sneakers", emoji: "👟", color: "#f8fafc", price: 0, currency: "free", desc: "Fresh out box" },
  { id: "shoes_boots", slot: "shoes", name: "Doc Martens", emoji: "🥾", color: "#292524", price: 180, currency: "points", desc: "Mosh pit ready" },
  { id: "shoes_hightop", slot: "shoes", name: "High Tops", emoji: "👟", color: "#ef4444", price: 140, currency: "points", desc: "Classic Chucks" },
  { id: "shoes_chelsea", slot: "shoes", name: "Chelsea Boots", emoji: "🥾", color: "#78350f", price: 220, currency: "points", desc: "Jazz nights" },
  { id: "shoes_platform", slot: "shoes", name: "Platforms", emoji: "👠", color: "#7c3aed", price: 3, currency: "coins", desc: "+4 inches" },
  { id: "shoes_slides", slot: "shoes", name: "Slides", emoji: "🩴", color: "#fbbf24", price: 60, currency: "points", desc: "Comfort first" },
  { id: "acc_guitar", slot: "accessory", name: "Guitar", emoji: "🎸", color: "#d97706", price: 200, currency: "points", desc: "Air guitar unlocked" },
  { id: "acc_chain", slot: "accessory", name: "Gold Chain", emoji: "📿", color: "#fbbf24", price: 150, currency: "points", desc: "Drip activated" },
  { id: "acc_shades", slot: "accessory", name: "Sunglasses", emoji: "🕶️", color: "#1a1a1a", price: 100, currency: "points", desc: "Indoors fine too" },
  { id: "acc_headphones", slot: "accessory", name: "Headphones", emoji: "🎧", color: "#22d3ee", price: 180, currency: "points", desc: "Always in zone" },
  { id: "acc_camera", slot: "accessory", name: "Camera", emoji: "📸", color: "#64748b", price: 250, currency: "points", desc: "Document everything" },
  { id: "acc_vinyl", slot: "accessory", name: "Vinyl Record", emoji: "💿", color: "#a855f7", price: 120, currency: "points", desc: "Crate digger" },
  { id: "acc_baton", slot: "accessory", name: "Glow Stick", emoji: "🟢", color: "#22c55e", price: 50, currency: "points", desc: "Rave essential" },
  { id: "acc_cape", slot: "accessory", name: "Cape", emoji: "🦸", color: "#ec4899", price: 4, currency: "coins", desc: "Legendary look" },
];

/** Emotes: how your bard reacts on My Bard. Bought with points, not worn. */
export type Emote = {
  id: string;
  name: string;
  price: number;
  currency: "points";
  desc: string;
  /** The CSS animation it plays: bf-emote-<move>. */
  move: "wave" | "headbang" | "jump";
};

export const EMOTES: readonly Emote[] = [
  {
    id: "emote_wave",
    name: "Wave",
    price: 40,
    currency: "points",
    desc: "Say hi to the crowd",
    move: "wave",
  },
  {
    id: "emote_headbang",
    name: "Headbang",
    price: 80,
    currency: "points",
    desc: "Feel the riff",
    move: "headbang",
  },
  {
    id: "emote_jump",
    name: "Victory Jump",
    price: 120,
    currency: "points",
    desc: "Front row energy",
    move: "jump",
  },
];

/** The emote with this id, if there is one. */
export const storeEmote = (id: string) => EMOTES.find((e) => e.id === id);

const BY_ID = new Map(STORE_ITEMS.map((item) => [item.id, item]));

/** The catalogue item with this id, if there is one. */
export function storeItem(id: string): StoreItem | undefined {
  return BY_ID.get(id);
}

/** Slot → item id of what a player is wearing. */
export type EquippedIds = Partial<Record<Slot, string>>;

/**
 * The equipped items stored on a profile, keeping only real items in their own slots (so a
 * stored value from anywhere can't put a hat on someone's feet).
 */
export function parseEquipped(value: unknown): EquippedIds {
  const result: EquippedIds = {};
  if (!value || typeof value !== "object") return result;
  for (const slot of SLOTS) {
    const id = (value as Record<string, unknown>)[slot];
    if (typeof id === "string" && storeItem(id)?.slot === slot) result[slot] = id;
  }
  return result;
}
