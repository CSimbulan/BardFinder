"use client";

import type { CSSProperties } from "react";
import { genreLabel } from "@/lib/character";
import { EVENT_GENRES } from "@/lib/events";
import {
  ACCESS_ANSWERS,
  ACCESS_ITEMS,
  AGE_LIMITS,
  dayLabel,
  MAX_SHOW_DAYS,
  ONE_OFF_ADMISSIONS,
  RAIN_PLANS,
  seriesLabel,
  showDays,
} from "@/lib/one-offs";
import { addDays } from "@/lib/toronto-time";
import { Field, inputStyle, labelStyle } from "./form-ui";

// The show part of Add Venue for pop-ups and house shows: the days and times, who's playing each
// day, price, age, the rain plan (pop-ups) and what getting in is like. Approved, each day becomes
// a show on the map.

/** The show fields as the form keeps them (strings, as typed). */
export type ShowForm = {
  eventDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  genre: string;
  admission: string;
  cover: string;
  ageLimit: string;
  capacity: string;
  /** Who's playing, by day ("YYYY-MM-DD"). */
  lineup: Record<string, string>;
  rainPlan: string;
  rainNote: string;
  access: Record<string, string>;
  directions: string;
};

export const emptyShowForm = (): ShowForm => ({
  eventDate: "",
  endDate: "",
  startTime: "20:00",
  endTime: "23:00",
  genre: "",
  admission: "",
  cover: "",
  ageLimit: "",
  capacity: "",
  lineup: {},
  rainPlan: "",
  rainNote: "",
  access: {},
  directions: "",
});

/** Where each show field is, so a problem can show under it. */
export const SHOW_FIELD_IDS: Record<string, string> = {
  eventDate: "venue-date",
  endDate: "venue-end-date",
  startTime: "venue-start-time",
  endTime: "venue-end-time",
  genre: "venue-genre",
  admission: "venue-admission",
  cover: "venue-cover",
  ageLimit: "venue-age",
  capacity: "venue-capacity",
  rainPlan: "venue-rain",
  rainNote: "venue-rain-note",
  directions: "venue-directions",
};

const chip = (on: boolean): CSSProperties => ({
  padding: "8px 12px",
  borderRadius: 999,
  border: "2px solid #241c2b",
  background: on ? "#9cc6e6" : "#fbf4e3",
  color: "#241c2b",
  fontWeight: 700,
  fontSize: "13px",
  cursor: "pointer",
});

function Chips({
  id,
  options,
  value,
  onChange,
  label,
  small = false,
}: {
  small?: boolean;
  id: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <div
      id={id}
      role="radiogroup"
      aria-label={label}
      tabIndex={-1}
      style={{
        display: "flex",
        flexWrap: small ? "nowrap" : "wrap",
        gap: small ? 4 : 8,
        flexShrink: 0,
      }}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(value === o.value ? "" : o.value)}
          style={
            small
              ? { ...chip(value === o.value), padding: "5px 8px", fontSize: "12px" }
              : chip(value === o.value)
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function OneOffShowFields({
  type,
  show,
  onChange,
  problemAt,
}: {
  type: string;
  show: ShowForm;
  onChange: (patch: Partial<ShowForm>) => void;
  problemAt: (...fields: string[]) => string | null;
}) {
  const days = show.eventDate ? showDays(show.eventDate, show.endDate || null) : [];
  const several = days.length > 1;
  const outdoor = type === "popup";

  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Field
          id="venue-date"
          label={several ? "FIRST DAY *" : "DATE *"}
          error={problemAt("eventDate")}
        >
          <input
            id="venue-date"
            type="date"
            aria-invalid={!!problemAt("eventDate") || undefined}
            style={inputStyle}
            value={show.eventDate}
            onChange={(e) => onChange({ eventDate: e.target.value })}
          />
        </Field>
        <Field
          id="venue-end-date"
          label="LAST DAY (optional)"
          error={problemAt("endDate")}
          hint={`For shows over a few days, up to ${MAX_SHOW_DAYS}.`}
        >
          <input
            id="venue-end-date"
            type="date"
            aria-invalid={!!problemAt("endDate") || undefined}
            style={inputStyle}
            min={show.eventDate || undefined}
            max={show.eventDate ? addDays(show.eventDate, MAX_SHOW_DAYS - 1) : undefined}
            value={show.endDate}
            onChange={(e) => onChange({ endDate: e.target.value })}
          />
        </Field>
      </div>
      {several && (
        <p style={{ color: "#5d5163", fontSize: "12px", margin: "-6px 0 12px" }}>
          📅 {seriesLabel(days)}: each day is its own show, same times.
        </p>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Field id="venue-start-time" label="STARTS *" error={problemAt("startTime")}>
          <input
            id="venue-start-time"
            type="time"
            style={inputStyle}
            value={show.startTime}
            onChange={(e) => onChange({ startTime: e.target.value })}
          />
        </Field>
        <Field
          id="venue-end-time"
          label="ENDS *"
          error={problemAt("endTime")}
          hint="Before the start means after midnight."
        >
          <input
            id="venue-end-time"
            type="time"
            style={inputStyle}
            value={show.endTime}
            onChange={(e) => onChange({ endTime: e.target.value })}
          />
        </Field>
      </div>

      {days.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <span style={labelStyle}>WHO&apos;S PLAYING (optional)</span>
          {days.map((day, i) => (
            <label key={day} style={{ display: "block", marginTop: 8 }}>
              {several && (
                <span style={{ fontSize: "12px", fontWeight: 700, color: "#241c2b" }}>
                  {dayLabel(day)}
                </span>
              )}
              {several && i > 0 && !show.lineup[day] && show.lineup[days[i - 1]!] && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({ lineup: { ...show.lineup, [day]: show.lineup[days[i - 1]!]! } })
                  }
                  style={{ ...chip(false), padding: "2px 8px", fontSize: "11px", marginLeft: 8 }}
                >
                  Same as {dayLabel(days[i - 1]!).split(" ")[0]}
                </button>
              )}
              <textarea
                aria-label={several ? `Bands playing ${dayLabel(day)}` : "Bands playing"}
                rows={2}
                maxLength={300}
                style={{ ...inputStyle, resize: "vertical" }}
                value={show.lineup[day] ?? ""}
                placeholder="One band per line"
                onChange={(e) => onChange({ lineup: { ...show.lineup, [day]: e.target.value } })}
              />
            </label>
          ))}
        </div>
      )}

      <Field id="venue-genre" label="MAIN GENRE *" error={problemAt("genre")}>
        <select
          id="venue-genre"
          style={inputStyle}
          value={show.genre}
          onChange={(e) => onChange({ genre: e.target.value })}
        >
          <option value="">Pick one</option>
          {EVENT_GENRES.map((g) => (
            <option key={g} value={g}>
              {genreLabel(g)}
            </option>
          ))}
        </select>
      </Field>

      <Field id="venue-admission" label="PRICE *" error={problemAt("admission")}>
        <Chips
          id="venue-admission"
          label="Price"
          options={ONE_OFF_ADMISSIONS}
          value={show.admission}
          onChange={(admission) => onChange({ admission })}
        />
      </Field>
      {show.admission === "COVER" && (
        <Field id="venue-cover" label="COVER ($) *" error={problemAt("cover")}>
          <input
            id="venue-cover"
            type="number"
            min={1}
            step="any"
            inputMode="decimal"
            style={inputStyle}
            value={show.cover}
            onChange={(e) => onChange({ cover: e.target.value })}
            placeholder="e.g. 10"
          />
        </Field>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Field id="venue-age" label="AGES *" error={problemAt("ageLimit")}>
          <Chips
            id="venue-age"
            label="Ages"
            options={AGE_LIMITS}
            value={show.ageLimit}
            onChange={(ageLimit) => onChange({ ageLimit })}
          />
        </Field>
        <Field id="venue-capacity" label="HOW MANY FIT" error={problemAt("capacity")}>
          <input
            id="venue-capacity"
            type="number"
            min={1}
            inputMode="numeric"
            style={inputStyle}
            value={show.capacity}
            onChange={(e) => onChange({ capacity: e.target.value })}
            placeholder="e.g. 50"
          />
        </Field>
      </div>

      {outdoor && (
        <Field
          id="venue-rain"
          label="IF IT RAINS"
          error={problemAt("rainPlan")}
          hint="On the day, tap “Rain plan on” and everyone going is told."
        >
          <div
            id="venue-rain"
            role="radiogroup"
            aria-label="If it rains"
            tabIndex={-1}
            style={{ display: "grid", gap: 6 }}
          >
            {RAIN_PLANS.map((r) => (
              <button
                key={r.value}
                type="button"
                role="radio"
                aria-checked={show.rainPlan === r.value}
                onClick={() => onChange({ rainPlan: show.rainPlan === r.value ? "" : r.value })}
                style={{
                  ...chip(show.rainPlan === r.value),
                  borderRadius: "0.75rem",
                  textAlign: "left",
                }}
              >
                {r.label}
                <span style={{ display: "block", fontWeight: 400, fontSize: "11px" }}>
                  {r.desc}
                </span>
              </button>
            ))}
          </div>
        </Field>
      )}
      {outdoor && (show.rainPlan === "INDOORS" || show.rainPlan === "RESCHEDULED") && (
        <Field
          id="venue-rain-note"
          label={show.rainPlan === "INDOORS" ? "WHERE IT MOVES *" : "NEW DATE (optional)"}
          error={problemAt("rainNote")}
        >
          <input
            id="venue-rain-note"
            style={inputStyle}
            maxLength={200}
            value={show.rainNote}
            onChange={(e) => onChange({ rainNote: e.target.value })}
            placeholder={
              show.rainPlan === "INDOORS"
                ? "e.g. The Garrison, 1197 Dundas St W"
                : "e.g. Sun Jun 14"
            }
          />
        </Field>
      )}

      <Field
        id="venue-directions"
        label={type === "house_show" ? "EXACT ADDRESS & WAY IN *" : "DIRECTIONS (optional)"}
        error={problemAt("directions")}
        hint={
          type === "house_show"
            ? "Only people going see this. Everyone else sees the neighbourhood."
            : "Helps people find the way in."
        }
      >
        <input
          id="venue-directions"
          style={inputStyle}
          maxLength={200}
          value={show.directions}
          onChange={(e) => onChange({ directions: e.target.value })}
          placeholder={
            type === "house_show"
              ? "e.g. 12 Example Ave, side door, down the stairs"
              : "e.g. Side door, down the stairs"
          }
        />
      </Field>

      <fieldset style={{ border: "none", padding: 0, margin: "0 0 14px" }}>
        <legend style={labelStyle}>GETTING IN (optional)</legend>
        {ACCESS_ITEMS.map((item) => (
          <div
            key={item.key}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginTop: 8,
            }}
          >
            <span style={{ fontSize: "13px", color: "#241c2b" }}>{item.label}</span>
            <Chips
              id={`venue-access-${item.key}`}
              label={item.label}
              options={ACCESS_ANSWERS}
              small
              value={show.access[item.key] ?? ""}
              onChange={(answer) => onChange({ access: { ...show.access, [item.key]: answer } })}
            />
          </div>
        ))}
        <input
          aria-label="Access note"
          style={{ ...inputStyle, marginTop: 10 }}
          maxLength={300}
          value={show.access.note ?? ""}
          onChange={(e) => onChange({ access: { ...show.access, note: e.target.value } })}
          placeholder="e.g. 5 steps down to the basement"
        />
      </fieldset>
    </>
  );
}
