import type { MasterDataRecord } from "@/modules/master-data/types";

export function MasterDataRecordPreview({ record }: Readonly<{ record: MasterDataRecord }>) {
  if (record.kind === "collection") {
    return record.imageUrl ? (
      // ImageKit endpoints may be configured after build time.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={record.imageUrl} alt={record.imageAlt ?? ""} className="size-full object-cover" />
    ) : (
      <span>{record.name.slice(0, 1).toUpperCase()}</span>
    );
  }
  if (record.kind === "color") {
    return (
      <span
        className="size-8 rounded-full border shadow-sm"
        style={{
          background: record.secondaryHexCode
            ? `linear-gradient(135deg, ${record.hexCode} 50%, ${record.secondaryHexCode} 50%)`
            : (record.hexCode ?? "transparent"),
        }}
      />
    );
  }
  if (record.kind === "tag") {
    return (
      <span
        className="rounded-full px-2 py-1 text-[0.65rem] font-bold text-white"
        style={{ backgroundColor: record.displayColor ?? "#6F625C" }}
      >
        #{record.name}
      </span>
    );
  }
  if (record.kind === "label") {
    return (
      <span
        className="rounded-full px-2 py-1 text-[0.65rem] font-bold"
        style={{
          backgroundColor: record.backgroundColor ?? "#7F3653",
          color: record.textColor ?? "#FFFFFF",
        }}
      >
        {record.badgeText}
      </span>
    );
  }
  return <span>{record.name.slice(0, 1).toUpperCase()}</span>;
}
