import { describe, expect, it } from "vitest";
import { ARTISAN_INTRO_SESSION_KEY, claimArtisanIntro } from "@/modules/storefront/components/jewellery-hero/hero-visit";

describe("once-per-visit hero introduction", () => {
  it("claims the artisan photograph only once in a browser-tab session", () => {
    const items = new Map<string, string>();
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => { items.set(key, value); },
    };
    expect(claimArtisanIntro(storage)).toBe(true);
    expect(items.get(ARTISAN_INTRO_SESSION_KEY)).toBe("1");
    expect(claimArtisanIntro(storage)).toBe(false);
  });

  it("does not throw if browser session storage is disabled", () => {
    const disabled = {
      getItem: (_key: string): string | null => { throw new Error("security"); },
      setItem: (_key: string, _value: string) => { throw new Error("security"); },
    };
    expect(claimArtisanIntro(disabled)).toBe(true);
    expect(claimArtisanIntro(null)).toBe(true);
  });
});
