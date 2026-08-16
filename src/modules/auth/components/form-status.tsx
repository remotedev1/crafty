type FormStatusProps = Readonly<{
  id?: string;
  message: string | null;
  tone?: "error" | "success" | "info";
}>;

export function FormStatus({ id, message, tone = "error" }: FormStatusProps) {
  if (!message) {
    return null;
  }

  const className =
    tone === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : tone === "info"
        ? "border-blue-200 bg-blue-50 text-blue-800"
        : "border-red-200 bg-red-50 text-red-800";

  return (
    <p
      id={id}
      role={tone === "error" ? "alert" : "status"}
      aria-live={tone === "error" ? "assertive" : "polite"}
      className={`rounded-xl border px-3 py-2 text-sm ${className}`}
    >
      {message}
    </p>
  );
}
