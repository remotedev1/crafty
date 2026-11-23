export function readVariantSize(options: Readonly<Record<string, string>>): string {
  return Object.entries(options).find(([name]) => name.toLowerCase() === "size")?.[1] ?? "";
}

export function variantOptionsWithSize(options: Readonly<Record<string, string>>, size: string) {
  const otherOptions = Object.fromEntries(Object.entries(options).filter(([name]) => name.toLowerCase() !== "size"));
  return { ...otherOptions, ...(size.trim() ? { Size: size.trim() } : {}) };
}
