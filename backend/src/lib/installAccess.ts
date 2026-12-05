/** Install renders are public only after explicit approval; admins may review any status. */
export function canAccessInstallOutput(status: string | null | undefined, role?: string): boolean {
  return status === "approved" || role === "admin";
}

export function installImageForViewer(
  image: string | null | undefined,
  status: string | null | undefined,
  role?: string,
): string | null {
  return image && canAccessInstallOutput(status, role) ? image : null;
}
