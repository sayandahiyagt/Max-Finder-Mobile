"use client";

import dynamic from "next/dynamic";

export const CommunityMap = dynamic(
  () => import("./explore-map").then(module => module.ExploreMap),
  { ssr: false, loading: () => <p role="status">Loading community map…</p> },
);
