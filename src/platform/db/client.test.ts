import { afterEach, describe, expect, it, vi } from "vitest";

describe("banco da aplicação", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("funções com cache usam um pool próprio, separado do da requisição", async () => {
    // Arrange
    vi.stubEnv("DATABASE_URL", "postgres://u:p@127.0.0.1:1/db");
    const { getDb, getCacheDb } = await import("./client");

    // Act
    const app = getDb();
    const cache = getCacheDb();

    // Assert
    expect(cache).not.toBe(app);
    expect(getCacheDb()).toBe(cache);
    expect(getDb()).toBe(app);
    expect(app.$client.options.max).toBe(10);
    expect(cache.$client.options.max).toBe(3);
  });
});
