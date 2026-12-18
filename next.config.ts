import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build autocontenido para la imagen Docker (node server.js).
  output: "standalone",
  // Sin Cache Components: es un sistema interno donde toda pantalla depende
  // de la sesión y los permisos deben aplicarse al instante. Todo se
  // renderiza por request con datos frescos.
  poweredByHeader: false,
  // pdf.js se carga tal cual desde node_modules (no se empaqueta).
  serverExternalPackages: ["pdfjs-dist"],
  // Capturas de la ayuda: se leen del disco en runtime (ver /ayuda/img).
  outputFileTracingIncludes: { "/ayuda/img/\\[archivo\\]": ["./content/ayuda/img/*.webp"] },
  experimental: {
    // Subida de extractos PDF por server action (default: 1 MB).
    serverActions: { bodySizeLimit: "15mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
