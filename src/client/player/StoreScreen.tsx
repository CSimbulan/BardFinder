"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { useState, type CSSProperties } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { CityAvatar } from "@/client/avatar/CityAvatar";
import { gearFor } from "@/client/avatar/draw";
import { ItemIcon } from "@/client/avatar/ItemIcon";
import { useToast } from "@/client/components/Toast";
import { BUY_ITEM, ME_QUERY, UNEQUIP_ITEM } from "@/client/operations";
import { soundBuy, soundError } from "@/client/sounds";
import { SLOTS, STORE_ITEMS, type Slot, type StoreItem } from "@/lib/store-catalog";

// The store ("The Drop"), carried over from the old app. The server checks every price and
// balance; the page only asks. Left out: the dev "Get Rich" button and the paid upgrade cards.

const SLOT_LABELS: Record<Slot, string> = {
  hat: "🎩 Hats",
  shirt: "👕 Shirts",
  pants: "👖 Pants",
  shoes: "👟 Shoes",
  accessory: "🎸 Accessories",
};

const slotEnum = (slot: Slot) =>
  slot.toUpperCase() as "HAT" | "SHIRT" | "PANTS" | "SHOES" | "ACCESSORY";

type Button = { label: string; bg: string; color: string; border: string };

export function StoreScreen() {
  const { data } = useQuery(ME_QUERY);
  const me = data?.me;
  const profile = me?.profile;
  const [activeSlot, setActiveSlot] = useState<Slot>("shirt");
  const [buying, setBuying] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<StoreItem | null>(null);
  const { show, toast } = useToast();
  const [buyItem] = useMutation(BUY_ITEM);
  const [unequipItem] = useMutation(UNEQUIP_ITEM);

  const equipped = profile?.equipped ?? {};
  const owned = me?.ownedItemIds ?? [];
  const points = profile?.points ?? 0;
  const coins = profile?.coins ?? 0;
  const gear = gearFor(equipped);
  const isEquipped = (item: StoreItem) => gear[item.slot]?.id === item.id;

  // The character tries on the item under the pointer.
  const previewGear = previewItem
    ? { ...gear, [previewItem.slot]: { id: previewItem.id, color: previewItem.color } }
    : gear;
  const slotItems = STORE_ITEMS.filter((i) => i.slot === activeSlot);

  const handleClick = async (item: StoreItem) => {
    if (!profile || buying) return;

    if (isEquipped(item)) {
      try {
        await unequipItem({ variables: { slot: slotEnum(item.slot) } });
        setPreviewItem(null);
        show(`${item.name} unequipped`, "blue");
      } catch (err) {
        show(errorMessage(err), "red");
      }
      return;
    }

    if (owned.includes(item.id)) {
      show("Go to ✏️ Edit Character → Change Clothes to equip!", "blue");
      return;
    }

    if (item.currency === "points" && points < item.price) {
      soundError();
      show(`Need ${item.price} pts!`, "red");
      return;
    }
    if (item.currency === "coins" && coins < item.price) {
      soundError();
      show(`Need ${item.price} coins!`, "red");
      return;
    }

    setBuying(item.id);
    try {
      await buyItem({ variables: { itemId: item.id } });
      soundBuy();
      setPreviewItem(null);
      show(
        item.currency === "free"
          ? `🎁 ${item.name} claimed & equipped!`
          : `🎉 ${item.name} bought & equipped!`,
      );
    } catch (err) {
      soundError();
      show(errorMessage(err), "red");
    }
    setBuying(null);
  };

  const buttonFor = (item: StoreItem): Button => {
    if (buying === item.id)
      return {
        label: "...",
        bg: "rgba(255,255,255,0.1)",
        color: "white",
        border: "rgba(255,255,255,0.1)",
      };
    if (isEquipped(item))
      return {
        label: "✓ Equipped",
        bg: "rgba(100,116,139,0.15)",
        color: "rgba(255,255,255,0.3)",
        border: "rgba(255,255,255,0.1)",
      };
    if (owned.includes(item.id))
      return {
        label: "OWNED",
        bg: "rgba(100,116,139,0.12)",
        color: "rgba(255,255,255,0.25)",
        border: "rgba(255,255,255,0.08)",
      };
    if (item.currency === "free")
      return {
        label: "🎁 Get Free",
        bg: "rgba(34,197,94,0.15)",
        color: "#86efac",
        border: "rgba(34,197,94,0.4)",
      };
    if (item.currency === "coins")
      return {
        label: `💎 ${item.price}`,
        bg: "rgba(168,85,247,0.15)",
        color: "#d8b4fe",
        border: "rgba(168,85,247,0.4)",
      };
    return {
      label: `⭐ ${item.price}`,
      bg: "rgba(251,191,36,0.15)",
      color: "#fbbf24",
      border: "rgba(251,191,36,0.4)",
    };
  };

  return (
    <div
      className="page-enter"
      style={{ paddingBottom: "6rem", maxWidth: 700, margin: "0 auto", overflow: "hidden" }}
    >
      {toast}

      <div style={{ padding: "1rem 1rem 0" }}>
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <h1
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 900,
              color: "white",
              fontSize: "1.8rem",
              margin: "0 0 4px",
            }}
          >
            🛍️ The Drop
          </h1>
          <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "13px", margin: 0 }}>
            Hover to preview · Click to equip
          </p>
        </div>

        {/* Balances */}
        <div style={{ display: "flex", gap: 10, marginBottom: 14, alignItems: "stretch" }}>
          <Balance icon="⭐" label="POINTS" value={points} color="#fbbf24" tint="251,191,36" />
          <Balance icon="💎" label="COINS" value={coins} color="#d8b4fe" tint="168,85,247" />
        </div>

        {/* The character trying things on */}
        <div style={{ marginBottom: 14 }}>
          <CityAvatar
            look={profile?.character}
            gear={previewGear}
            name={previewItem ? `👀 ${previewItem.name}` : (profile?.playerName ?? "")}
            size={130}
            fps={8}
          />
        </div>

        {/* Slot tabs */}
        <div
          style={{ display: "flex", gap: 6, marginBottom: 12, overflowX: "auto", paddingBottom: 2 }}
          className="no-scrollbar"
        >
          {SLOTS.map((slot) => {
            const on = activeSlot === slot;
            return (
              <button
                key={slot}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setActiveSlot(slot);
                  setPreviewItem(null);
                }}
                style={{
                  borderRadius: 999,
                  padding: "5px 12px",
                  fontSize: "11px",
                  fontWeight: 700,
                  border: "1px solid",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                  background: on ? "linear-gradient(135deg,#22d3ee,#3b82f6)" : "rgba(10,10,30,0.8)",
                  color: on ? "white" : "rgba(255,255,255,0.5)",
                  borderColor: on ? "#22d3ee" : "rgba(255,255,255,0.1)",
                  transition: "all 0.2s",
                  position: "relative",
                }}
              >
                {SLOT_LABELS[slot]}
                {gear[slot] && (
                  <div
                    style={{
                      position: "absolute",
                      top: 3,
                      right: 3,
                      width: 5,
                      height: 5,
                      borderRadius: "50%",
                      background: "#22d3ee",
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Items */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill,minmax(120px,1fr))",
            gap: 10,
            marginBottom: 14,
          }}
        >
          {slotItems.map((item) => {
            const ownedItem = owned.includes(item.id);
            const on = isEquipped(item);
            const previewing = previewItem?.id === item.id;
            const btn = buttonFor(item);
            return (
              <button
                key={item.id}
                type="button"
                aria-label={`${item.name}: ${btn.label === "..." ? "buying" : btn.label}`}
                onMouseEnter={() => setPreviewItem(item)}
                onMouseLeave={() => !buying && setPreviewItem(null)}
                onFocus={() => setPreviewItem(item)}
                onBlur={() => !buying && setPreviewItem(null)}
                onClick={() => handleClick(item)}
                style={{
                  background: on
                    ? `linear-gradient(145deg,${item.color}20,rgba(10,10,30,0.95))`
                    : previewing
                      ? `${item.color}12`
                      : "rgba(10,10,30,0.9)",
                  border: `${on ? "2px" : "1px"} solid ${on ? `${item.color}80` : previewing ? `${item.color}50` : "rgba(255,255,255,0.07)"}`,
                  borderRadius: "1rem",
                  padding: "0.85rem 0.6rem",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "all 0.15s",
                  position: "relative",
                  overflow: "hidden",
                  boxShadow: on ? `0 0 16px ${item.color}30` : "none",
                  opacity: ownedItem && !on && !previewing ? 0.75 : 1,
                  font: "inherit",
                  color: "inherit",
                  minWidth: 0,
                }}
              >
                {on && <span style={badge("#22d3ee", "white", 800)}>ON</span>}
                {ownedItem && !on && (
                  <span
                    style={{
                      ...badge("rgba(100,116,139,0.3)", "#94a3b8", 700),
                      border: "1px solid rgba(100,116,139,0.4)",
                    }}
                  >
                    OWNED
                  </span>
                )}
                {item.currency === "free" && !ownedItem && (
                  <span
                    style={{
                      ...badge("rgba(34,197,94,0.2)", "#86efac", 800),
                      right: "auto",
                      left: 5,
                    }}
                  >
                    FREE
                  </span>
                )}

                <div
                  style={{
                    margin: "0 auto 7px",
                    transition: "transform 0.15s",
                    transform: previewing ? "scale(1.1)" : "scale(1)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ItemIcon id={item.id} color={item.color} size={44} />
                </div>
                <span
                  style={{
                    display: "block",
                    fontFamily: "Poppins,sans-serif",
                    fontWeight: 800,
                    color: "white",
                    fontSize: "0.75rem",
                    margin: "0 0 3px",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.name}
                </span>
                <span
                  style={{
                    display: "block",
                    color: "rgba(255,255,255,0.3)",
                    fontSize: "9px",
                    margin: "0 0 7px",
                    lineHeight: 1.3,
                    minHeight: 20,
                  }}
                >
                  {item.desc}
                </span>
                <span
                  aria-hidden="true"
                  style={{
                    display: "block",
                    padding: "4px 6px",
                    borderRadius: 999,
                    fontSize: "9px",
                    fontWeight: 700,
                    background: btn.bg,
                    color: btn.color,
                    border: `1px solid ${btn.border}`,
                  }}
                >
                  {btn.label}
                </span>
              </button>
            );
          })}
        </div>

        <div
          style={{
            background: "linear-gradient(135deg,rgba(168,85,247,0.08),rgba(236,72,153,0.08))",
            border: "1px solid rgba(168,85,247,0.18)",
            borderRadius: "1.25rem",
            padding: "1rem",
            textAlign: "center",
          }}
        >
          <div aria-hidden="true" style={{ fontSize: "1.5rem", marginBottom: 4 }}>
            🎭
          </div>
          <h2
            style={{
              fontFamily: "Poppins,sans-serif",
              fontWeight: 800,
              color: "white",
              margin: "0 0 3px",
              fontSize: "0.95rem",
            }}
          >
            Emotes &amp; App Skins Coming Soon
          </h2>
          <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "11px", margin: 0 }}>
            Air guitar, headbang, mic drop — and full UI themes
          </p>
        </div>
      </div>
    </div>
  );
}

function Balance({
  icon,
  label,
  value,
  color,
  tint,
}: {
  icon: string;
  label: string;
  value: number;
  color: string;
  /** The tile's colour as "r,g,b". */
  tint: string;
}) {
  return (
    <div
      style={{
        flex: 1,
        background: `rgba(${tint},0.1)`,
        border: `1px solid rgba(${tint},0.25)`,
        borderRadius: "1rem",
        padding: "10px 14px",
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}
    >
      <span aria-hidden="true" style={{ fontSize: "1.1rem" }}>
        {icon}
      </span>
      <div>
        <p
          style={{
            color: "rgba(255,255,255,0.4)",
            fontSize: "9px",
            fontWeight: 700,
            letterSpacing: "0.1em",
            margin: 0,
          }}
        >
          {label}
        </p>
        <p
          style={{
            color,
            fontWeight: 900,
            fontSize: "1.1rem",
            margin: 0,
            fontFamily: "Poppins,sans-serif",
          }}
        >
          {value.toLocaleString()}
        </p>
      </div>
    </div>
  );
}

const badge = (background: string, color: string, fontWeight: number): CSSProperties => ({
  position: "absolute",
  top: 5,
  right: 5,
  background,
  borderRadius: 999,
  padding: "1px 5px",
  fontSize: "8px",
  fontWeight,
  color,
  lineHeight: 1.4,
});
