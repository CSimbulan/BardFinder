"use client";

// The Add Venue address box: places are suggested as you type (from OpenStreetMap's place
// search, through our server), and picking one sets the address and moves the pin to it.
import { useLazyQuery } from "@apollo/client/react";
import { useEffect, useId, useRef, useState } from "react";
import { PLACE_SEARCH_QUERY } from "@/client/operations";
import { type Place, PLACE_SEARCH_MIN } from "@/lib/places";
import { inputStyle } from "./form-ui";

const DEBOUNCE_MS = 300;

export function AddressField({
  id,
  value,
  general,
  placeholder,
  invalid,
  onType,
  onPick,
}: {
  id: string;
  value: string;
  /** House shows: suggestions leave the house number out. */
  general: boolean;
  placeholder: string;
  invalid: boolean;
  /** Typed by hand: the address no longer comes from a suggestion or the pin. */
  onType: (text: string) => void;
  onPick: (place: Place) => void;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [typed, setTyped] = useState(false);
  const [search, { data }] = useLazyQuery(PLACE_SEARCH_QUERY);
  const places = typed && value.trim().length >= PLACE_SEARCH_MIN ? (data?.placeSearch ?? []) : [];
  const timer = useRef<number | undefined>(undefined);

  // Search a moment after typing stops, only for text typed here (not text the pin filled in).
  useEffect(() => {
    if (!typed) return;
    const text = value.trim();
    if (text.length < PLACE_SEARCH_MIN) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void search({ variables: { text, general } });
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer.current);
  }, [value, general, typed, search]);

  const pick = (place: Place) => {
    onPick(place);
    setTyped(false);
    setOpen(false);
    setActive(-1);
  };

  const showList = open && places.length > 0;

  return (
    <div style={{ position: "relative" }}>
      <input
        id={id}
        style={inputStyle}
        value={value}
        maxLength={120}
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        placeholder={placeholder}
        onChange={(e) => {
          setTyped(true);
          setOpen(true);
          setActive(-1);
          onType(e.target.value);
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, places.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            pick(places[active]!);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Suggested addresses"
          style={{
            position: "absolute",
            zIndex: 5,
            left: 0,
            right: 0,
            top: "calc(100% + 4px)",
            margin: 0,
            padding: 4,
            listStyle: "none",
            background: "#fbf4e3",
            border: "2px solid #241c2b",
            borderRadius: "0.75rem",
            boxShadow: "0 3px 0 #241c2b",
          }}
        >
          {places.map((place, i) => (
            <li
              key={`${place.label}-${place.latitude}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(place);
              }}
              style={{
                padding: "10px 12px",
                borderRadius: "0.5rem",
                cursor: "pointer",
                fontSize: "14px",
                color: "#241c2b",
                background: i === active ? "rgba(156,198,230,0.45)" : "transparent",
              }}
            >
              📍 {place.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
