"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccountIcon } from "./account-ui";

const links = [
  { href: "/account", text: "Overview", icon: "overview" },
  { href: "/account/orders", text: "My orders", icon: "orders" },
  { href: "/wishlist", text: "Saved pieces", icon: "heart" },
  { href: "/account/requests", text: "My requests", icon: "requests" },
  { href: "/account/reviews", text: "My reviews", icon: "reviews" },
  { href: "/account/security", text: "Security", icon: "security" },
] as const;

export function AccountNavigation() {
  const pathname = usePathname();
  return (
    <nav aria-label="Account sections" className="account-navigation">
      {links.map((link) => {
        const active = link.href === "/account" ? pathname === "/account" : pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className={`account-nav-link${active ? " is-active" : ""}`}>
            <AccountIcon name={link.icon} />
            <span>{link.text}</span>
            <AccountIcon name="chevron" className="account-nav-chevron" />
          </Link>
        );
      })}
    </nav>
  );
}
