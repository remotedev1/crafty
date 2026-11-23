/** Only removable variants with no stock/reservations and no sales references can be archived by omission. */
export type VariantRemovalDependencies = Readonly<{
  onHand: number;
  reserved: number;
  saleCount: number;
  onlineOrderCount: number;
}>;

export function canRemoveVariant(dependencies: VariantRemovalDependencies): boolean {
  return dependencies.onHand === 0 &&
    dependencies.reserved === 0 &&
    dependencies.saleCount === 0 &&
    dependencies.onlineOrderCount === 0;
}
