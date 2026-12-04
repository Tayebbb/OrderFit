import React from "react";
import { verifyAdminSessionServer } from "@/lib/auth-server";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await verifyAdminSessionServer("demo-session", "demo-csrf");
  return <>{children}</>;
}
