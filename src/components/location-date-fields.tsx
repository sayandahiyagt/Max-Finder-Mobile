"use client";

import dynamic from "next/dynamic";

export const LocationDateFields = dynamic(
  () => import("./location-date-inputs").then(module => module.LocationDateInputs),
  { ssr: false, loading: () => <p role="status">Loading date and location…</p> },
);
