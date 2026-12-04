import type { NextConfig } from "next";

// This extraction is fully standalone and does not proxy to a backend.


const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (web/Dockerfile). Vercel builds with its own adapter.
  ...(process.env.VERCEL ? {} : { output: "standalone" as const }),
  // Request nonces cannot be combined with prerendered HTML/partial prefetch shells.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Nonce-bearing HTML gets its strict script policy from proxy.ts. This baseline also
  // covers static assets; never put a fixed nonce in build-time configuration.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
      ],
    }];
  },
  // The old validate/confirm screens kept order drafts only in this browser and never reached the
  // engine. Orders are saved on the new-order page and confirmed on the order page itself.
  async redirects() {
    return [
      { source: "/deals/new/validate", destination: "/deals/new", permanent: false },
      { source: "/deals/:id/confirm", destination: "/deals/:id", permanent: false },
    ];
  },
};

export default nextConfig;
