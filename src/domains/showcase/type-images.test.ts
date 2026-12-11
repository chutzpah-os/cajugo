import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { typeImage, VEHICLE_TYPES } from "./vehicle-types";

describe("ilustrações dos tipos", () => {
  it("[TIP-FR-023] cada tipo tem a sua ilustração em public/tipos", () => {
    const missing = VEHICLE_TYPES.filter(
      (t) => !existsSync(path.join(process.cwd(), "public", typeImage(t.slug))),
    ).map((t) => t.slug);

    expect(missing).toEqual([]);
  });
});
