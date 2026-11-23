/** Public presentation contract populated by the published event database repository. */
export type StallEvent = {
  id: string;
  title: string;
  description: string;
  status: "preview" | "upcoming" | "past" | "cancelled";
  venue?: string;
  city?: string;
  address?: string;
  mapsUrl?: string;
  startsAt?: string;
  endsAt?: string;
  stallNumber?: string;
  images: { src: string; alt: string }[];
};

// Samples are deliberately undated, without invented locations or attendance counts.
export const showcaseEvents: StallEvent[] = [
  {
    id: "preview-artisan-market",
    title: "The Artisan Market",
    description: "Explore delicate handcrafted pieces, discover the stories behind each design and meet the people who make them. Event details will be announced here when confirmed.",
    status: "preview",
    images: [
      { src: "/storefront/kodagu/necklace.webp", alt: "Detailed handcrafted necklace" },
      { src: "/storefront/kodagu/bangles-hero.webp", alt: "Ornate gold bangles" },
      { src: "/storefront/kodagu/ring-hero.webp", alt: "Handcrafted gemstone ring" },
    ],
  },
  {
    id: "preview-studio-edit",
    title: "The Studio Edit",
    description: "A closer look at our favourite earrings and bracelets, thoughtfully arranged for an in-person shopping experience. Venue and date are yet to be confirmed.",
    status: "preview",
    images: [{ src: "/storefront/kodagu/bracelet-hero.webp", alt: "Handcrafted bracelet with detailed goldwork" }],
  },
];

/** Server-backed event appreciation read/write contract. */
export interface EventReactionsRepository {
  get(eventId: string): Promise<{ liked: boolean; count: number | null }>;
  toggle(eventId: string): Promise<{ liked: boolean; count: number | null }>;
}
