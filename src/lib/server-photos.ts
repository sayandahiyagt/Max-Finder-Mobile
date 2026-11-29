import "server-only";

import { createClient } from "@supabase/supabase-js";
import { readEnvironment, readStorageKey } from "./environment";

export function serverPhotos(bucket: "lost-pet-images" | "spotting-images") {
  const { supabase } = readEnvironment();
  const key = readStorageKey();
  return createClient(supabase.url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  }).storage.from(bucket);
}
