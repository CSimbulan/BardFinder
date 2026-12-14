"use client";

// The H toy-city map, drawn with MapLibre from OpenFreeMap's vector tiles (free, no key): pastel
// ground with paper streets and ink edges, buildings raised as pastel blocks, tilted under the H
// sky band. Venues with a show today rise as their own tall building with a record sign on the
// roof. Pins are HTML (buttons named after the venue), clustered with supercluster. MapLibre reads
// `window` when it loads, so MapScreen loads this file in the browser only (ssr: false).
import "maplibre-gl/dist/maplibre-gl.css";
import "./venue-map.css";
import * as maplibregl from "maplibre-gl";
import type { ExpressionSpecification, GeoJSONSource, StyleSpecification } from "maplibre-gl";
import { useEffect, useRef, useState, type RefObject } from "react";
import Supercluster, { type ClusterProperties } from "supercluster";
import { playerColor, walkSprite, type AvatarGear, type AvatarLook } from "@/client/avatar/draw";
import { genreColor } from "@/lib/events";
import { fitLabel } from "@/lib/labels";
import { venueGlyphSvg } from "@/lib/venue-glyphs";
import { standsUp, type MapVenue } from "@/lib/venues";
import { MapSky } from "./MapSky";

export type LatLng = [number, number];

/** What the buttons over the map can do to it. */
export type MapControls = {
  /** Back to where you are (or City Hall), facing north. */
  reset: () => void;
  /** Zoom out to see the whole downtown, or back in. */
  overview: (on: boolean) => void;
  /**
   * Glide over to a place and zoom in (a venue opened from its page's Show on Map), keeping it in
   * the middle of the strip of map left showing between the sky band and the bottom `covered`
   * share of the screen. With `venueId`, it's that venue's pin that lands in the middle.
   */
  focus: (at: LatLng, covered?: number, venueId?: string) => void;
};

export const CITY_HALL: LatLng = [43.6532, -79.3832];
const OVERVIEW_CENTER: LatLng = [43.665, -79.39];
const ZOOM = 16;
const PITCH = 58;
/** How far Show on Map zooms in. */
const FOCUS_ZOOM = 16.5;
/**
 * About how far a picked pin's middle stands above its venue's spot on the ground at FOCUS_ZOOM
 * (the roof it sits on, plus half the pin): a first guess, put right once the pin is drawn.
 */
const PIN_RISE = 48;
/** Pins stop clustering from this zoom. */
const CLUSTER_MAX_ZOOM = 14;
/** Pins move only from this zoom in (see venue-map.css). */
const ANIMATE_FROM_ZOOM = 13;
/** How tall venues stand, in metres: taller with a show today. Everything else is flat. */
const LIVE_HEIGHT = 26;
const VENUE_HEIGHT = 13;

const INK = "#241c2b";
const CREAM = "#fbf4e3";
// HMap: the streets are sand; every block is a pastel sticker on its own patch of grass.
// Simple rules: ground is cream, grass is green, roads are grey with yellow lines, water is blue,
// buildings are pastel with one thin line.
const GROUND = "#f2e8d3";
const PARK = "#a6d9b9";
const ROAD = "#6e6878";
const HOUSE = "#f6d7c2";
// Like a radar: colour pools where the music is and a grey fog lies over the rest of the city.
const FOG_RGB = "214, 211, 219";
const FOG_OPACITY = 0.82;
const FOG = `rgba(${FOG_RGB}, ${FOG_OPACITY})`;
// Outer space round BardFinder's square planet.
const SPACE = "#1d1830";
const RADAR_RING = "#eea6bd";
/** The colour circle round every venue, and the wider one round tonight's shows (metres). */
const LIVELY_M = 220;
const LIVE_GLOW_M = 380;
/** The H pastel for a building: houses one calm peach, bigger buildings one of the six. */
const PASTEL: ExpressionSpecification = [
  "case",
  ["<=", ["coalesce", ["get", "render_height"], 6], 10],
  HOUSE,
  [
    "match",
    [
      "%",
      [
        "+",
        ["to-number", ["id"], 0],
        ["floor", ["*", ["coalesce", ["get", "render_height"], 6], 7]],
      ],
      6,
    ],
    0,
    "#f5cdd9",
    1,
    "#dacff0",
    2,
    "#c8dff0",
    3,
    "#f5e2ad",
    4,
    "#f4cdb0",
    "#c9e7d2",
  ],
];
/** BardFinder's area on each map, once the venues are in. */
const AREA = new WeakMap<
  maplibregl.Map,
  { west: number; east: number; south: number; north: number }
>();
const ISLAND = new WeakMap<maplibregl.Map, SVGSVGElement>();

// The rocky underside hanging below the square, as fractions of the front edge's width (x) and
// the island's depth (y): stepped ledges down to a point, like a floating chunk of earth.
const ROCK: [number, number][] = [
  [0, 0],
  [-0.015, 0.1],
  [0.03, 0.13],
  [0.045, 0.27],
  [0.11, 0.3],
  [0.12, 0.46],
  [0.22, 0.5],
  [0.24, 0.66],
  [0.34, 0.7],
  [0.37, 0.84],
  [0.45, 0.88],
  [0.5, 1],
  [0.56, 0.86],
  [0.63, 0.83],
  [0.65, 0.68],
  [0.76, 0.64],
  [0.79, 0.48],
  [0.88, 0.44],
  [0.9, 0.29],
  [0.96, 0.25],
  [0.97, 0.12],
  [1.015, 0.09],
  [1, 0],
];
// Cracks: short zigzags down the rock face.
const CRACKS: [number, number][][] = [
  [
    [0.2, 0.08],
    [0.23, 0.2],
    [0.2, 0.3],
    [0.24, 0.42],
  ],
  [
    [0.52, 0.12],
    [0.49, 0.3],
    [0.54, 0.44],
    [0.5, 0.62],
    [0.53, 0.78],
  ],
  [
    [0.78, 0.1],
    [0.75, 0.22],
    [0.8, 0.34],
  ],
  [
    [0.36, 0.5],
    [0.4, 0.6],
    [0.37, 0.7],
  ],
];
// Earth layers from the top down: grass lip, soil, clay, then stone.
const STRATA: [number, string][] = [
  [0.06, "#a6d9b9"],
  [0.3, "#b98a63"],
  [0.55, "#9a6e52"],
  [1.01, "#7d7290"],
];

/** Draw (or move) the floating-earth underside under the square's front edge. */
function drawIsland(map: maplibregl.Map) {
  const area = AREA.get(map);
  if (!area) return;
  let svg = ISLAND.get(map);
  if (!svg) {
    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    Object.assign(svg.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
      overflow: "visible",
    });
    // Over the map picture, under the pins and your bard.
    map.getCanvas().after(svg);
    ISLAND.set(map, svg);
  }
  const l = map.project([area.west, area.south]);
  const r = map.project([area.east, area.south]);
  // Only when that edge is really in front of the camera: then a point just inside the square
  // sits higher on screen than the edge. (Behind the camera, the maths flips and it would land in
  // the middle of the city.)
  const inside = map.project([(area.west + area.east) / 2, area.south + 0.01]);
  if (!(inside.y < (l.y + r.y) / 2) || l.y > map.getCanvas().clientHeight * 3) {
    svg.innerHTML = "";
    return;
  }
  const w = r.x - l.x;
  // Its depth follows the edge width, but never more than about half the screen up close.
  const d = Math.min(w * 0.5, map.getCanvas().clientHeight * 0.45);
  const at = ([x, y]: [number, number]) =>
    `${(l.x + x * w).toFixed(1)},${(l.y + (r.y - l.y) * x + y * d).toFixed(1)}`;
  const outline = ROCK.map(at).join(" ");
  const bands = STRATA.map(([to, colour], i) => {
    const from = i === 0 ? 0 : STRATA[i - 1]![0];
    return `<rect x="${l.x - w}" y="${l.y + from * d}" width="${w * 3}" height="${(to - from) * d + 1}" fill="${colour}"/>`;
  }).join("");
  const cracks = CRACKS.map(
    (c) =>
      `<polyline points="${c.map(at).join(" ")}" fill="none" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`,
  ).join("");
  svg.innerHTML =
    `<defs><clipPath id="bf-rock"><polygon points="${outline}"/></clipPath></defs>` +
    `<g clip-path="url(#bf-rock)">${bands}${cracks}</g>` +
    `<polygon points="${outline}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
}

type PlanetLook = "ringed" | "cube" | "donut" | "spiky" | "striped" | "cheese" | "drop" | "face";

/**
 * Made-up planets floating round BardFinder's square, for fun. Fractions are of the area; laid out on
 * the thirds round the square (two up top, two below, small ones filling the gaps) so a phone
 * zoomed all the way out sees them framing the island.
 */
const PLANETS: {
  name: string;
  look: PlanetLook;
  a: string;
  b: string;
  x: number;
  y: number;
  size: number;
}[] = [
  {
    name: "Planet Encore",
    look: "ringed",
    a: "#eea6bd",
    b: "#b9a6e3",
    x: 0.72,
    y: 2,
    size: 1.1,
  },
  { name: "Squarus", look: "cube", a: "#f2d184", b: "#efb187", x: 0.07, y: -0.42, size: 0.85 },
  { name: "Donut Prime", look: "donut", a: "#efb187", b: "#eea6bd", x: 0.2, y: -1, size: 0.7 },
  { name: "Moshpitia", look: "spiky", a: "#e8705f", b: "#f2d184", x: 0.66, y: -0.95, size: 0.7 },
  {
    name: "Lo-Fi Minor",
    look: "striped",
    a: "#9cc6e6",
    b: "#a6d9b9",
    x: -0.02,
    y: 1.32,
    size: 1.2,
  },
  {
    name: "The Big Cheese",
    look: "cheese",
    a: "#f2d184",
    b: "#d9a84a",
    x: 0.9,
    y: -0.85,
    size: 0.9,
  },
  { name: "Bass Drop", look: "drop", a: "#b9a6e3", b: "#8a77c9", x: 0.95, y: -0.32, size: 0.75 },
  { name: "Kazoo", look: "face", a: "#a6d9b9", b: "#f5cdd9", x: 0.36, y: 2.25, size: 0.55 },
];

const PLANET_PINS = new WeakMap<maplibregl.Map, maplibregl.Marker[]>();

/** Our own space busker: a three-eyed octopus alien strumming a guitar. */
function alienPicture() {
  const size = 160;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.lineWidth = 4;
  g.strokeStyle = INK;
  g.lineJoin = "round";
  g.lineCap = "round";
  const body = "#b9a6e3";
  // Tentacles: six curly legs.
  for (let i = 0; i < 6; i++) {
    const x = 42 + i * 15;
    const curl = i % 2 ? 1 : -1;
    g.beginPath();
    g.moveTo(x, 92);
    g.bezierCurveTo(x + curl * 10, 112, x - curl * 12, 128, x + curl * 8, 146);
    g.lineWidth = 11;
    g.strokeStyle = INK;
    g.stroke();
    g.lineWidth = 6;
    g.strokeStyle = body;
    g.stroke();
  }
  g.lineWidth = 4;
  g.strokeStyle = INK;
  // Antenna.
  g.beginPath();
  g.moveTo(80, 34);
  g.quadraticCurveTo(84, 18, 96, 14);
  g.stroke();
  g.beginPath();
  g.arc(98, 13, 6, 0, Math.PI * 2);
  g.fillStyle = "#f2d184";
  g.fill();
  g.stroke();
  // Head.
  g.beginPath();
  g.ellipse(80, 66, 42, 36, 0, 0, Math.PI * 2);
  g.fillStyle = body;
  g.fill();
  g.stroke();
  // Three eyes.
  for (const [x, y, r] of [
    [64, 60, 9],
    [96, 60, 9],
    [80, 46, 7],
  ] as const) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = "#fbf4e3";
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(x + 2, y + 1, r * 0.45, 0, Math.PI * 2);
    g.fillStyle = INK;
    g.fill();
  }
  // Big grin.
  g.beginPath();
  g.arc(80, 76, 12, 0.15, Math.PI - 0.15);
  g.stroke();
  // Guitar across the front: neck, then body with a sound hole.
  g.save();
  g.translate(80, 104);
  g.rotate(-0.6);
  g.fillStyle = "#9a6e52";
  g.fillRect(4, -5, 58, 10);
  g.strokeRect(4, -5, 58, 10);
  g.fillStyle = INK;
  g.fillRect(58, -8, 10, 16);
  g.beginPath();
  g.ellipse(-12, 0, 24, 18, 0, 0, Math.PI * 2);
  g.fillStyle = "#f2d184";
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(-8, 0, 6, 0, Math.PI * 2);
  g.fillStyle = INK;
  g.fill();
  g.restore();
  return c.toDataURL();
}

/** Draw one silly planet: a plain cartoon shape with an ink outline, as a picture URL. */
function planetPicture(look: PlanetLook, a: string, b: string) {
  const size = 160;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.lineWidth = 5;
  g.strokeStyle = INK;
  g.lineJoin = "round";
  const m = size / 2;
  const blob = (r: number, fill: string) => {
    g.beginPath();
    g.arc(m, m, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.stroke();
  };
  const dot = (x: number, y: number, r: number, fill: string) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
  };
  switch (look) {
    case "ringed": {
      // A planet with a tilted ring (the back half behind, the front half in front).
      const ring = (front: boolean) => {
        g.beginPath();
        g.ellipse(m, m, 74, 20, -0.35, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
        g.lineWidth = 10;
        g.strokeStyle = b;
        g.stroke();
        g.lineWidth = 5;
        g.strokeStyle = INK;
      };
      ring(false);
      blob(40, a);
      ring(true);
      break;
    }
    case "cube": {
      // A square planet, with craters.
      g.fillStyle = a;
      g.beginPath();
      g.roundRect(m - 46, m - 46, 92, 92, 12);
      g.fill();
      g.stroke();
      dot(m - 18, m - 14, 10, b);
      dot(m + 20, m + 10, 14, b);
      dot(m - 10, m + 24, 6, b);
      break;
    }
    case "donut": {
      g.beginPath();
      g.arc(m, m, 56, 0, Math.PI * 2);
      g.arc(m, m, 20, 0, Math.PI * 2, true);
      g.fillStyle = a;
      g.fill("evenodd");
      g.stroke();
      // Sprinkles.
      const cols = ["#fbf4e3", "#9cc6e6", "#a6d9b9", b];
      for (let i = 0; i < 14; i++) {
        const t = (i / 14) * Math.PI * 2;
        const r = 38;
        g.save();
        g.translate(m + Math.cos(t) * r, m + Math.sin(t) * r);
        g.rotate(t * 3);
        g.fillStyle = cols[i % cols.length]!;
        g.fillRect(-6, -2, 12, 4);
        g.restore();
      }
      break;
    }
    case "spiky": {
      g.beginPath();
      for (let i = 0; i < 18; i++) {
        const t = (i / 18) * Math.PI * 2;
        const r = i % 2 ? 40 : 62;
        g.lineTo(m + Math.cos(t) * r, m + Math.sin(t) * r);
      }
      g.closePath();
      g.fillStyle = a;
      g.fill();
      g.stroke();
      dot(m, m, 18, b);
      break;
    }
    case "striped": {
      // A gas giant with bands.
      g.save();
      g.beginPath();
      g.arc(m, m, 62, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = a;
      g.fillRect(0, 0, size, size);
      g.fillStyle = b;
      for (const y of [-34, -6, 22, 46]) g.fillRect(0, m + y, size, 12);
      g.restore();
      g.beginPath();
      g.arc(m, m, 62, 0, Math.PI * 2);
      g.stroke();
      break;
    }
    case "cheese": {
      // A wedge of cheese, holes and all.
      g.beginPath();
      g.moveTo(m - 60, m + 36);
      g.lineTo(m + 60, m + 36);
      g.lineTo(m + 60, m - 8);
      g.lineTo(m - 60, m + 36);
      g.moveTo(m - 60, m + 36);
      g.lineTo(m + 60, m - 8);
      g.lineTo(m + 30, m - 40);
      g.closePath();
      g.fillStyle = a;
      g.fill();
      g.stroke();
      dot(m + 30, m + 18, 9, b);
      dot(m + 4, m + 24, 6, b);
      dot(m + 22, m - 14, 6, b);
      break;
    }
    case "drop": {
      g.beginPath();
      g.moveTo(m, m - 64);
      g.bezierCurveTo(m + 20, m - 30, m + 50, m - 4, m + 50, m + 20);
      g.arc(m, m + 20, 50, 0, Math.PI);
      g.bezierCurveTo(m - 50, m - 4, m - 20, m - 30, m, m - 64);
      g.fillStyle = a;
      g.fill();
      g.stroke();
      dot(m - 18, m + 14, 8, b);
      dot(m + 12, m + 34, 12, b);
      break;
    }
    case "face": {
      blob(44, a);
      dot(m - 15, m - 8, 6, INK);
      dot(m + 15, m - 8, 6, INK);
      dot(m - 26, m + 8, 7, b);
      dot(m + 26, m + 8, 7, b);
      g.beginPath();
      g.arc(m, m + 6, 14, 0.2, Math.PI - 0.2);
      g.stroke();
      break;
    }
  }
  return c.toDataURL();
}

/** One tile of night sky: dark space with a scatter of small stars, a few twinkly ones. */
function starField() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = SPACE;
  g.fillRect(0, 0, size, size);
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let n = 0; n < 16; n++) {
    const x = rand() * size;
    const y = rand() * size;
    const big = rand() < 0.12;
    g.fillStyle = rand() < 0.2 ? "#f2d184" : "#fbf4e3";
    g.globalAlpha = big ? 1 : 0.5 + rand() * 0.5;
    if (big) {
      // A little four-point sparkle.
      g.beginPath();
      g.moveTo(x, y - 6);
      g.lineTo(x + 1.6, y - 1.6);
      g.lineTo(x + 6, y);
      g.lineTo(x + 1.6, y + 1.6);
      g.lineTo(x, y + 6);
      g.lineTo(x - 1.6, y + 1.6);
      g.lineTo(x - 6, y);
      g.lineTo(x - 1.6, y - 1.6);
      g.closePath();
      g.fill();
    } else {
      g.beginPath();
      g.arc(x, y, rand() < 0.3 ? 1.8 : 1.1, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  return g.getImageData(0, 0, size, size);
}

/**
 * The radar, drawn once as a picture laid over the map: grey fog with soft clear pools round the
 * venues (wider round tonight's shows), plus a dashed ring round tonight's. One picture is far
 * lighter than measuring every building and road against every venue.
 */
function paintRadar(map: maplibregl.Map, venues: MapVenue[], live: Set<string>) {
  if (venues.length === 0) return;
  // The area the fog covers: every venue, with a few kilometres to spare.
  const pad = 0.05;
  let west = Infinity,
    east = -Infinity,
    south = Infinity,
    north = -Infinity;
  for (const v of venues) {
    west = Math.min(west, v.longitude);
    east = Math.max(east, v.longitude);
    south = Math.min(south, v.latitude);
    north = Math.max(north, v.latitude);
  }
  west -= pad;
  east += pad;
  south -= pad;
  north += pad;
  const mPerLat = 111_320;
  const mPerLng = mPerLat * Math.cos((((south + north) / 2) * Math.PI) / 180);
  // About 10 m a pixel, at most 4096 pixels a side.
  const scale = Math.min(0.1, 4096 / ((east - west) * mPerLng), 4096 / ((north - south) * mPerLat));
  const w = Math.max(1, Math.round((east - west) * mPerLng * scale));
  const h = Math.max(1, Math.round((north - south) * mPerLat * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d")!;
  g.fillStyle = FOG;
  g.fillRect(0, 0, w, h);
  // Clear a soft-edged pool round each venue.
  g.globalCompositeOperation = "destination-out";
  for (const v of venues) {
    const x = (v.longitude - west) * mPerLng * scale;
    const y = (north - v.latitude) * mPerLat * scale;
    const r = (live.has(v.id) ? LIVE_GLOW_M : LIVELY_M) * scale;
    const pool = g.createRadialGradient(x, y, r * 0.55, x, y, r);
    pool.addColorStop(0, "rgba(0,0,0,1)");
    pool.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = pool;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  for (const id of ["fog", "space", "space-edge", "coming-soon"]) {
    if (map.getLayer(id)) map.removeLayer(id);
  }
  for (const id of ["fog", "space", "coming-soon"]) {
    if (map.getSource(id)) map.removeSource(id);
  }
  // BardFinder's area is a square planet floating in space: everything past its edge is night
  // sky with stars, and a note that more areas are coming.
  const edge = [
    [west, south],
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ];
  if (!map.hasImage("stars")) map.addImage("stars", starField(), { pixelRatio: 2 });
  map.addSource("space", {
    type: "geojson",
    data: {
      type: "Feature",
      properties: {},
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-179, -85],
            [179, -85],
            [179, 85],
            [-179, 85],
            [-179, -85],
          ],
          edge,
        ],
      },
    },
  });
  map.addLayer(
    {
      id: "space",
      type: "fill",
      source: "space",
      // A repeating star field: the same size on screen at every zoom.
      paint: { "fill-pattern": "stars", "fill-antialias": false },
    },
    "live",
  );
  map.addLayer(
    {
      id: "space-edge",
      type: "line",
      source: "space",
      paint: { "line-color": INK, "line-width": 5 },
    },
    "live",
  );
  // "More areas coming soon", once, out in the space past the north edge. (Labels on the sides got
  // cut off on a phone.)
  const midX = (west + east) / 2;
  const note = (x: number, y: number) => ({
    type: "Feature" as const,
    properties: {},
    geometry: { type: "Point" as const, coordinates: [x, y] },
  });
  map.addSource("coming-soon", {
    type: "geojson",
    data: {
      type: "FeatureCollection",
      features: [note(midX, north + 0.1)],
    },
  });
  map.addLayer({
    id: "coming-soon",
    type: "symbol",
    source: "coming-soon",
    layout: {
      "text-field": "MORE AREAS\nCOMING SOON",
      "text-font": ["Noto Sans Bold"],
      "text-size": 16,
      "text-letter-spacing": 0.15,
      "text-allow-overlap": true,
    },
    paint: { "text-color": "#f2d184", "text-halo-color": SPACE, "text-halo-width": 2 },
  });
  // Street names only on the planet, not floating in space.
  map.setFilter("street-names", [
    "all",
    ROADS,
    ["within", { type: "Polygon", coordinates: [edge] }],
  ] as ExpressionSpecification);
  // The made-up planets, floating up and down like the bus in the sky (names are just for us).
  for (const old of PLANET_PINS.get(map) ?? []) old.remove();
  PLANET_PINS.set(
    map,
    PLANETS.map((pl, i) => {
      const img = document.createElement("img");
      img.src = planetPicture(pl.look, pl.a, pl.b);
      img.alt = "";
      img.className = "bf-float";
      img.width = img.height = Math.round(80 * pl.size);
      // Each starts at a different point in the float, so they don't bob together.
      img.style.animationDelay = `${-i * 0.4}s`;
      img.style.pointerEvents = "none";
      // The map moves the box; the planet floats inside it.
      const box = document.createElement("div");
      box.style.pointerEvents = "none";
      box.append(img);
      return new maplibregl.Marker({ element: box })
        .setLngLat([west + pl.x * (east - west), south + pl.y * (north - south)])
        .addTo(map);
    }),
  );
  // The octopus alien, strolling round the first planet with its guitar.
  {
    const home = PLANETS[0]!;
    const orbit = document.createElement("div");
    orbit.className = "bf-orbit";
    orbit.style.setProperty("--bf-orbit-r", `${Math.round(70 * home.size)}px`);
    const alien = document.createElement("img");
    alien.src = alienPicture();
    alien.alt = "";
    alien.width = alien.height = 76;
    alien.className = "bf-orbit__rider";
    orbit.append(alien);
    orbit.style.pointerEvents = "none";
    PLANET_PINS.get(map)!.push(
      new maplibregl.Marker({ element: orbit })
        .setLngLat([west + home.x * (east - west), south + home.y * (north - south)])
        .addTo(map),
    );
  }
  AREA.set(map, { west, east, south, north });
  drawIsland(map);
  // Keep the camera near the planet, so the map doesn't load streets far outside it.
  const spread = 0.5;
  map.setMaxBounds([
    [west - spread, south - spread],
    [east + spread, north + spread],
  ]);
  map.addSource("fog", {
    type: "canvas",
    canvas,
    animate: false,
    coordinates: [
      [west, north],
      [east, north],
      [east, south],
      [west, south],
    ],
  });
  map.addLayer(
    { id: "fog", type: "raster", source: "fog", paint: { "raster-fade-duration": 0 } },
    "radar-ring",
  );
  (map.getSource("radar") as GeoJSONSource | undefined)?.setData({
    type: "FeatureCollection",
    features: venues
      .filter((v) => live.has(v.id))
      .map((v) => ({
        type: "Feature" as const,
        properties: {},
        geometry: {
          type: "Polygon" as const,
          coordinates: circle(v.latitude, v.longitude, LIVE_GLOW_M * 0.9, 48),
        },
      })),
  });
}

const WATER = "#9cc6e6";
// The H house colours for the raised venues (their real outlines and heights), a stand-in until
// the drawn building sprites arrive.
const LIVE_BLOCKS = ["#eea6bd", "#b9a6e3", "#9cc6e6", "#f2d184", "#efb187", "#a6d9b9"];

/** The player as the map draws them. */
export type MapPlayer = { look: AvatarLook; gear: AvatarGear; name: string };

/** A busker pin as the map draws it. */
export type MapBusker = {
  id: string;
  kind: "PERFORMING" | "SPOTTED";
  name?: string | null;
  genre: string;
  latitude: number;
  longitude: number;
  sightings: number;
};

/** What a venue's roof sign shows: bars while a show is on, else tonight's start time. */
export type VenueSign = { playing: boolean; time: string };

export type MapFriend = { id: string; name: string; latitude: number; longitude: number };

type Props = {
  venues: MapVenue[];
  /** Venues with a show today: they rise as buildings with dancing bars. */
  liveVenueIds: Set<string>;
  /** Roof signs for the venues with a show today. */
  venueSigns: Map<string, VenueSign>;
  userLocation: LatLng | null;
  /** Drawn at their location; null shows a plain dot. */
  player: MapPlayer | null;
  onSelect: (venue: MapVenue) => void;
  /** The venue whose card is open: its pin is picked out and pulses. */
  selectedId?: string | null;
  /** Street musicians on the map right now. */
  buskers: MapBusker[];
  /** Friends sharing their location (Settings → Share My Location). */
  friends?: MapFriend[];
  onSelectBusker: (busker: MapBusker) => void;
  onBearing: (degrees: number) => void;
  controlsRef: RefObject<MapControls | null>;
};

// Road widths by class.
const ROAD_SIZE: ExpressionSpecification = [
  "match",
  ["get", "class"],
  ["motorway", "trunk"],
  2.6,
  ["primary"],
  2.2,
  ["secondary", "tertiary"],
  1.8,
  ["minor", "service"],
  1.2,
  0.6,
];
const ROADS: ExpressionSpecification = [
  "match",
  ["get", "class"],
  ["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service"],
  true,
  false,
];
const roadWidth = (extra: number): ExpressionSpecification => [
  "interpolate",
  ["exponential", 1.6],
  ["zoom"],
  12,
  ["+", ["*", ROAD_SIZE, 0.5], extra * 0.4],
  18,
  ["+", ["*", ROAD_SIZE, 14], extra],
];
const casing = roadWidth(0);

const STYLE: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    omt: {
      type: "vector",
      url: "https://tiles.openfreemap.org/planet",
      attribution:
        '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    },
    live: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
    radar: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
  },
  sky: { "sky-color": "#a9c8e2", "horizon-color": CREAM, "sky-horizon-blend": 0.6 },
  layers: [
    { id: "ground", type: "background", paint: { "background-color": GROUND } },
    {
      id: "park",
      type: "fill",
      source: "omt",
      "source-layer": "park",
      paint: { "fill-color": PARK },
    },
    {
      id: "green",
      type: "fill",
      source: "omt",
      "source-layer": "landcover",
      filter: ["match", ["get", "class"], ["grass", "wood", "farmland"], true, false],
      paint: { "fill-color": PARK },
    },
    {
      id: "park-edge",
      type: "line",
      source: "omt",
      "source-layer": "park",
      minzoom: 13,
      paint: { "line-color": INK, "line-width": 1 },
    },
    {
      id: "water",
      type: "fill",
      source: "omt",
      "source-layer": "water",
      paint: { "fill-color": WATER },
    },
    {
      id: "water-edge",
      type: "line",
      source: "omt",
      "source-layer": "water",
      paint: { "line-color": INK, "line-width": 1.6 },
    },
    {
      id: "rail",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      filter: ["match", ["get", "class"], ["rail", "transit"], true, false],
      paint: { "line-color": INK, "line-width": 1.2, "line-dasharray": [3, 3] },
    },
    {
      id: "road",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      filter: ROADS,
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": ROAD, "line-width": casing },
    },
    {
      // The dashed line down the middle of the bigger streets.
      id: "road-dash",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      minzoom: 15,
      filter: [
        "match",
        ["get", "class"],
        ["primary", "secondary", "tertiary", "trunk"],
        true,
        false,
      ],
      paint: {
        "line-color": "#f2d184",
        "line-width": ["interpolate", ["linear"], ["zoom"], 15, 1.2, 18, 3],
        "line-dasharray": [3, 3],
      },
    },
    {
      id: "building",
      type: "fill",
      source: "omt",
      "source-layer": "building",
      minzoom: 14,
      paint: {
        "fill-color": PASTEL,
      },
    },
    {
      id: "building-edge",
      type: "line",
      source: "omt",
      "source-layer": "building",
      minzoom: 14,
      layout: { "line-join": "round" },
      paint: {
        "line-color": INK,
        "line-opacity": 0.8,
        "line-width": ["interpolate", ["linear"], ["zoom"], 14, 0.4, 16, 1, 18, 1.6],
      },
    },
    {
      id: "trees",
      type: "symbol",
      source: "omt",
      "source-layer": "park",
      minzoom: 14,
      layout: {
        "icon-image": "tree",
        "icon-size": ["interpolate", ["linear"], ["zoom"], 14, 0.5, 18, 1],
        "icon-anchor": "bottom",
        "icon-pitch-alignment": "viewport",
        "icon-allow-overlap": true,
        "symbol-placement": "point",
      },
    },
    {
      // A soft pink ring round tonight's shows, like a radar ping.
      id: "radar-ring",
      type: "line",
      source: "radar",
      filter: ["==", ["get", "live"], 1],
      paint: {
        "line-color": RADAR_RING,
        "line-width": ["interpolate", ["linear"], ["zoom"], 13, 1.5, 17, 4],
        "line-opacity": 0.7,
        "line-dasharray": [2, 2],
      },
    },
    {
      id: "live",
      type: "fill-extrusion",
      source: "live",
      paint: {
        "fill-extrusion-color": ["get", "color"],
        "fill-extrusion-height": ["get", "height"],
        "fill-extrusion-base": ["coalesce", ["get", "base"], 0],
        "fill-extrusion-vertical-gradient": false,
        "fill-extrusion-opacity": 0.97,
      },
    },
    {
      id: "street-names",
      type: "symbol",
      source: "omt",
      "source-layer": "transportation_name",
      minzoom: 14,
      filter: ROADS,
      layout: {
        "symbol-placement": "line",
        "text-field": ["upcase", ["coalesce", ["get", "name:en"], ["get", "name"]]],
        "text-font": ["Noto Sans Bold"],
        // Along the road, a little bigger and bolder than before so they read easily.
        "text-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          14,
          ["match", ["get", "class"], ["primary", "secondary", "trunk"], 13, 12],
          17,
          ["match", ["get", "class"], ["primary", "secondary", "trunk"], 18, 16],
        ],
        "text-letter-spacing": 0.06,
        "text-max-angle": 30,
        "symbol-spacing": 400,
      },
      // A light blue highlight round the letters, which bends with the road.
      // Pure black bold letters on a light blue highlight that bends with the road.
      paint: { "text-color": "#000000", "text-halo-color": "#eaf4fc", "text-halo-width": 4 },
    },
  ],
};

/** A round tree for the parks, drawn once (ink outline, two greens). */
function treeImage() {
  const c = document.createElement("canvas");
  c.width = 56;
  c.height = 72;
  const g = c.getContext("2d")!;
  g.lineWidth = 4;
  g.strokeStyle = INK;
  g.fillStyle = "#8a6a4a";
  g.fillRect(24, 44, 8, 24);
  g.strokeRect(24, 44, 8, 24);
  g.beginPath();
  g.arc(28, 28, 22, 0, Math.PI * 2);
  g.fillStyle = "#8fbf86";
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(21, 22, 7, 0, Math.PI * 2);
  g.fillStyle = "#a9cf96";
  g.fill();
  return g.getImageData(0, 0, 56, 72);
}

/** The cream sticker behind street names (stretches to fit the name). */
function signImage() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 30;
  const g = c.getContext("2d")!;
  g.fillStyle = INK;
  g.beginPath();
  g.roundRect(1, 3, 38, 26, 6);
  g.fill();
  g.fillStyle = "#d9ecfa";
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(2, 1, 36, 24, 6);
  g.fill();
  g.stroke();
  return g.getImageData(0, 0, 40, 30);
}

/** A square footprint around a venue, `half` metres from centre to side, for its building. */
function footprint(lat: number, lng: number, half: number) {
  const dLat = half / 111_320;
  const dLng = half / (111_320 * Math.cos((lat * Math.PI) / 180));
  return [
    [
      [lng - dLng, lat - dLat],
      [lng + dLng, lat - dLat],
      [lng + dLng, lat + dLat],
      [lng - dLng, lat + dLat],
      [lng - dLng, lat - dLat],
    ],
  ];
}

/** A circle of `r` metres as a polygon ring, for round landmarks. */
function circle(lat: number, lng: number, r: number, n = 28) {
  const dLat = r / 111_320;
  const dLng = r / (111_320 * Math.cos((lat * Math.PI) / 180));
  const ring = Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)];
  });
  return [ring];
}

type Part = { r: number; base: number; height: number; color: string };

/**
 * Toronto's big landmarks, always standing, built from simple stacked shapes at their real size:
 * the CN Tower, the Rogers Centre (SkyDome) and Scotiabank Arena.
 */
type Landmark = {
  id: string;
  name: string;
  at: LatLng;
  /** The bottom tier: the real building outline, raised this high. */
  plinth: { height: number; color: string; r: number };
  /** Round tiers stacked on top. */
  parts: Part[];
};

/**
 * Toronto's big landmarks, always standing: the real outline as the bottom tier (so nothing pokes
 * out under it), then simple round tiers at their real sizes, in the H colours.
 */
const LANDMARKS: Landmark[] = [
  {
    id: "lm-cn-tower",
    name: "CN Tower",
    at: [43.642566, -79.387057],
    plinth: { height: 22, color: "#d6cbee", r: 48 },
    parts: [
      { r: 9, base: 30, height: 335, color: "#fbf4e3" },
      { r: 24, base: 335, height: 350, color: "#c8714f" },
      { r: 21, base: 350, height: 365, color: "#fbf4e3" },
      { r: 11, base: 365, height: 440, color: "#fbf4e3" },
      { r: 12, base: 440, height: 450, color: "#c8714f" },
      { r: 3, base: 450, height: 553, color: "#fbf4e3" },
    ],
  },
  {
    id: "lm-rogers-centre",
    name: "Rogers Centre",
    at: [43.641438, -79.389353],
    plinth: { height: 36, color: "#9cc6e6", r: 108 },
    parts: [
      { r: 98, base: 36, height: 56, color: "#fbf4e3" },
      { r: 86, base: 56, height: 70, color: "#fbf4e3" },
      { r: 68, base: 70, height: 80, color: "#fbf4e3" },
      { r: 42, base: 80, height: 86, color: "#fbf4e3" },
    ],
  },
  {
    id: "lm-scotiabank-arena",
    name: "Scotiabank Arena",
    at: [43.643466, -79.379098],
    plinth: { height: 35, color: "#b9a6e3", r: 60 },
    parts: [],
  },
];

/** The landmarks as map points, so their real outlines can be looked up like a venue's. */
// (Not the CN Tower: its mapped outline is smaller than its base, so its round base is used.)
const LANDMARK_POINTS = LANDMARKS.filter((l) => l.id !== "lm-cn-tower").map((l) => ({
  id: l.id,
  name: l.name,
  latitude: l.at[0],
  longitude: l.at[1],
})) as MapVenue[];

function landmarkFeatures(found: Map<string, Footprint>) {
  return LANDMARKS.flatMap(({ id, at: [lat, lng], plinth, parts }) => [
    {
      type: "Feature" as const,
      properties: { color: plinth.color, base: 0, height: plinth.height },
      geometry: {
        type: "Polygon" as const,
        coordinates: found.get(id)?.coordinates ?? circle(lat, lng, plinth.r),
      },
    },
    ...parts.map((p) => ({
      type: "Feature" as const,
      properties: { color: p.color, base: p.base, height: p.height },
      geometry: { type: "Polygon" as const, coordinates: circle(lat, lng, p.r) },
    })),
  ]);
}

/** Does the point sit inside the ring? (ray casting) */
function inRing(x: number, y: number, ring: number[][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export type Footprint = { coordinates: number[][][]; height: number };

/**
 * Each venue's real building outline and height from the map's building data, for the venues
 * whose tiles are loaded. Venues with no building under them keep the square stand-in.
 */
function realFootprints(map: maplibregl.Map, venues: MapVenue[], found: Map<string, Footprint>) {
  const todo = venues.filter((v) => !found.has(v.id));
  if (todo.length === 0) return false;
  let added = false;
  for (const f of map.querySourceFeatures("omt", { sourceLayer: "building" })) {
    const g = f.geometry;
    const polys =
      g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polys) {
      const outer = poly[0] as number[][];
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const [x, y] of outer) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      for (const v of todo) {
        if (found.has(v.id)) continue;
        const x = v.longitude,
          y = v.latitude;
        if (x < minX || x > maxX || y < minY || y > maxY || !inRing(x, y, outer)) continue;
        const h = Number(f.properties?.render_height) || VENUE_HEIGHT;
        found.set(v.id, {
          coordinates: poly as number[][][],
          height: Math.min(Math.max(h, 8), 90),
        });
        added = true;
      }
    }
  }
  return added;
}

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** How many screen pixels a building of `metres` stands up at this view, for the roof signs. */
function liftPx(map: maplibregl.Map, metres: number) {
  const lat = map.getCenter().lat;
  const perMetre = (512 * 2 ** map.getZoom()) / (40_075_016.7 * Math.cos((lat * Math.PI) / 180));
  return metres * perMetre * Math.sin((map.getPitch() * Math.PI) / 180);
}

const CLOCK =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#241c2b" stroke-width="3" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>';

function venuePin(venue: MapVenue, sign: VenueSign | undefined) {
  const live = sign !== undefined;
  const el = document.createElement("button");
  el.type = "button";
  el.className = "bf-pin-btn";
  el.title = venue.name;
  el.setAttribute("aria-label", venue.name);
  if (live) {
    const color = LIVE_BLOCKS[hash(venue.id) % LIVE_BLOCKS.length]!;
    el.innerHTML =
      `<div class="bf-pin bf-pin--live bf-pin--sign${sign.playing ? " bf-pin--playing" : ""}" aria-hidden="true">` +
      `<div class="bf-pin__badge"><span class="bf-pin__disc" style="background:${color}">` +
      (sign.playing ? '<span class="eq"><i></i><i></i><i></i><i></i></span>' : CLOCK) +
      "</span></div>" +
      '<div class="bf-pin__tag"></div><div class="bf-pin__stem"></div></div>';
    const name = fitLabel(venue.name.toUpperCase(), 16);
    el.querySelector(".bf-pin__tag")!.textContent = sign.playing ? name : `${name} · ${sign.time}`;
  } else {
    el.innerHTML =
      `<div class="bf-pin" aria-hidden="true">` +
      `<div class="bf-pin__badge">${venueGlyphSvg(venue.venueType)}</div>` +
      '<div class="bf-pin__stem"></div></div>';
  }
  return el;
}

function clusterEl(count: number, live: boolean) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "bf-pin-btn";
  el.setAttribute("aria-label", `${count} venues`);
  el.innerHTML =
    `<div class="bf-cluster${live ? " bf-cluster--live" : ""}" aria-hidden="true">` +
    `<span class="bf-cluster__count">${count}</span>` +
    '<span class="bf-cluster__label">VENUES</span></div>';
  return el;
}

function playerEl(player: MapPlayer | null) {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  // Taps go through the player to the pins under them.
  el.style.pointerEvents = "none";
  if (!player) {
    el.className = "bf-you";
    return el;
  }
  const { look, gear, name } = player;
  el.className = "bf-avatar";
  el.style.setProperty("--bf-avatar-color", playerColor(look, gear));
  const ring = document.createElement("div");
  ring.className = "bf-avatar__ring";
  const sprite = document.createElement("div");
  sprite.className = "bf-avatar__sprite";
  sprite.style.backgroundImage = `url("${walkSprite(look, gear)}")`;
  const tag = document.createElement("div");
  tag.className = "bf-avatar__name";
  tag.textContent = fitLabel(name, 14);
  el.append(ring, sprite, tag);
  return el;
}

/** A busker pin: their genre's colour, a note or an eye, a count, and the name as text. */
function buskerEl(busker: MapBusker, onSelect: (b: MapBusker) => void) {
  const label = busker.kind === "PERFORMING" ? (busker.name ?? "Busker") : "Spotted busker";
  const el = document.createElement("button");
  el.type = "button";
  el.className = "bf-pin-btn bf-busker";
  el.title = label;
  el.setAttribute("aria-label", label);
  el.style.setProperty("--bf-busker-color", genreColor(busker.genre));
  const pulse = document.createElement("div");
  pulse.className = "bf-busker__pulse";
  const badge = document.createElement("div");
  badge.className = "bf-busker__badge";
  badge.innerHTML =
    busker.kind === "SPOTTED"
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#241c2b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#241c2b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
  if (busker.sightings > 1) {
    const count = document.createElement("span");
    count.className = "bf-busker__count";
    count.textContent = String(busker.sightings);
    badge.append(count);
  }
  const tag = document.createElement("div");
  tag.className = "bf-busker__name";
  tag.textContent = fitLabel(label, 12);
  el.append(pulse, badge, tag);
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    onSelect(busker);
  });
  return el;
}

function friendEl(friend: MapFriend) {
  const el = document.createElement("div");
  el.title = `${friend.name} (sharing their location)`;
  el.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:2px";
  const dot = document.createElement("div");
  dot.style.cssText = `width:14px;height:14px;border-radius:50%;background:#eea6bd;border:2px solid ${INK}`;
  const tag = document.createElement("div");
  tag.style.cssText = `background:${CREAM};border:2px solid ${INK};color:${INK};font:700 9px 'Space Mono',monospace;padding:1px 6px;border-radius:8px;white-space:nowrap;max-width:96px;overflow:hidden;text-overflow:ellipsis`;
  tag.textContent = fitLabel(friend.name, 14);
  el.append(dot, tag);
  return el;
}

type VenueProps = { id: string; live: number };
type ClusterProps = { live: number };

export default function VenueMap({
  venues,
  liveVenueIds,
  venueSigns,
  userLocation,
  player,
  onSelect,
  selectedId = null,
  buskers,
  friends = [],
  onSelectBusker,
  onBearing,
  controlsRef,
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  // Some browsers (old phones, locked-down ones) can't draw a WebGL2 map: say so, don't crash.
  const [noMap, setNoMap] = useState(() => !document.createElement("canvas").getContext("webgl2"));
  const noWebGL = useRef(noMap);
  const onSelectRef = useRef(onSelect);
  const onBusker = useRef(onSelectBusker);
  const onBearingRef = useRef(onBearing);
  const userRef = useRef(userLocation);
  const selectedRef = useRef(selectedId);
  useEffect(() => {
    selectedRef.current = selectedId;
    onSelectRef.current = onSelect;
    onBusker.current = onSelectBusker;
    onBearingRef.current = onBearing;
    userRef.current = userLocation;
  });

  // The map itself, once.
  useEffect(() => {
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
    if (!box.current || noWebGL.current) return;
    const start = userRef.current ?? CITY_HALL;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: box.current,
        style: STYLE,
        center: [start[1], start[0]],
        zoom: ZOOM,
        pitch: PITCH,
        maxPitch: 65,
        // Far enough out that a phone can see the whole square and the planets round it.
        minZoom: 8.5,
        maxZoom: 19,
        attributionControl: false,
      });
    } catch {
      // WebGL2 there but failing to start: same message, on the next tick.
      const timer = window.setTimeout(() => setNoMap(true));
      return () => window.clearTimeout(timer);
    }
    mapRef.current = map;
    // North stays up: no twisting with two fingers, right-drag or Shift+arrows (the compass
    // points the way instead).
    map.dragRotate.disable();
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    const el = map.getContainer();
    const animate = () => el.classList.toggle("bf-animate", map.getZoom() >= ANIMATE_FROM_ZOOM);
    const pause = () => el.classList.remove("bf-animate");
    const lift = () => {
      el.style.setProperty("--bf-px-m", `${liftPx(map, 1)}px`);
    };
    map.on("movestart", pause);
    map.on("moveend", animate);
    map.on("move", lift);
    map.on("move", () => drawIsland(map));
    map.on("rotate", () => onBearingRef.current(-map.getBearing()));
    map.on("styleimagemissing", (e) => {
      if (e.id === "tree" && !map.hasImage("tree"))
        map.addImage("tree", treeImage(), { pixelRatio: 2 });
      if (e.id === "sign" && !map.hasImage("sign")) {
        map.addImage("sign", signImage(), {
          pixelRatio: 2,
          stretchX: [[10, 30]],
          stretchY: [[10, 20]],
          content: [8, 6, 32, 24],
        });
      }
    });
    map.on("load", () => {
      animate();
      lift();
      setReady(true);
    });
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [setReady]);

  // The buttons over the map.
  useEffect(() => {
    controlsRef.current = {
      reset: () => {
        const at = userRef.current ?? CITY_HALL;
        mapRef.current?.easeTo({ center: [at[1], at[0]], zoom: ZOOM, bearing: 0, pitch: PITCH });
      },
      overview: (on) => {
        const at = on ? OVERVIEW_CENTER : CITY_HALL;
        mapRef.current?.easeTo({
          center: [at[1], at[0]],
          zoom: on ? 11.5 : ZOOM,
          pitch: on ? 30 : PITCH,
        });
      },
      focus: (at, covered = 0, venueId) => {
        const map = mapRef.current;
        if (!map) return;
        const height = map.getCanvas().clientHeight;
        // The strip of map left showing: under the sky band, above the card.
        const sky = box.current?.parentElement?.querySelector<HTMLElement>(".bf-sky");
        const middle = ((sky?.offsetHeight ?? 0) + height * (1 - covered)) / 2;
        // The pin stands on its building, above the venue's spot: aim the spot lower, so the pin
        // itself lands in the middle.
        const rise = venueId ? PIN_RISE : 0;
        map.flyTo({
          center: [at[1], at[0]],
          zoom: FOCUS_ZOOM,
          offset: [0, middle + rise - height / 2],
          duration: 1200,
        });
        if (!venueId) return;
        // Roofs differ in height, so once landed (pins redrawn), and again once settled (map
        // loaded, real roof heights in), measure where the pin really is and nudge it the rest of
        // the way. A big gap means the player has moved the map since: leave it.
        const nudge = () =>
          requestAnimationFrame(() => {
            const pin = box.current?.querySelector(`[data-venue="${CSS.escape(venueId)}"] .bf-pin`);
            if (!pin || map.isMoving()) return;
            const r = pin.getBoundingClientRect();
            const off = r.top + r.height / 2 - map.getCanvas().getBoundingClientRect().top - middle;
            if (Math.abs(off) > 4 && Math.abs(off) < 150) map.panBy([0, off], { duration: 300 });
          });
        map.once("moveend", nudge);
        map.once("idle", nudge);
      },
    };
  }, [controlsRef]);

  // Venues: tall buildings for tonight's, and pins in clusters.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const found = new Map<string, Footprint>();
    const standing = venues.filter((v) => standsUp(v.venueType, liveVenueIds.has(v.id)));
    const stands = new Set(standing.map((v) => v.id));
    const heightOf = (id: string) =>
      !stands.has(id)
        ? 0
        : (found.get(id)?.height ?? (liveVenueIds.has(id) ? LIVE_HEIGHT : VENUE_HEIGHT));
    const buildings = () =>
      (map.getSource("live") as GeoJSONSource | undefined)?.setData({
        type: "FeatureCollection",
        features: [
          ...landmarkFeatures(found),
          ...standing.map((v) => {
            const real = found.get(v.id);
            return {
              type: "Feature" as const,
              properties: {
                color: LIVE_BLOCKS[hash(v.id) % LIVE_BLOCKS.length],
                height: heightOf(v.id),
              },
              geometry: {
                type: "Polygon" as const,
                coordinates:
                  real?.coordinates ??
                  footprint(v.latitude, v.longitude, liveVenueIds.has(v.id) ? 14 : 10),
              },
            };
          }),
        ],
      });
    buildings();
    paintRadar(map, venues, liveVenueIds);

    const byId = new Map(venues.map((v) => [v.id, v]));
    const index = new Supercluster<VenueProps, ClusterProps>({
      radius: 50,
      maxZoom: CLUSTER_MAX_ZOOM,
      map: (p) => ({ live: p.live }),
      reduce: (acc, p) => {
        acc.live = Math.max(acc.live, p.live);
      },
    });
    index.load(
      venues.map((v) => ({
        type: "Feature",
        properties: { id: v.id, live: liveVenueIds.has(v.id) ? 1 : 0 },
        geometry: { type: "Point", coordinates: [v.longitude, v.latitude] },
      })),
    );

    const shown = new Map<string, maplibregl.Marker>();
    const draw = () => {
      const b = map.getBounds();
      const zoom = Math.floor(map.getZoom());
      const pad = 0.01;
      const features = index.getClusters(
        [b.getWest() - pad, b.getSouth() - pad, b.getEast() + pad, b.getNorth() + pad],
        zoom,
      );
      const keep = new Set<string>();
      for (const f of features) {
        const [lng, lat] = f.geometry.coordinates as [number, number];
        const p = f.properties as Partial<VenueProps> & Partial<ClusterProperties>;
        const key = p.cluster ? `c${p.cluster_id}:${zoom}` : `v${p.id}`;
        keep.add(key);
        if (shown.has(key)) continue;
        let el: HTMLElement;
        let live = false;
        if (p.cluster) {
          const id = p.cluster_id!;
          el = clusterEl(p.point_count!, (p as ClusterProps).live > 0);
          el.addEventListener("click", (e) => {
            e.stopPropagation();
            map.easeTo({
              center: [lng, lat],
              zoom: Math.min(index.getClusterExpansionZoom(id), CLUSTER_MAX_ZOOM + 1),
            });
          });
        } else {
          const venue = byId.get(p.id!)!;
          live = liveVenueIds.has(venue.id);
          el = venuePin(venue, venueSigns.get(venue.id));
          el.dataset.venue = venue.id;
          if (venue.id === selectedRef.current) el.classList.add("bf-pin-btn--picked");
          el.style.setProperty("--bf-h", String(heightOf(venue.id)));
          el.addEventListener("click", (e) => {
            e.stopPropagation();
            onSelectRef.current(venue);
          });
        }
        const marker = new maplibregl.Marker({
          element: el,
          anchor: p.cluster ? "center" : "bottom",
        })
          .setLngLat([lng, lat])
          .addTo(map);
        if (live) marker.getElement().style.zIndex = "2";
        shown.set(key, marker);
      }
      for (const [key, marker] of shown) {
        if (!keep.has(key)) {
          marker.remove();
          shown.delete(key);
        }
      }
    };
    draw();
    map.on("moveend", draw);
    // Swap the squares for the real outlines once the building tiles are in.
    const findReal = () => {
      if (!realFootprints(map, [...standing, ...LANDMARK_POINTS], found)) return;
      buildings();
      for (const m of shown.values()) {
        const id = m.getElement().dataset.venue;
        if (id) m.getElement().style.setProperty("--bf-h", String(heightOf(id)));
      }
    };
    findReal();
    map.on("idle", findReal);
    return () => {
      map.off("idle", findReal);
      map.off("moveend", draw);
      for (const marker of shown.values()) marker.remove();
    };
  }, [venues, liveVenueIds, venueSigns, ready]);

  // Pick out the pin of the venue whose card is open (pins drawn later check selectedRef).
  useEffect(() => {
    for (const el of box.current?.querySelectorAll<HTMLElement>("[data-venue]") ?? [])
      el.classList.toggle("bf-pin-btn--picked", el.dataset.venue === selectedId);
  }, [selectedId]);

  // The player where they are.
  const playerKey = player ? JSON.stringify(player) : "";
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    // Your bard always stands on the map, as in H: where you are, or City Hall until we know.
    const at = userLocation ?? CITY_HALL;
    const marker = new maplibregl.Marker({
      element: playerEl(playerKey ? (JSON.parse(playerKey) as MapPlayer) : null),
      anchor: player ? "bottom" : "center",
    })
      .setLngLat([at[1], at[0]])
      .addTo(map);
    marker.getElement().style.zIndex = "5";
    return () => {
      marker.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- playerKey stands for player
  }, [userLocation, playerKey, ready]);

  // Buskers and friends (redrawn only when they change, not on every render).
  const othersKey = JSON.stringify([buskers, friends]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const [buskers, friends] = JSON.parse(othersKey) as [MapBusker[], MapFriend[]];
    const markers = [
      ...buskers.map((b) =>
        new maplibregl.Marker({
          element: buskerEl(b, (x) => onBusker.current(x)),
          anchor: "bottom",
        }).setLngLat([b.longitude, b.latitude]),
      ),
      ...friends.map((f) =>
        new maplibregl.Marker({ element: friendEl(f), anchor: "top" }).setLngLat([
          f.longitude,
          f.latitude,
        ]),
      ),
    ];
    for (const m of markers) {
      m.addTo(map);
      m.getElement().style.zIndex = "4";
    }
    return () => {
      for (const m of markers) m.remove();
    };
  }, [othersKey, ready]);

  return (
    <div style={{ position: "absolute", inset: 0, background: GROUND }}>
      {/* Its own layer, so pins far off behind the horizon never draw over the sky band. */}
      <div ref={box} style={{ position: "absolute", inset: 0, zIndex: 0, isolation: "isolate" }} />
      <MapSky />
      {noMap && (
        <div
          role="status"
          className="h-stk"
          style={{
            position: "absolute",
            top: "38%",
            left: 24,
            right: 24,
            zIndex: 5,
            padding: "16px 18px",
            textAlign: "center",
            fontSize: 14,
            lineHeight: 1.5,
          }}
        >
          <strong>This browser can&apos;t draw the map.</strong>
          <br />
          Tonight&apos;s shows are all on the Shows tab.
        </div>
      )}
    </div>
  );
}
