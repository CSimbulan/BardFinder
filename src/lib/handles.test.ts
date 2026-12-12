import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanHandle, handleProblem, RESERVED_HANDLES } from "./handles";
import { makeShowCode } from "./hosting";

describe("link names", () => {
  it("are cleaned to lower case with dashes", () => {
    expect(cleanHandle(" @The Rainbirds ")).toBe("the-rainbirds");
    expect(cleanHandle("dj.maya_k")).toBe("dj-maya-k");
  });

  it("can be most names, but not app pages, odd characters or show-code look-alikes", () => {
    expect(handleProblem("therainbirds")).toBeNull();
    expect(handleProblem("horseshoe")).toBeNull();
    expect(handleProblem("maya")).toBeNull();
    expect(handleProblem("dj-maya-2")).toBeNull();
    expect(handleProblem("map")).toBe("That name is taken");
    expect(handleProblem("ab")).toMatch(/At least/);
    expect(handleProblem("2pac")).toBe("Start with a letter");
    expect(handleProblem("maya-")).toMatch(/dash/);
    expect(handleProblem("café")).toMatch(/Letters/);
    expect(handleProblem("k7q3")).toMatch(/show code/);
  });

  it("never clash with a show code", () => {
    for (let i = 0; i < 500; i++) {
      expect(handleProblem(makeShowCode(4 + (i % 3)))).not.toBeNull();
    }
  });

  it("keep every app page", () => {
    const pages = readdirSync("src/app", { withFileTypes: true })
      .map((d) => d.name.replace(/\.(tsx?|css)$/, ""))
      .filter((n) => !n.startsWith("[") && !n.startsWith("_"))
      .filter(
        (n) => !["layout", "page", "error", "global-error", "not-found", "globals"].includes(n),
      )
      .filter((n) => !["app-frame", "auth-actions", "art"].includes(n));
    for (const page of pages) expect(RESERVED_HANDLES, page).toContain(page);
  });
});
