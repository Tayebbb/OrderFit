export interface ServerAuthVerification {
  authenticated: boolean;
  isAdmin: boolean;
  unavailable?: boolean;
  email?: string;
  userId?: string;
}

/** Local demo admin session for the standalone extraction. */
export async function verifyAdminSessionServer(
  _sessionToken?: string | null,
  _csrfToken?: string | null,
): Promise<ServerAuthVerification> {
  return { authenticated: true, isAdmin: true, email: "demo@orderfit.local", userId: "demo-user" };
}
