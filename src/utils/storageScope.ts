let activeUserId: string | null = null;

/**
 * Binds client-side telemetry storage to the authenticated user's unique user_id.
 * Passing null clears the scope so unauthenticated views never read or write user data.
 */
export function setActiveStorageUser(userId: string | null): void {
  activeUserId = userId && userId.trim().length > 0 ? userId.trim() : null;
}

export function getActiveStorageUser(): string | null {
  return activeUserId;
}

/**
 * Returns a strictly user-scoped storage key, or null when no user is authenticated.
 * Never falls back to global un-scoped keys so data cannot leak across accounts.
 */
export function getScopedKey(baseKey: string): string | null {
  if (!activeUserId) return null;
  return `${baseKey}_user_${activeUserId}`;
}
