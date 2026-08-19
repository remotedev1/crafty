import {
  POLICY_REGISTRY,
  evaluateAccessRule,
  type AccessRule,
  type AuthorizationSubject,
} from "@/modules/auth/authorization/policy-registry";

export type RoutePolicy = AccessRule & Readonly<{ pattern: string }>;

export const PROTECTED_PREFIXES = ["/account", "/admin"] as const;

export const ROUTE_POLICIES: readonly RoutePolicy[] = Object.entries(POLICY_REGISTRY.routes).map(
  ([pattern, rule]) => ({ pattern, ...rule }),
);

function routeSegments(pathname: string) {
  const normalized = pathname.split("?")[0]?.replace(/\/+$/, "") || "/";
  return normalized.split("/").filter(Boolean);
}

function isDynamicSegment(segment: string) {
  return /^\[[^/]+\]$/.test(segment);
}

function isCatchAllSegment(segment: string) {
  return /^\[\.\.\.[^/]+\]$/.test(segment);
}

export function matchesRoutePattern(pattern: string, pathname: string): boolean {
  const patternParts = routeSegments(pattern);
  const pathParts = routeSegments(pathname);

  // Catch-all page files are registered so physical-page integrity checks can
  // verify their local guard, but they must never authorize arbitrary unknown
  // protected routes. Runtime unknown /admin/** paths therefore still fail closed.
  if (patternParts.some(isCatchAllSegment)) {
    return patternParts.length === pathParts.length &&
      patternParts.every((part, index) => part === pathParts[index]);
  }

  if (patternParts.length !== pathParts.length) return false;

  return patternParts.every(
    (part, index) => isDynamicSegment(part) || part === pathParts[index],
  );
}

function policySpecificity(policy: RoutePolicy): number {
  return routeSegments(policy.pattern).reduce(
    (score, segment) => score + (isDynamicSegment(segment) ? 1 : 10),
    0,
  );
}

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** Select the most-specific registered exact/dynamic policy for a route. */
export function findRoutePolicy(pathname: string): RoutePolicy | undefined {
  return [...ROUTE_POLICIES]
    .sort((a, b) => policySpecificity(b) - policySpecificity(a))
    .find((policy) => matchesRoutePattern(policy.pattern, pathname));
}

/**
 * Protected namespaces fail closed. Every rendered protected page must match
 * a canonical route pattern; an unknown `/admin/**` or `/account/**` path is denied.
 */
export function authorizePath(
  pathname: string,
  subject: AuthorizationSubject | null | undefined,
): boolean {
  if (!isProtectedPath(pathname)) return true;

  const policy = findRoutePolicy(pathname);
  if (!policy) return false;

  return evaluateAccessRule(subject, policy);
}
