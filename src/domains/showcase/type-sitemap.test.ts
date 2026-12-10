import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/platform/db/testing/test-db";
import { showcaseMetadata } from "./components/showcase-view";
import { parseFilters } from "./filters";
import { searchShowcase, sitemapEntries } from "./service";
import { car, liveStore } from "./testing/fixtures";

vi.mock("@/platform/cloudinary/cloudinary", () => ({ cloudName: () => "x" }));

describe("páginas de tipo no Google (014, TIP-FR-021)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;

  beforeEach(async () => {
    vi.stubEnv("HASH_SECRET", "segredo-de-teste");
    t = await createTestDb();
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await t.close();
  });

  it("[TIP-FR-021] só o tipo com veículo na vitrine entra no sitemap", async () => {
    // Arrange
    const { storeId } = await liveStore(t.db, "loja-a");
    await car(t.db, storeId, { type: "moto", make: "Honda", model: "CG" });

    // Act
    const paths = (await sitemapEntries(t.db, "discovery")).map((e) => e.path);

    // Assert
    expect(paths).toContain("/motos");
    expect(paths).not.toContain("/carros");
    expect(paths).not.toContain("/caminhoes");
  });

  it("[TIP-FR-021] [TIP-NFR-003] tipo sem veículo fica fora do Google; com veículo, canônica do tipo", async () => {
    const { storeId } = await liveStore(t.db, "loja-a");
    await car(t.db, storeId, { type: "moto" });
    const search = (tipo: string) =>
      searchShowcase(t.db, {
        scope: "showcase",
        filters: parseFilters({ tipo }),
      });

    const motos = showcaseMetadata(
      await search("moto"),
      parseFilters({ tipo: "moto" }),
    );
    const vans = showcaseMetadata(
      await search("van"),
      parseFilters({ tipo: "van" }),
    );

    expect(motos.robots).toBeUndefined();
    expect(motos.alternates?.canonical).toContain("/motos");
    expect(vans.robots).toMatchObject({ index: false });
  });
});
