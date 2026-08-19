export type PublishabilityShape = Readonly<{
  primaryCategoryId: string | null | undefined;
  shortDescription: string | null | undefined;
  hasCoverMedia: boolean;
}>;

export function missingPublishabilityFields(input: PublishabilityShape): readonly string[] {
  const missing: string[] = [];
  if (!input.primaryCategoryId) missing.push("primaryCategoryId");
  if (!input.shortDescription) missing.push("shortDescription");
  if (!input.hasCoverMedia) missing.push("media");
  return missing;
}

export function isPublishableShape(input: PublishabilityShape): boolean {
  return missingPublishabilityFields(input).length === 0;
}
