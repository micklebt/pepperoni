type UserRole = "admin" | "ops" | "driver" | "customer";

export const routePermissions: Record<string, UserRole[]> = {
  "/": ["admin", "ops"],
  "/pipeline": ["admin", "ops"],
  "/schedule": ["admin", "ops"],
  "/salespeople": ["admin", "ops"],
  "/forms": ["admin", "ops", "driver", "customer"],
  "/intake-queue": ["admin", "ops"],
  "/templates": ["admin", "ops"],
  "/workflows": ["admin", "ops"],
  "/settings": ["admin"],
  "/login": ["admin", "ops", "driver", "customer"],
};

export const formTabPermissions: Record<string, UserRole[]> = {
  inquiry: ["admin", "ops", "customer"],
  order: ["admin", "ops"],
  delivery: ["admin", "ops", "driver"],
  feedback: ["admin", "ops", "driver"],
};

export const navItemPermissions: Record<string, UserRole[]> = {
  "/": ["admin", "ops"],
  "/schedule": ["admin", "ops"],
  "/salespeople": ["admin", "ops"],
  "/forms": ["admin", "ops", "driver", "customer"],
  "/intake-queue": ["admin", "ops"],
  "/templates": ["admin", "ops"],
  "/workflows": ["admin", "ops"],
  "/settings": ["admin"],
};

function normalizePath(path: string): string {
  let normalized = path.split("?")[0].split("#")[0];
  if (normalized !== "/" && normalized.endsWith("/")) {
    normalized = normalized.slice(0, -1);
  }
  return normalized;
}

export function hasRouteAccess(role: UserRole | null, path: string): boolean {
  if (!role) return false;
  const normalizedPath = normalizePath(path);
  const allowedRoles = routePermissions[normalizedPath];
  if (!allowedRoles) return role === "admin";
  return allowedRoles.includes(role);
}

export function hasFormTabAccess(role: UserRole | null, tabId: string): boolean {
  if (!role) return false;
  const allowedRoles = formTabPermissions[tabId];
  if (!allowedRoles) return role === "admin";
  return allowedRoles.includes(role);
}

export function canSeeNavItem(role: UserRole | null, path: string): boolean {
  if (!role) return false;
  const allowedRoles = navItemPermissions[path];
  if (!allowedRoles) return role === "admin";
  return allowedRoles.includes(role);
}
