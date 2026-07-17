import type { AnalyticsSummary } from "@/modules/analytics/types";

export function AnalyticsTrendChart({ daily }: Readonly<{ daily: AnalyticsSummary["daily"] }>) {
  const width = 900;
  const height = 240;
  const padding = 24;
  const maximum = Math.max(1, ...daily.map((item) => item.pageViews));
  const points = daily.map((item, index) => {
    const x =
      daily.length <= 1
        ? width / 2
        : padding + (index / (daily.length - 1)) * (width - padding * 2);
    const y = height - padding - (item.pageViews / maximum) * (height - padding * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <div>
      <div className="overflow-hidden rounded-2xl border bg-surface-muted/40 p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Daily storefront page views"
          className="h-56 w-full"
        >
          {[0.25, 0.5, 0.75].map((position) => (
            <line
              key={position}
              x1={padding}
              x2={width - padding}
              y1={padding + position * (height - padding * 2)}
              y2={padding + position * (height - padding * 2)}
              className="stroke-border"
              strokeWidth="1"
            />
          ))}
          {points.length > 1 ? (
            <polyline
              points={points.join(" ")}
              fill="none"
              className="stroke-primary"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {points.map((point, index) => {
            const [cx, cy] = point.split(",");
            return (
              <circle key={`${point}-${index}`} cx={cx} cy={cy} r="4" className="fill-primary" />
            );
          })}
        </svg>
      </div>
      <div className="mt-3 flex justify-between text-xs text-muted-foreground">
        <span>{daily[0]?.date ?? "—"}</span>
        <span>Peak {maximum.toLocaleString("en-IN")} views</span>
        <span>{daily.at(-1)?.date ?? "—"}</span>
      </div>
    </div>
  );
}
