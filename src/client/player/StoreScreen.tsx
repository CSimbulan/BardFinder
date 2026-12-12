"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { ArrowLeft, Gem } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { CityAvatar } from "@/client/avatar/CityAvatar";
import { gearFor } from "@/client/avatar/draw";
import { ItemIcon } from "@/client/avatar/ItemIcon";
import { useToast } from "@/client/components/Toast";
import { BUY_ITEM, ME_QUERY, UNEQUIP_ITEM } from "@/client/operations";
import { soundBuy, soundError } from "@/client/sounds";
import {
  EMOTES,
  SLOTS,
  STORE_ITEMS,
  type Emote,
  type Slot,
  type StoreItem,
} from "@/lib/store-catalog";
import { type BuyChoice, ConfirmBuy } from "./ConfirmBuy";
import { EmoteIcon } from "./Emotes";

// The store ("The Drop"), carried over from the old app. The server checks every price and
// balance; the page only asks. Left out: the dev "Get Rich" button and the paid upgrade cards.

const SLOT_LABELS: Record<Slot, string> = {
  hat: "Hats",
  shirt: "Shirts",
  pants: "Pants",
  shoes: "Shoes",
  accessory: "Accessories",
};

const slotEnum = (slot: Slot) =>
  slot.toUpperCase() as "HAT" | "SHIRT" | "PANTS" | "SHOES" | "ACCESSORY";

type Button = { label: string; bg: string; color: string; border: string };

export function StoreScreen({ startOnEmotes = false }: { startOnEmotes?: boolean } = {}) {
  const router = useRouter();
  const { data } = useQuery(ME_QUERY);
  const me = data?.me;
  const profile = me?.profile;
  const [activeSlot, setActiveSlot] = useState<Slot | "emote">(startOnEmotes ? "emote" : "shirt");
  const [buying, setBuying] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<StoreItem | null>(null);
  // What a tap picked, waiting for Buy: points and gems are never spent on a single tap.
  const [confirming, setConfirming] = useState<
    (BuyChoice & { item?: StoreItem; emote?: Emote }) | null
  >(null);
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

  const buyEmote = async (emote: Emote) => {
    if (!profile || buying) return;
    if (owned.includes(emote.id)) {
      show(`Play ${emote.name} on My Bard`, "blue");
      return;
    }
    if (points < emote.price) {
      soundError();
      show(`Need ${emote.price} pts!`, "red");
      return;
    }
    setConfirming({
      id: emote.id,
      name: emote.name,
      price: emote.price,
      currency: "points",
      emote,
    });
  };

  const buyConfirmedEmote = async (emote: Emote) => {
    setBuying(emote.id);
    try {
      await buyItem({ variables: { itemId: emote.id } });
      soundBuy();
      show(`${emote.name} unlocked! Play it on My Bard`);
    } catch (err) {
      soundError();
      show(errorMessage(err), "red");
    } finally {
      setBuying(null);
      setConfirming(null);
    }
  };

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
      show(`Need ${item.price} gems!`, "red");
      return;
    }

    if (item.currency !== "free") {
      // Paid: try it on and ask first.
      setPreviewItem(item);
      setConfirming({
        id: item.id,
        name: item.name,
        price: item.price,
        currency: item.currency,
        item,
      });
      return;
    }
    await buyConfirmedItem(item);
  };

  const buyConfirmedItem = async (item: StoreItem) => {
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
    setConfirming(null);
  };

  const buttonFor = (item: StoreItem): Button => {
    if (buying === item.id)
      return {
        label: "...",
        bg: "rgba(36,28,43,0.1)",
        color: "#241c2b",
        border: "rgba(36,28,43,0.1)",
      };
    if (isEquipped(item))
      return {
        label: "✓ Equipped",
        bg: "rgba(93,81,99,0.15)",
        color: "#5d5163",
        border: "rgba(36,28,43,0.1)",
      };
    if (owned.includes(item.id))
      return {
        label: "OWNED",
        bg: "rgba(93,81,99,0.12)",
        color: "#5d5163",
        border: "rgba(36,28,43,0.08)",
      };
    if (item.currency === "free")
      return {
        label: "Get Free",
        bg: "rgba(166,217,185,0.15)",
        color: "#2f7048",
        border: "rgba(166,217,185,0.4)",
      };
    if (item.currency === "coins")
      return {
        label: `${item.price} gems`,
        bg: "rgba(185,166,227,0.15)",
        color: "#5a4a94",
        border: "rgba(185,166,227,0.4)",
      };
    return {
      label: `${item.price} pts`,
      bg: "rgba(242,209,132,0.15)",
      color: "#8a6410",
      border: "rgba(242,209,132,0.4)",
    };
  };

  return (
    <div
      className="page-enter"
      style={{ paddingBottom: "7rem", minHeight: "100vh", background: "#f2e8d3" }}
    >
      {toast}
      <ConfirmBuy
        choice={confirming}
        balance={confirming?.currency === "coins" ? coins : points}
        busy={buying !== null}
        icon={
          confirming?.item ? (
            <ItemIcon id={confirming.item.id} color={confirming.item.color} size={64} />
          ) : confirming?.emote ? (
            <EmoteIcon move={confirming.emote.move} size={56} />
          ) : undefined
        }
        onBuy={() => {
          if (confirming?.item) void buyConfirmedItem(confirming.item);
          else if (confirming?.emote) void buyConfirmedEmote(confirming.emote);
        }}
        onCancel={() => {
          setConfirming(null);
          setPreviewItem(null);
        }}
      />

      {/* HStore header: peach band, Back, title, your points and coins */}
      <header
        style={{
          position: "relative",
          height: 96,
          background: "#efb187",
          borderBottom: "2.5px solid #241c2b",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <button
          type="button"
          aria-label="Back"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
          className="h-stk"
          style={{
            position: "absolute",
            left: 76,
            top: 20,
            width: 52,
            height: 52,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: "#241c2b",
          }}
        >
          <ArrowLeft size={24} strokeWidth={2.4} aria-hidden />
        </button>
        <h1 className="h-disp" style={{ margin: 0, fontSize: 28, lineHeight: 1 }}>
          Store
        </h1>
        <span style={{ marginTop: 6, fontSize: 12, fontWeight: 700, letterSpacing: "0.12em" }}>
          {points.toLocaleString()} PTS · {coins.toLocaleString()} GEMS
        </span>
      </header>

      <div style={{ maxWidth: 560, margin: "0 auto", padding: "16px 16px 0" }}>
        {/* Your bard trying things on */}
        <CityAvatar
          look={profile?.character}
          gear={previewGear}
          name={previewItem ? previewItem.name : (profile?.playerName ?? "")}
          size={120}
          fps={0}
        />

        {/* What kind of thing */}
        <div
          role="group"
          aria-label="Store sections"
          className="h-stk"
          style={{ display: "flex", overflow: "hidden", padding: 0, margin: "16px 0 14px" }}
        >
          {[...SLOTS, "emote" as const].map((slot, i) => {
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
                  flex: 1,
                  minWidth: 0,
                  padding: "12px 0",
                  fontSize: 12,
                  fontWeight: 700,
                  fontFamily: "inherit",
                  textTransform: "uppercase",
                  border: 0,
                  borderLeft: i ? "2.5px solid #241c2b" : 0,
                  background: on ? "#f2d184" : "transparent",
                  color: "#241c2b",
                  cursor: "pointer",
                }}
              >
                {slot === "emote" ? "Emotes" : SLOT_LABELS[slot]}
              </button>
            );
          })}
        </div>

        {activeSlot === "emote" && (
          <div
            style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}
          >
            {EMOTES.map((emote) => {
              const has = owned.includes(emote.id);
              return (
                <button
                  key={emote.id}
                  type="button"
                  aria-label={`${emote.name}: ${has ? "OWNED" : `${emote.price} pts`}`}
                  onClick={() => buyEmote(emote)}
                  className="h-stk"
                  style={{
                    minHeight: 150,
                    padding: 0,
                    display: "flex",
                    flexDirection: "column",
                    overflow: "hidden",
                    cursor: "pointer",
                    font: "inherit",
                    color: "#241c2b",
                    textAlign: "left",
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      position: "relative",
                      flex: 1,
                      minHeight: 84,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: has ? "#d2c6ec" : "#eea6bd",
                      borderBottom: "2.5px solid #241c2b",
                    }}
                  >
                    <EmoteIcon move={emote.move} size={40} />
                    {has && <span style={badge("#241c2b", "#f2d184", 700)}>OWNED</span>}
                  </span>
                  <span
                    style={{ padding: "6px 8px", display: "flex", flexDirection: "column", gap: 2 }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{emote.name}</span>
                    <span aria-hidden style={{ fontSize: 12, fontWeight: 700, color: "#5d5163" }}>
                      {buying === emote.id ? "..." : has ? "OWNED" : `${emote.price} pts`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Items: three across, picture on top, name and price under */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
          {(activeSlot === "emote" ? [] : slotItems).map((item) => {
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
                className="h-stk"
                style={{
                  minHeight: 150,
                  padding: 0,
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                  cursor: "pointer",
                  font: "inherit",
                  color: "#241c2b",
                  textAlign: "left",
                  minWidth: 0,
                  outline: previewing ? "3px solid #c8714f" : undefined,
                  outlineOffset: 2,
                }}
              >
                <span
                  style={{
                    position: "relative",
                    flex: 1,
                    minHeight: 84,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: on ? "#a6d9b9" : ownedItem ? "#d2c6ec" : "#a9c8e2",
                    borderBottom: "2.5px solid #241c2b",
                  }}
                >
                  <span className="item-fallback">
                    <ItemIcon id={item.id} color={item.color} size={48} />
                  </span>
                  <span
                    className="item-art"
                    style={{ backgroundImage: `var(--item-${item.id})` }}
                  />
                  {(on || ownedItem) && (
                    <span style={badge("#241c2b", "#f2d184", 700)}>{on ? "ON" : "OWNED"}</span>
                  )}
                </span>
                <span
                  style={{ padding: "6px 8px", display: "flex", flexDirection: "column", gap: 2 }}
                >
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {item.name}
                  </span>
                  <span aria-hidden style={{ fontSize: 12, fontWeight: 700, color: "#5d5163" }}>
                    {btn.label}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <section
          className="h-stk"
          style={{
            marginTop: 20,
            padding: "12px 14px",
            display: "flex",
            alignItems: "center",
            gap: 12,
            background: "#b9a6e3",
          }}
        >
          <Gem size={30} strokeWidth={2.2} aria-hidden style={{ flex: "none" }} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ display: "block", fontSize: 15 }}>Gems</strong>
            <span style={{ fontSize: 13 }}>For the rarest pieces. Bought with real money.</span>
          </span>
          <button
            type="button"
            className="h-btn h-btn--cream"
            style={{ minHeight: 44, fontSize: 13, padding: "0 12px" }}
            onClick={() => show("Buying gems is coming soon", "blue")}
          >
            Get gems
          </button>
        </section>

        <p style={{ margin: "14px 2px 0", fontSize: 13, color: "#5d5163", lineHeight: 1.4 }}>
          Tap a piece to try it on, then Buy to get it. Points come from check-ins and quests.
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
