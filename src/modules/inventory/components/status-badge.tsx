export function InventoryStatusBadge({ status }: Readonly<{ status: "OUT" | "LOW" | "HEALTHY" }>) {
  const className =
    status === "OUT"
      ? "bg-danger-soft text-danger"
      : status === "LOW"
        ? "bg-warning-soft text-warning"
        : "bg-success-soft text-success";
  return (
    <span className={`rounded-full px-2.5 py-1 text-[0.7rem] font-bold ${className}`}>
      {status === "OUT" ? "Out of stock" : status === "LOW" ? "Low stock" : "Healthy"}
    </span>
  );
}
