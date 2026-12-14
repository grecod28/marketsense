import path from "node:path";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Emit a self-contained server bundle for Docker deployments.
  // https://nextjs.org/docs/app/api-reference/config/next-config-js/output
  output: "standalone",
  // Include workspace packages (e.g. @repo/ui) in the traced output.
  outputFileTracingRoot: path.join(import.meta.dirname, "../../"),
};

export default nextConfig;
