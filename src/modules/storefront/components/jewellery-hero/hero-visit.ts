/** An introductory artisan photograph is claimed once for each browser-tab visit. */
export const ARTISAN_INTRO_SESSION_KEY = "crafty:artisan-intro-seen:v1";

export function claimArtisanIntro(storage: Pick<Storage, "getItem" | "setItem"> | null): boolean {
  if (!storage) return true; // Browsers with blocked storage still work.
  try {
    if (storage.getItem(ARTISAN_INTRO_SESSION_KEY) === "1") return false;
    storage.setItem(ARTISAN_INTRO_SESSION_KEY, "1");
    return true;
  } catch {
    return true;
  }
}
