import { itemIconSvg } from "@/lib/item-icons";

/** A store item's icon. The markup comes from the fixed icon table, never from user input. */
export function ItemIcon({ id, color, size = 40 }: { id: string; color: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      style={{ display: "block" }}
      dangerouslySetInnerHTML={{ __html: itemIconSvg(id, color) }}
    />
  );
}
