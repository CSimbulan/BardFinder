"use client";

import { useEffect, useRef, type ReactNode } from "react";

// "Buy Denim Jacket for 120 pts?": a store tap only picks an item, so nobody spends points or
// gems by accident. Buy spends them; Cancel, Escape or tapping outside doesn't.

export type BuyChoice = {
  id: string;
  name: string;
  price: number;
  currency: "points" | "coins";
};

export function ConfirmBuy({
  choice,
  balance,
  busy,
  icon,
  onBuy,
  onCancel,
}: {
  choice: BuyChoice | null;
  /** What they have in the item's currency. */
  balance: number;
  busy: boolean;
  icon?: ReactNode;
  onBuy: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (choice && !dialog.open) dialog.showModal();
    if (!choice && dialog.open) dialog.close();
  }, [choice]);

  const unit = choice?.currency === "coins" ? "gems" : "pts";
  const left = choice ? balance - choice.price : 0;

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-buy-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
      className="bf-sheet"
      onClick={(e) => {
        // A tap on the dimmed backdrop (outside the sheet) cancels.
        const box = e.currentTarget.getBoundingClientRect();
        const outside =
          e.clientY < box.top ||
          e.clientY > box.bottom ||
          e.clientX < box.left ||
          e.clientX > box.right;
        if (outside && !busy) onCancel();
      }}
    >
      {choice && (
        <div style={{ textAlign: "center", color: "#241c2b" }}>
          {icon && <div style={{ display: "flex", justifyContent: "center" }}>{icon}</div>}
          <h2 id="confirm-buy-title" style={{ margin: "8px 0 4px", fontSize: "1.15rem" }}>
            Buy {choice.name}?
          </h2>
          <p style={{ margin: "0 0 4px", fontSize: "1.4rem", fontWeight: 900 }}>
            {choice.price} {unit}
          </p>
          <p style={{ margin: "0 0 16px", fontSize: "12px", color: "#5d5163" }}>
            You have {balance} {unit}. After: {left} {unit}.
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="bf-button"
              disabled={busy}
              onClick={onCancel}
              style={{ flex: 1 }}
            >
              Cancel
            </button>
            <button
              type="button"
              className="bf-button bf-button-primary"
              disabled={busy}
              onClick={onBuy}
              style={{ flex: 1 }}
            >
              {busy ? "Buying…" : `Buy for ${choice.price} ${unit}`}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
