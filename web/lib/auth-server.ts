export interface ServerAuthVerification {
  authenticated: boolean;
  isAdmin: boolean;
  unavailable?: boolean;
  email?: string;
  userId?: string;
}

/** Local demo admin session for the standalone extraction. */
export async function verifyAdminSessionServer(): Promise<ServerAuthVerification> {
  return { authenticated: true, isAdmin: true, email: "demo@orderfit.local", userId: "demo-user" };
}
