export function geocodingOrigin(env: NodeJS.ProcessEnv = process.env) {
  const origin = URL.parse(env.GEOCODING_URL ?? "");
  if (
    !origin || origin.href !== `${origin.origin}/` ||
    (origin.protocol !== "https:" && !(origin.protocol === "http:" && origin.hostname === "127.0.0.1")) ||
    // Only one hosted environment may use the public service's shared quota.
    (origin.hostname.replace(/\.$/, "") === "nominatim.openstreetmap.org" &&
      env.VERCEL_ENV !== "production" &&
      !(env.VERCEL_ENV === "preview" && env.PUBLIC_NOMINATIM_PREVIEW_PILOT === "1"))
  ) return null;
  return origin;
}
