import Link from "next/link";
import type { ReactNode } from "react";

type IconName =
  | "overview" | "orders" | "heart" | "requests" | "reviews" | "security"
  | "arrow" | "chevron" | "shield" | "lock" | "device" | "package"
  | "sparkle" | "mail" | "clock" | "receipt" | "check" | "back" | "shop";

export function AccountIcon({ name, className = "" }: Readonly<{ name: IconName; className?: string }>) {
  const common = { className, viewBox: "0 0 24 24", width: 20, height: 20, fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  switch (name) {
    case "overview": return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>;
    case "orders": case "package": return <svg {...common}><path d="m3 7 9-4 9 4v10l-9 4-9-4V7Z"/><path d="m3 7 9 4 9-4M12 11v10M7.5 5l9 4"/></svg>;
    case "heart": return <svg {...common}><path d="M20.3 5.7a5.3 5.3 0 0 0-7.5 0L12 6.5l-.8-.8a5.3 5.3 0 0 0-7.5 7.5L12 21l8.3-7.8a5.3 5.3 0 0 0 0-7.5Z"/></svg>;
    case "requests": return <svg {...common}><path d="M4 5h16v12H9l-5 4V5Z"/><path d="M8 9h8M8 13h5"/></svg>;
    case "reviews": return <svg {...common}><path d="m12 2 3 6.3 7 .9-5.1 4.9 1.3 7L12 17.8l-6.2 3.3 1.3-7L2 9.2l7-.9L12 2Z"/></svg>;
    case "security": case "shield": return <svg {...common}><path d="M12 2 4 5v6c0 5 3.4 8.6 8 11 4.6-2.4 8-6 8-11V5l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg>;
    case "arrow": return <svg {...common}><path d="M4 12h16m-7-7 7 7-7 7"/></svg>;
    case "chevron": return <svg {...common}><path d="m9 5 7 7-7 7"/></svg>;
    case "back": return <svg {...common}><path d="M20 12H4m7 7-7-7 7-7"/></svg>;
    case "lock": return <svg {...common}><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>;
    case "device": return <svg {...common}><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/></svg>;
    case "sparkle": return <svg {...common}><path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2Z"/></svg>;
    case "mail": return <svg {...common}><rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>;
    case "clock": return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>;
    case "receipt": return <svg {...common}><path d="M5 2h14v20l-3-2-4 2-4-2-3 2V2Z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>;
    case "check": return <svg {...common}><path d="m4 12 5 5L20 6"/></svg>;
    case "shop": return <svg {...common}><path d="M4 10v11h16V10M3 3h18l1 7H2l1-7ZM9 21v-8h6v8"/></svg>;
  }
}

export function AccountPageHeading({ eyebrow, title, description, action }: Readonly<{
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}>) {
  return (
    <header className="account-page-heading">
      <div className="account-page-heading-copy">
        <p className="account-eyebrow"><span aria-hidden="true" />{eyebrow}</p>
        <h1>{title}</h1>
        <p className="account-lead">{description}</p>
      </div>
      {action ? <div className="account-page-heading-action">{action}</div> : null}
    </header>
  );
}

export function AccountEmptyState({ icon, title, description, href, action }: Readonly<{
  icon: IconName;
  title: string;
  description: string;
  href: string;
  action: string;
}>) {
  return (
    <div className="account-empty">
      <div className="account-empty-icon"><AccountIcon name={icon} /></div>
      <span className="account-overline">YOUR STORY STARTS HERE</span>
      <h2>{title}</h2>
      <p>{description}</p>
      <Link href={href} className="account-button account-button-primary">{action}<AccountIcon name="arrow" /></Link>
    </div>
  );
}

export function AccountBackLink({ href, children }: Readonly<{ href: string; children: ReactNode }>) {
  return <Link href={href} className="account-back-link"><AccountIcon name="back" />{children}</Link>;
}
