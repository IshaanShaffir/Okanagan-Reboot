export function safeNextPath(
  next: string | null | undefined,
  origin: string
): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return "/";
  }

  try {
    const base = new URL(origin);
    const resolved = new URL(next, base);

    if (resolved.origin !== base.origin) {
      return "/";
    }

    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return "/";
  }
}
