import { readEnvironment } from "./src/lib/environment.ts";

export default function nextConfig() {
  // Next loads .env files before calling its config function.
  readEnvironment();
  return { experimental: { serverActions: { bodySizeLimit: 4_300_000 } } };
}
