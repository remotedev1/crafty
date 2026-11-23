import type { AdminNavigationGroup } from "@/config/admin-navigation";

export type AdminSearchItem = AdminNavigationGroup["items"][number] & { group: string };

function normalized(value: string): string {
  return value.toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim();
}

/** All query terms may match across title, category, description, or aliases. */
export function searchAdminNavigation(items: readonly AdminSearchItem[], query: string): AdminSearchItem[] {
  const terms = normalized(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return [...items];

  return items
    .map((item) => {
      const title = normalized(item.title);
      const aliases = normalized((item.keywords ?? []).join(" "));
      const description = normalized(`${item.group} ${item.description}`);
      const combined = `${title} ${aliases} ${description}`;
      if (!terms.every((term) => combined.includes(term))) return null;
      const score = terms.reduce((total, term) => {
        if (title === term) return total + 120;
        if (title.startsWith(term)) return total + 70;
        if (title.includes(term)) return total + 45;
        if (aliases.includes(term)) return total + 24;
        return total + 10;
      }, 0);
      return { item, score };
    })
    .filter((entry): entry is { item: AdminSearchItem; score: number } => entry !== null)
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
    .map((entry) => entry.item);
}
