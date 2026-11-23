import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./auth-experience.css";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AuthenticationLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
