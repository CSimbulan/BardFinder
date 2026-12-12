"use client";

import { useMutation } from "@apollo/client/react";
import Link from "next/link";
import { errorMessage } from "@/client/apollo/errors";
import { EVENT_QUERY, SET_RSVP_ALL_DAYS, SWITCH_RAIN_PLAN_ON } from "@/client/operations";
import { ACCESS_ANSWERS, ACCESS_ITEMS, ageText, dayLabel, rainText, weekday } from "@/lib/one-offs";

// What a pop-up or house show says on its page besides the usual: ages, capacity, the rain plan
// (and the host's "Rain plan on" button), getting in, and for shows over several days a tab per
// day and "Going to every day".

type Details = {
  id: string;
  isGoing: boolean;
  canEdit: boolean;
  status: string;
  ageLimit?: string | null;
  capacity?: number | null;
  rainPlan?: string | null;
  rainNote?: string | null;
  rainPlanOn?: boolean;
  directions?: string | null;
  access?: {
    stepFree?: string | null;
    washroom?: string | null;
    seating?: string | null;
    quiet?: string | null;
    note?: string | null;
  } | null;
  seriesDays?: { eventId: string; day: string; cancelled: boolean }[];
};

const tag = {
  display: "inline-block",
  border: "2px solid #241c2b",
  borderRadius: 999,
  padding: "3px 10px",
  fontSize: "12px",
  fontWeight: 700,
  color: "#241c2b",
  background: "#fbf4e3",
} as const;

export function OneOffDetails({
  event,
  houseShow = false,
  onMessage,
}: {
  houseShow?: boolean;
  event: Details;
  onMessage: (text: string, tone: "green" | "red" | "blue") => void;
}) {
  const refetch = [{ query: EVENT_QUERY, variables: { id: event.id } }];
  const [rainOn, { loading: switching }] = useMutation(SWITCH_RAIN_PLAN_ON, {
    refetchQueries: refetch,
  });
  const [allDays, { loading: joining }] = useMutation(SET_RSVP_ALL_DAYS, {
    refetchQueries: refetch,
  });

  const days = event.seriesDays ?? [];
  const age = ageText(event.ageLimit);
  const rain = rainText(event.rainPlan);
  const access = event.access;
  const answered = access ? ACCESS_ITEMS.filter((i) => access[i.key]) : [];
  const canSwitchRain =
    event.canEdit &&
    event.status === "ACTIVE" &&
    !event.rainPlanOn &&
    !!event.rainPlan &&
    event.rainPlan !== "RAIN_OR_SHINE";

  const switchRain = async () => {
    if (!window.confirm("Switch the rain plan on? Everyone going is told right away.")) return;
    try {
      await rainOn({ variables: { eventId: event.id } });
      onMessage("Rain plan on: everyone going was told", "blue");
    } catch (err) {
      onMessage(errorMessage(err), "red");
    }
  };

  const goAllDays = async (going: boolean) => {
    try {
      await allDays({ variables: { eventId: event.id, going } });
      onMessage(going ? "You're going every day ✓" : "Removed from every day", "green");
    } catch (err) {
      onMessage(errorMessage(err), "red");
    }
  };

  if (
    !houseShow &&
    !days.length &&
    !age &&
    !event.capacity &&
    !rain &&
    !answered.length &&
    !access?.note &&
    !event.directions
  ) {
    return null;
  }

  return (
    <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
      {days.length > 1 && (
        <div>
          <nav aria-label="Days" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {days.map((d) => {
              const here = d.eventId === event.id;
              return (
                <Link
                  key={d.eventId}
                  href={`/event/${d.eventId}`}
                  aria-current={here ? "page" : undefined}
                  title={dayLabel(d.day)}
                  style={{
                    ...tag,
                    background: here ? "#9cc6e6" : "#fbf4e3",
                    textDecoration: d.cancelled ? "line-through" : "none",
                  }}
                >
                  {weekday(d.day)}
                </Link>
              );
            })}
          </nav>
          <button
            type="button"
            className="bf-button"
            disabled={joining}
            onClick={() => goAllDays(true)}
            style={{ marginTop: 8 }}
          >
            ✓ Going to every day
          </button>
        </div>
      )}

      {(age || event.capacity) && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {age && <span style={tag}>{age}</span>}
          {event.capacity && <span style={tag}>Fits {event.capacity}</span>}
        </div>
      )}

      {rain && (
        <div
          role={event.rainPlanOn ? "status" : undefined}
          style={{
            border: "2px solid #241c2b",
            borderRadius: "0.875rem",
            padding: "10px 12px",
            background: event.rainPlanOn ? "#bfe0f5" : "transparent",
            fontSize: "13px",
            color: "#241c2b",
          }}
        >
          <strong>{event.rainPlanOn ? "🌧️ Rain plan is on" : rain}</strong>
          {event.rainNote && <span>: {event.rainNote}</span>}
          {canSwitchRain && (
            <button
              type="button"
              className="bf-button"
              disabled={switching}
              onClick={switchRain}
              style={{ display: "block", marginTop: 8 }}
            >
              🌧️ Rain plan on
            </button>
          )}
        </div>
      )}

      {houseShow && !event.directions && (
        <p style={{ margin: 0, fontSize: "13px", color: "#241c2b" }}>
          📍 Shown at the neighbourhood. The exact address shows once you&apos;re going.
        </p>
      )}

      {event.directions && (
        <p style={{ margin: 0, fontSize: "13px", color: "#241c2b" }}>
          🚪 <strong>Getting there:</strong> {event.directions}
        </p>
      )}

      {(answered.length > 0 || access?.note) && (
        <div style={{ fontSize: "13px", color: "#241c2b" }}>
          <strong style={{ display: "block", marginBottom: 4 }}>Getting in</strong>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {answered.map((i) => (
              <li key={i.key}>
                {i.label}: {ACCESS_ANSWERS.find((a) => a.value === access?.[i.key])?.label}
              </li>
            ))}
          </ul>
          {access?.note && <p style={{ margin: "4px 0 0" }}>{access.note}</p>}
        </div>
      )}
    </div>
  );
}
