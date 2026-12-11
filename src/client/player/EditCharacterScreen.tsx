"use client";

import { useMutation, useQuery } from "@apollo/client/react";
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

// Edit Character, carried over from the old app: the character on a stage, the five equipment
// slots under it, and tabs for changing the look (saved with Save) or the clothes (each change
// saved straight away, as before).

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

export function EditCharacterScreen() {
  const { data } = useQuery(ME_QUERY);
  const me = data?.me;
  if (!me?.profile) return <div style={{ minHeight: "100vh", background: "#0a0a1e" }} />;
  return <EditCharacter profile={me.profile} owned={me.ownedItemIds} />;
}

const headerButton: CSSProperties = {
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 999,
  padding: "6px 14px",
  color: "rgba(255,255,255,0.6)",
  fontWeight: 700,
  fontSize: "13px",
  cursor: "pointer",
};

function EditCharacter({ profile, owned }: { profile: Profile; owned: string[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => draftFrom(profile.character));
  const [tab, setTab] = useState<"look" | "clothes">("look");
  const [storage, setStorage] = useState<Slot>("hat");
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
      router.push("/profile");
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

  const slotItems = STORE_ITEMS.filter((i) => i.slot === storage);
  const ownedItems = slotItems.filter((i) => owned.includes(i.id));
  const locked = slotItems.filter((i) => !owned.includes(i.id));
  const storageInfo = SLOT_INFO.find((s) => s.key === storage)!;

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a1e", paddingBottom: "2rem" }}>
      {toast}

      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 1rem",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          background: "rgba(10,10,30,0.95)",
          position: "sticky",
          top: 0,
          zIndex: 50,
        }}
      >
        <button type="button" onClick={back} style={headerButton}>
          ← Back
        </button>
        <h1
          style={{
            fontFamily: "Poppins,sans-serif",
            fontWeight: 900,
            color: "white",
            fontSize: "1.1rem",
            margin: 0,
          }}
        >
          Edit Character
        </h1>
        <button
          type="button"
          onClick={save}
          disabled={saving || !canSave}
          style={{
            background: "linear-gradient(135deg,#22d3ee,#3b82f6)",
            border: "none",
            borderRadius: 999,
            padding: "6px 16px",
            color: "white",
            fontWeight: 800,
            fontSize: "13px",
            cursor: "pointer",
            opacity: saving || !canSave ? 0.6 : 1,
          }}
        >
          {saving ? "Saving..." : "Save ✓"}
        </button>
      </div>

      <div style={{ maxWidth: 480, margin: "0 auto", padding: "0 1rem" }}>
        {/* The character on stage */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "20px 0 8px",
            position: "relative",
          }}
        >
          <div
            style={{
              position: "relative",
              background:
                "radial-gradient(ellipse at 50% 70%, rgba(34,211,238,0.08) 0%, rgba(10,10,30,0) 70%)",
              width: "100%",
              display: "flex",
              justifyContent: "center",
              paddingBottom: 8,
            }}
          >
            <WalkingAvatar look={draftToCharacter(draft)} gear={gear} size={120} fps={8} />
            <div
              style={{
                position: "absolute",
                bottom: 0,
                width: 80,
                height: 10,
                borderRadius: "50%",
                background: "rgba(0,0,0,0.4)",
                filter: "blur(6px)",
              }}
            />
          </div>
          <button
            type="button"
            onClick={() => setDraft(draftFrom(profile.character))}
            style={{
              marginTop: 6,
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 999,
              padding: "4px 14px",
              color: "rgba(255,255,255,0.4)",
              fontWeight: 700,
              fontSize: "11px",
              cursor: "pointer",
            }}
          >
            ↩ Revert Look
          </button>
        </div>

        {/* Equipment slots */}
        <div
          style={{
            background: "rgba(8,8,24,0.9)",
            border: "1px solid rgba(34,211,238,0.15)",
            borderRadius: "1.25rem",
            padding: "12px 14px",
            marginBottom: 12,
          }}
        >
          <p
            style={{
              color: "rgba(255,255,255,0.3)",
              fontSize: "9px",
              fontWeight: 700,
              letterSpacing: "0.15em",
              margin: "0 0 10px",
              textAlign: "center",
            }}
          >
            EQUIPPED — TAP SLOT TO CHANGE
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
            {SLOT_INFO.map((s) => {
              const item = gear[s.key];
              const name = item ? STORE_ITEMS.find((i) => i.id === item.id)?.name : null;
              const active = storage === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  aria-label={`${s.label[0]}${s.label.slice(1).toLowerCase()}: ${name ?? "empty"}`}
                  onClick={() => {
                    setTab("clothes");
                    setStorage(s.key);
                  }}
                  style={{
                    width: 52,
                    height: 52,
                    background: item
                      ? `${item.color}22`
                      : active
                        ? "rgba(34,211,238,0.1)"
                        : "rgba(255,255,255,0.03)",
                    border: `2px solid ${item ? `${item.color}80` : active ? "rgba(34,211,238,0.5)" : "rgba(255,255,255,0.1)"}`,
                    borderRadius: "0.75rem",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    gap: 2,
                    transition: "all 0.15s",
                    boxShadow: item ? `0 0 14px ${item.color}30` : "none",
                    position: "relative",
                  }}
                >
                  {item ? (
                    <>
                      <ItemIcon id={item.id} color={item.color} size={34} />
                      <div style={dotStyle(6)} />
                    </>
                  ) : (
                    <>
                      <span aria-hidden="true" style={{ fontSize: "1.1rem", opacity: 0.2 }}>
                        {s.icon}
                      </span>
                      <span
                        style={{ fontSize: "7px", color: "rgba(255,255,255,0.2)", fontWeight: 700 }}
                      >
                        {s.label}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
          <div
            style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 5 }}
            aria-hidden="true"
          >
            {SLOT_INFO.map((s) => (
              <div key={s.key} style={{ width: 52, textAlign: "center" }}>
                <span
                  style={{
                    fontSize: "7px",
                    color:
                      storage === s.key && tab === "clothes" ? "#22d3ee" : "rgba(255,255,255,0.2)",
                    fontWeight: 700,
                    letterSpacing: "0.05em",
                  }}
                >
                  {s.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Look or clothes */}
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          {(
            [
              ["look", "🎨 Change Look"],
              ["clothes", "👕 Change Clothes"],
            ] as const
          ).map(([t, label]) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              style={{
                flex: 1,
                padding: "10px",
                borderRadius: "1rem",
                fontWeight: 700,
                fontSize: "13px",
                border: "1px solid",
                cursor: "pointer",
                background:
                  tab === t ? "linear-gradient(135deg,#22d3ee,#3b82f6)" : "rgba(10,10,30,0.7)",
                color: tab === t ? "white" : "rgba(255,255,255,0.5)",
                borderColor: tab === t ? "#22d3ee" : "rgba(255,255,255,0.1)",
                fontFamily: "Poppins,sans-serif",
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "look" && (
          <div className="glow-card" style={{ padding: "1.25rem" }}>
            <CustomiseLook
              draft={draft}
              onChange={setDraft}
              coveredBy={(["shirt", "pants"] as const)
                .map((slot) => gear[slot] && STORE_ITEMS.find((i) => i.id === gear[slot]!.id)?.name)
                .filter((name): name is string => !!name)}
            />
          </div>
        )}

        {tab === "clothes" && (
          <div
            style={{
              background: "rgba(8,8,24,0.95)",
              border: "1px solid rgba(34,211,238,0.2)",
              borderRadius: "1.25rem",
              overflow: "hidden",
            }}
          >
            {/* Storage tabs */}
            <div
              style={{
                display: "flex",
                borderBottom: "1px solid rgba(255,255,255,0.06)",
                background: "rgba(0,0,0,0.3)",
              }}
            >
              {SLOT_INFO.map((s) => {
                const count = STORE_ITEMS.filter(
                  (i) => i.slot === s.key && owned.includes(i.id),
                ).length;
                const on = storage === s.key;
                return (
                  <button
                    key={s.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setStorage(s.key)}
                    style={{
                      flex: 1,
                      padding: "10px 4px",
                      background: on ? "rgba(34,211,238,0.12)" : "transparent",
                      border: "none",
                      borderBottom: on ? "2px solid #22d3ee" : "2px solid transparent",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 2,
                      transition: "all 0.15s",
                    }}
                  >
                    <span aria-hidden="true" style={{ fontSize: "1rem" }}>
                      {s.icon}
                    </span>
                    <span
                      style={{
                        fontSize: "8px",
                        fontWeight: 700,
                        color: on ? "#22d3ee" : "rgba(255,255,255,0.3)",
                        letterSpacing: "0.05em",
                      }}
                    >
                      {s.label}
                    </span>
                    {count > 0 && (
                      <div
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: "50%",
                          background: "rgba(34,211,238,0.2)",
                          fontSize: "8px",
                          fontWeight: 800,
                          color: "#22d3ee",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {count}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Items */}
            <div
              style={{ padding: "12px", maxHeight: 320, overflowY: "auto" }}
              className="no-scrollbar"
            >
              {ownedItems.length === 0 && (
                <div
                  style={{
                    textAlign: "center",
                    padding: "1.5rem",
                    color: "rgba(255,255,255,0.25)",
                    fontSize: "12px",
                  }}
                >
                  <div
                    aria-hidden="true"
                    style={{ fontSize: "2rem", marginBottom: 6, opacity: 0.3 }}
                  >
                    {storageInfo.icon}
                  </div>
                  Nothing in this storage yet
                </div>
              )}
              {ownedItems.length > 0 && (
                <>
                  <p style={gridHeading(0.3)}>OWNED</p>
                  <div style={{ ...gridStyle, marginBottom: 12 }}>
                    {ownedItems.map((item) => {
                      const on = gear[item.slot]?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={on}
                          title={item.name}
                          onClick={() => (on ? unequip(item.slot) : equip(item))}
                          style={{
                            height: 72,
                            background: on
                              ? `linear-gradient(135deg,${item.color}30,${item.color}10)`
                              : "rgba(255,255,255,0.03)",
                            border: `2px solid ${on ? item.color : "rgba(255,255,255,0.08)"}`,
                            borderRadius: "0.875rem",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            gap: 4,
                            boxShadow: on ? `0 0 16px ${item.color}40` : "none",
                            transition: "all 0.15s",
                            position: "relative",
                          }}
                        >
                          {on && <div style={dotStyle(7)} />}
                          <ItemIcon id={item.id} color={item.color} size={38} />
                          <span style={itemName(on ? item.color : "rgba(255,255,255,0.4)")}>
                            {item.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
              {locked.length > 0 && (
                <>
                  <p style={gridHeading(0.15)}>LOCKED — BUY IN STORE</p>
                  <div style={gridStyle}>
                    {locked.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          height: 72,
                          background: "rgba(255,255,255,0.02)",
                          border: "1px dashed rgba(255,255,255,0.06)",
                          borderRadius: "0.875rem",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 4,
                          opacity: 0.3,
                        }}
                      >
                        <div style={{ filter: "grayscale(1)" }}>
                          <ItemIcon id={item.id} color={item.color} size={34} />
                        </div>
                        <span style={itemName("rgba(255,255,255,0.3)")}>{item.name}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const gridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill,minmax(68px,1fr))",
  gap: 8,
};

const gridHeading = (alpha: number): CSSProperties => ({
  color: `rgba(255,255,255,${alpha})`,
  fontSize: "9px",
  fontWeight: 700,
  letterSpacing: "0.1em",
  marginBottom: 8,
});

const itemName = (color: string): CSSProperties => ({
  fontSize: "7px",
  color,
  fontWeight: 700,
  textAlign: "center",
  maxWidth: 64,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  lineHeight: 1,
});

/** The little cyan "equipped" light in a corner. */
const dotStyle = (size: number): CSSProperties => ({
  position: "absolute",
  top: size === 6 ? 3 : 4,
  right: size === 6 ? 3 : 4,
  width: size,
  height: size,
  borderRadius: "50%",
  background: "#22d3ee",
  boxShadow: `0 0 ${size - 2}px #22d3ee`,
});
