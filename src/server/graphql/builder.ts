import SchemaBuilder from "@pothos/core";
import PrismaPlugin from "@pothos/plugin-prisma";
import type PrismaTypes from "../../generated/pothos-prisma-types";
import { getDatamodel } from "../../generated/pothos-prisma-types";
import { db } from "../db/client";
import type { Context } from "./context";

/**
 * A fresh Pothos builder. The schema is built from a new builder each time its module loads: a
 * builder kept at module level survives Next.js hot reloads while schema.ts is re-run, and
 * registering the same fields twice throws ("Duplicate field me on Query").
 */
export function createBuilder() {
  return new SchemaBuilder<{
    Context: Context;
    PrismaTypes: PrismaTypes;
    DefaultFieldNullability: false;
    Scalars: {
      ID: { Input: string; Output: string };
      DateTime: { Input: Date; Output: Date };
    };
  }>({
    defaultFieldNullability: false,
    plugins: [PrismaPlugin],
    prisma: {
      // A function, so each request uses the client for the current DATABASE_URL (tests change it).
      client: () => db(),
      dmmf: getDatamodel(),
      // Schema descriptions are written by hand here, not copied from schema.prisma comments.
      exposeDescriptions: false,
      filterConnectionTotalCount: true,
      onUnusedQuery: process.env.NODE_ENV === "production" ? null : "warn",
    },
  });
}

export type Builder = ReturnType<typeof createBuilder>;
