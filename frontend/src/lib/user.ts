export function getInitials(firstName?: string | null, lastName?: string | null, fullName?: string | null, email?: string | null): string {
  const first = firstName?.trim();
  const last = lastName?.trim();
  if (first && last) return `${first[0]}${last[0]}`.toUpperCase();

  const name = fullName?.trim().replace(/\s+/g, " ") ?? "";
  const parts = name.split(" ").filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  const emailName = email?.trim().split("@")[0] ?? "";
  return emailName ? emailName.slice(0, 2).toUpperCase() : "";
}

export const getUserInitials = getInitials;
