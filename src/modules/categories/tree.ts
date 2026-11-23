import type { CategoryOption, CategoryTreeNode } from "@/modules/categories/types";

type FlatCategory = Omit<CategoryTreeNode, "children">;
type MutableCategoryNode = FlatCategory & { children: MutableCategoryNode[] };

export function buildCategoryTree(
  categories: readonly FlatCategory[],
): readonly CategoryTreeNode[] {
  const nodes = new Map<string, MutableCategoryNode>();

  for (const category of categories) {
    nodes.set(category.id, { ...category, children: [] });
  }

  const roots: MutableCategoryNode[] = [];

  for (const category of categories) {
    const node = nodes.get(category.id);
    if (!node) continue;

    const parent = category.parentId ? nodes.get(category.parentId) : undefined;
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortNodes = (items: MutableCategoryNode[]) => {
    items.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    for (const item of items) sortNodes(item.children);
  };

  sortNodes(roots);
  return roots;
}

export function flattenCategoryOptions(
  categories: readonly Pick<CategoryTreeNode, "id" | "name" | "path" | "depth" | "children">[],
): readonly CategoryOption[] {
  const options: CategoryOption[] = [];

  const visit = (
    nodes: readonly Pick<CategoryTreeNode, "id" | "name" | "path" | "depth" | "children">[],
  ) => {
    for (const node of nodes) {
      options.push({ id: node.id, name: node.name, path: node.path, depth: node.depth });
      visit(node.children);
    }
  };

  visit(categories);
  return options;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function categoryMatchesQuery(category: FlatCategory, normalized: string): boolean {
  if (!normalized) return true;
  const haystack =
    `${category.name} ${category.slug} ${category.path} ${category.description ?? ""}`.toLowerCase();
  return new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalized)}`).test(haystack);
}

export function collectMatchingCategoryIds(
  categories: readonly FlatCategory[],
  query: string,
  status?: CategoryTreeNode["status"],
): ReadonlySet<string> {
  const normalized = query.trim().toLowerCase();
  if (!normalized && !status) return new Set(categories.map((category) => category.id));

  const byId = new Map(categories.map((category) => [category.id, category]));
  const included = new Set<string>();

  for (const category of categories) {
    const matchesQuery = categoryMatchesQuery(category, normalized);
    const matchesStatus = !status || category.status === status;
    if (!matchesQuery || !matchesStatus) continue;

    let current: FlatCategory | undefined = category;
    while (current) {
      included.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
  }

  return included;
}
