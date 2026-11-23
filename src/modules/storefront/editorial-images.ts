/**
 * Curated Unsplash editorial photographs for otherwise empty jewellery imagery.
 * These are illustrative photographs, not photographs of Crafty products/events.
 * Configured product, category and collection photos always take precedence.
 *
 * Source: https://unsplash.com (photo IDs intentionally kept explicit).
 */
export const EDITORIAL_IMAGES = {
  earrings: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=1200&q=82",
  necklaces: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=1200&q=82",
  rings: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=1200&q=82",
  bracelets: "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=1200&q=82",
  occasion: "https://images.unsplash.com/photo-1611085583191-a3b181a88401?auto=format&fit=crop&w=1600&q=82",
  everyday: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=1600&q=82",
} as const;

/** Match the actual jewellery family rather than assigning the same placeholder everywhere. */
export function jewelleryEditorialImage(name: string): string {
  const search = name.toLowerCase();
  if (/bangle|bracelet|cuff|armlet/.test(search)) return EDITORIAL_IMAGES.bracelets;
  if (/ring|band|solitaire/.test(search)) return EDITORIAL_IMAGES.rings;
  if (/necklace|pendant|chain|choker|mangalsutra/.test(search)) return EDITORIAL_IMAGES.necklaces;
  if (/earring|stud|drop|jhumka|hoop/.test(search)) return EDITORIAL_IMAGES.earrings;
  if (/wedding|bridal|ceremony|festival|occasion|heirloom/.test(search)) return EDITORIAL_IMAGES.occasion;
  return EDITORIAL_IMAGES.everyday;
}

export function collectionEditorialImage(name: string): string {
  return /ceremony|wedding|bridal|occasion|festival|heirloom|celebrat/i.test(name)
    ? EDITORIAL_IMAGES.occasion
    : EDITORIAL_IMAGES.everyday;
}
