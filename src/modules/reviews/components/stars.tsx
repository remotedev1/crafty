export function ReviewStars({
  rating,
  label,
  className = "",
}: Readonly<{ rating: number; label?: string; className?: string }>) {
  const rounded = Math.round(rating);
  return (
    <span
      className={`inline-flex items-center gap-0.5 ${className}`}
      aria-label={label ?? `${rating} out of 5 stars`}
      title={label ?? `${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <span
          key={star}
          aria-hidden="true"
          className={star <= rounded ? "text-foreground" : "text-muted-foreground/30"}
        >
          ★
        </span>
      ))}
    </span>
  );
}
