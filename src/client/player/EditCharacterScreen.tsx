"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { StoreLink } from "@/client/components/StoreLink";
import { ArrowLeft, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { errorMessage } from "@/client/apollo/errors";
import { gearFor } from "@/client/avatar/draw";
import { ItemIcon } from "@/client/avatar/ItemIcon";
import { WalkingAvatar } from "@/client/avatar/WalkingAvatar";
import { useToast } from "@/client/components/Toast";
import { EQUIP_ITEM, ME_QUERY, UNEQUIP_ITEM, UPDATE_CHARACTER } from "@/client/operations";
import { soundEquip } from "@/client/sounds";
import type { MeQuery } from "@/gql/graphql";
import { STORE_ITEMS, type Slot, type StoreItem } from "@/lib/store-catalog";
import { CustomiseLook, draftFrom, draftToCharacter } from "./CustomiseLook";

// The Bag: the character on a stage, the five equipment slots under it, and tabs for changing the
// look (saved with Save) or the clothes (each change saved straight away). It lives in My Bard's
// Bag tab (`embedded`); /edit-character sends people there.

export const SLOT_INFO: { key: Slot; label: string; icon: string }[] = [
  { key: "hat", label: "HEAD", icon: "🎩" },
  { key: "shirt", label: "TOP", icon: "👕" },
  { key: "pants", label: "BOTTOM", icon: "👖" },
  { key: "shoes", label: "FEET", icon: "👟" },
  { key: "accessory", label: "ACCESSORY", icon: "🎸" },
];

const slotEnum = (slot: Slot) =>
  slot.toUpperCase() as "HAT" | "SHIRT" | "PANTS" | "SHOES" | "ACCESSORY";

type Profile = NonNullable<NonNullable<MeQuery["me"]>["profile"]>;

export function EditCharacterScreen({ embedded = false }: { embedded?: boolean } = {}) {
  const { data } = useQuery(ME_QUERY);
  const me = data?.me;
  if (!me?.profile)
    return embedded ? null : <div style={{ minHeight: "100vh", background: "#fbf4e3" }} />;
  return <EditCharacter profile={me.profile} owned={me.ownedItemIds} embedded={embedded} />;
}

function EditCharacter({
  profile,
  owned,
  embedded,
}: {
  profile: Profile;
  owned: string[];
  embedded: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => draftFrom(profile.character));
  const [tab, setTab] = useState<"look" | "clothes">("clothes");
  const [storage, setStorage] = useState<Slot>("hat");
  const [picked, setPicked] = useState<string | null>(null);
  const { show, toast } = useToast(2000);
  const [updateCharacter, { loading: saving }] = useMutation(UPDATE_CHARACTER);
  const [equipItem] = useMutation(EQUIP_ITEM);
  const [unequipItem] = useMutation(UNEQUIP_ITEM);

  const gear = gearFor(profile.equipped);
  const canSave = true;

  const back = () => router.push("/profile");

  const save = async () => {
    if (!canSave) return;
    try {
      await updateCharacter({ variables: { character: draftToCharacter(draft) } });
      if (embedded) show("✓ Look saved");
      else router.push("/profile");
    } catch (err) {
      show(errorMessage(err), "red");
    }
  };

  const equip = async (item: StoreItem) => {
    try {
      await equipItem({ variables: { itemId: item.id } });
      soundEquip();
      show(`✓ ${item.name} equipped!`);
    } catch (err) {
      show(errorMessage(err), "red");
    }
  };

  const unequip = async (slot: Slot) => {
    try {
      await unequipItem({ variables: { slot: slotEnum(slot) } });
      show("Item removed");
    } catch (err) {
      show(errorMessage(err), "red");
    }
  };

  const owns = (i: StoreItem) => owned.includes(i.id);
  const slotItems = STORE_ITEMS.filter((i) => i.slot === storage);
  const pieces = STORE_ITEMS.filter(owns).length;
  const focus =
    STORE_ITEMS.find((i) => i.id === picked) ??
    STORE_ITEMS.find((i) => i.id === gear[storage]?.id) ??
    slotItems.find(owns) ??
    slotItems[0];
  const focusOn = focus ? gear[focus.slot]?.id === focus.id : false;
  const focusRarity = focus ? rarityOf(focus) : RARITY[0];

  return (
    <div
      style={
        embedded ? undefined : { minHeight: "100vh", background: "#f2e8d3", paddingBottom: "7rem" }
      }
    >
      {toast}

      {/* HBag header: lilac band, title, counts, points */}
      {!embedded && (
        <header
          style={{
            position: "relative",
            height: 96,
            background: "#b9a6e3",
            borderBottom: "2.5px solid #241c2b",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <button
            type="button"
            onClick={back}
            aria-label="Back"
            className="h-stk"
            style={{ ...STICKER, left: 14, width: 52 }}
          >
            <ArrowLeft size={24} strokeWidth={2.4} aria-hidden />
          </button>
          <h1 className="h-disp" style={{ margin: 0, fontSize: 28, lineHeight: 1 }}>
            The Bag
          </h1>
          <span style={{ marginTop: 6, fontSize: 12, fontWeight: 700, letterSpacing: "0.12em" }}>
            {pieces} PIECE{pieces === 1 ? "" : "S"} · LV {profile.level}
          </span>
          <StoreLink points={profile.points} style={{ position: "absolute", right: 14, top: 20 }} />
        </header>
      )}

      <div
        style={embedded ? undefined : { maxWidth: 480, margin: "0 auto", padding: "16px 16px 0" }}
      >
        {/* Preview: the bard on a little stage, and the piece you're looking at */}
        <section
          className="h-stk"
          style={{ display: "flex", minHeight: 180, overflow: "hidden", padding: 0 }}
        >
          <div
            style={{
              width: 132,
              flex: "none",
              position: "relative",
              background: "#a9c8e2",
              borderRight: "2.5px solid #241c2b",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
            }}
          >
            <div
              aria-hidden
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                height: 40,
                background: "#a6d9b9",
                borderTop: "2.5px solid #241c2b",
              }}
            />
            <div className="bard-stage" style={{ position: "relative", marginBottom: 14 }}>
              <div className="bard-fallback">
                <WalkingAvatar look={draftToCharacter(draft)} gear={gear} size={104} fps={8} />
              </div>
              <div className="bard-art" aria-hidden />
            </div>
          </div>
          <div
            style={{
              flex: 1,
              minWidth: 0,
              padding: 12,
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            {focus ? (
              <>
                <span
                  style={{
                    alignSelf: "flex-start",
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "2px 6px",
                    background: focusRarity.bg,
                    border: "2px solid #241c2b",
                    borderRadius: 3,
                  }}
                >
                  {focusRarity.name} · {SLOT_INFO.find((x) => x.key === focus.slot)!.label}
                </span>
                <h2 className="h-disp" style={{ margin: 0, fontSize: 17, lineHeight: 1.15 }}>
                  {focus.name}
                </h2>
                <p style={{ margin: 0, fontSize: 13, color: "#5d5163", lineHeight: 1.35 }}>
                  {focus.desc}
                </p>
                <div style={{ marginTop: "auto", display: "flex", gap: 8 }}>
                  {owns(focus) ? (
                    <button
                      type="button"
                      className={focusOn ? "h-btn h-btn--cream" : "h-btn"}
                      style={{ flex: 1, minHeight: 44, fontSize: 14 }}
                      onClick={() => (focusOn ? unequip(focus.slot) : equip(focus))}
                    >
                      {focusOn ? "Take off" : "Equip"}
                    </button>
                  ) : (
                    <Link
                      href="/store"
                      className="h-btn"
                      style={{ flex: 1, minHeight: 44, fontSize: 14 }}
                    >
                      Get in Store
                    </Link>
                  )}
                </div>
              </>
            ) : (
              <p style={{ margin: "auto 0", fontSize: 14 }}>Pick a piece below.</p>
            )}
          </div>
        </section>

        {/* What's worn in each slot; tap one to see that slot */}
        <div style={{ display: "flex", gap: 8, margin: "14px 0" }}>
          {SLOT_INFO.map((slot) => {
            const item = gear[slot.key];
            const name = item ? STORE_ITEMS.find((i) => i.id === item.id)?.name : null;
            const on = storage === slot.key && tab === "clothes";
            return (
              <button
                key={slot.key}
                type="button"
                aria-label={`${slot.label[0]}${slot.label.slice(1).toLowerCase()}: ${name ?? "empty"}`}
                onClick={() => {
                  setTab("clothes");
                  setStorage(slot.key);
                  setPicked(null);
                }}
                className="h-stk"
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: "6px 2px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 2,
                  background: on ? "#eea6bd" : "#fbf4e3",
                  cursor: "pointer",
                  fontFamily: "inherit",
                  color: "#241c2b",
                }}
              >
                <span style={{ height: 30, display: "flex", alignItems: "center" }}>
                  {item ? (
                    <ItemIcon id={item.id} color={item.color} size={28} />
                  ) : (
                    <span aria-hidden style={{ fontSize: 18, opacity: 0.35 }}>
                      —
                    </span>
                  )}
                </span>
                <span style={{ fontSize: 10, fontWeight: 700 }}>{slot.label}</span>
              </button>
            );
          })}
        </div>

        {/* Outfits / Change Look (/ Trophies on its own page) */}
        <div
          role="group"
          aria-label="Bag sections"
          className="h-stk"
          style={{ display: "flex", overflow: "hidden", padding: 0, marginBottom: 14 }}
        >
          {(
            [
              ["clothes", "Outfits"],
              ["look", "Change Look"],
            ] as const
          ).map(([t, label], i) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              style={{
                ...SECTION_TAB,
                borderLeft: i ? "2.5px solid #241c2b" : 0,
                background: tab === t ? "#eea6bd" : "transparent",
              }}
            >
              {label}
            </button>
          ))}
          {/* In My Bard, trophies are the next tab over. */}
          {!embedded && (
            <Link
              href="/achievements"
              style={{ ...SECTION_TAB, borderLeft: "2.5px solid #241c2b", textDecoration: "none" }}
            >
              Trophies
            </Link>
          )}
        </div>

        {tab === "look" && (
          <div className="h-stk" style={{ padding: "1.25rem" }}>
            <CustomiseLook
              draft={draft}
              onChange={setDraft}
              coveredBy={(["shirt", "pants"] as const)
                .map((slot) => gear[slot] && STORE_ITEMS.find((i) => i.id === gear[slot]!.id)?.name)
                .filter((name): name is string => !!name)}
            />
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
              <button
                type="button"
                className="h-btn h-btn--cream"
                style={{ flex: 1 }}
                onClick={() => setDraft(draftFrom(profile.character))}
              >
                Revert Look
              </button>
              <button
                type="button"
                className="h-btn"
                style={{ flex: 1 }}
                onClick={save}
                disabled={saving || !canSave}
              >
                {saving ? "Saving" : "Save"}
              </button>
            </div>
          </div>
        )}

        {tab === "clothes" && (
          <>
            <div
              style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}
            >
              {slotItems.map((item) => {
                const has = owns(item);
                const on = gear[item.slot]?.id === item.id;
                const r = rarityOf(item);
                const looking = focus?.id === item.id;
                const art = (
                  <>
                    <span className="item-fallback">
                      <ItemIcon id={item.id} color={item.color} size={40} />
                    </span>
                    <span
                      className="item-art"
                      style={{ backgroundImage: `var(--item-${item.id})` }}
                    />
                    {on && <span style={ON_TAG}>ON</span>}
                    {!has && (
                      <Lock
                        size={14}
                        strokeWidth={2.6}
                        aria-hidden
                        style={{ position: "absolute", right: 4, bottom: 4 }}
                      />
                    )}
                  </>
                );
                const look: CSSProperties = {
                  position: "relative",
                  aspectRatio: "1",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: r.bg,
                  border: "2.5px solid #241c2b",
                  borderRadius: 8,
                  boxShadow: looking ? "0 0 0 3px #c8714f, 3px 4px 0 #241c2b" : "3px 4px 0 #241c2b",
                  opacity: has ? 1 : 0.55,
                  cursor: "pointer",
                  padding: 0,
                };
                return has ? (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={on}
                    aria-label={item.name}
                    title={item.name}
                    onClick={() => {
                      setPicked(item.id);
                      void (on ? unequip(item.slot) : equip(item));
                    }}
                    style={look}
                  >
                    {art}
                  </button>
                ) : (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`${item.name} (locked, in the Store)`}
                    title={item.name}
                    onClick={() => setPicked(item.id)}
                    style={look}
                  >
                    {art}
                  </button>
                );
              })}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
              {RARITY.map((r) => (
                <span
                  key={r.name}
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "2px 6px",
                    border: "2px solid #241c2b",
                    background: r.bg,
                  }}
                >
                  {r.name}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const STICKER: CSSProperties = {
  position: "absolute",
  top: 20,
  height: 52,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textDecoration: "none",
  color: "#241c2b",
  cursor: "pointer",
  fontFamily: "inherit",
};

const SECTION_TAB: CSSProperties = {
  flex: 1,
  padding: "12px 0",
  textAlign: "center",
  fontSize: 13,
  fontWeight: 700,
  textTransform: "uppercase",
  color: "#241c2b",
  background: "transparent",
  border: 0,
  cursor: "pointer",
  fontFamily: "inherit",
};

const ON_TAG: CSSProperties = {
  position: "absolute",
  left: -4,
  top: -7,
  fontSize: 10,
  fontWeight: 700,
  padding: "1px 4px",
  background: "#241c2b",
  color: "#f2d184",
  borderRadius: 3,
};

/** Rarity, from what a piece costs: the H colour key. */
const RARITY = [
  { name: "COMMON", bg: "#fbf4e3" },
  { name: "UNCOMMON", bg: "#a6d9b9" },
  { name: "RARE", bg: "#9cc6e6" },
  { name: "EPIC", bg: "#b9a6e3" },
  { name: "LEGEND", bg: "#f2d184" },
];

function rarityOf(item: StoreItem) {
  if (item.currency === "coins" || item.price >= 400) return RARITY[4];
  if (item.price >= 200) return RARITY[3];
  if (item.price >= 120) return RARITY[2];
  if (item.price > 0) return RARITY[1];
  return RARITY[0];
}
