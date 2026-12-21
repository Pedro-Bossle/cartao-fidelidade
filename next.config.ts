import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // a câmera é usada pelo leitor de QR do painel
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
];

const nextConfig: NextConfig = {
  // o banco local carrega arquivos .wasm e .sql em tempo de execução
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: {
    "/**": ["./supabase/migrations/*.sql", "./src/lib/db/local-shim.sql"],
  },
  agentRules: false,
  experimental: { agentUpgrade: false },
  // o selo do Next cobria os botões na demonstração
  devIndicators: false,
  // permite abrir pelo celular na mesma rede durante o `npm run dev`
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  poweredByHeader: false,
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
