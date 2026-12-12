import { Store } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";

/** The Store button in the top bars: the word "Store" with a shop icon, and your points under it. */
export function StoreLink({ points, style }: { points: number; style?: CSSProperties }) {
  return (
    <Link
      href="/store"
      aria-label={`Store, ${points} points`}
      className="h-stk"
      style={{
        height: 52,
        minWidth: 64,
        padding: "0 10px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 1,
        textDecoration: "none",
        color: "#241c2b",
        lineHeight: 1.1,
        ...style,
      }}
    >
      <span
        style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 14, fontWeight: 700 }}
      >
        <Store size={16} strokeWidth={2.6} aria-hidden />
        Store
      </span>
      <span style={{ fontSize: 11, fontWeight: 700, color: "#5d5163" }}>
        {points.toLocaleString()} pts
      </span>
    </Link>
  );
}
