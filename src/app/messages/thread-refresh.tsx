"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useTransition } from "react";
import { watchThreadRefresh } from "./watch-thread-refresh";

export function ThreadRefresh() {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const refresh = useEffectEvent(() => {
    if (!refreshing) startRefresh(() => router.refresh());
  });

  useEffect(() => watchThreadRefresh(() => refresh()), []);

  return null;
}
