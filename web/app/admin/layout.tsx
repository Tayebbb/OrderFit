"use client";

import Link from "next/link";
import { useCurrentSession } from "@/lib/use-session";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { session, loading } = useCurrentSession();
  if (loading) return <main className="p-6">Loading demo session…</main>;
  if (!session?.is_platform_admin) {
    return <main className="p-6">
      <h1>Demo admin access</h1>
      <p>Choose the admin role from the demo role selector to see these pages.</p>
      <Link className="underline" href={session ? "/overview" : "/auth/signin"}>{session ? "Back to overview" : "Sign in"}</Link>
    </main>;
  }
  return children;
}
