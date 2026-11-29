"use client";

import dynamic from "next/dynamic";

export const ReportLocationMap = dynamic(
  () => import("./report-location-map-client").then(module => module.ReportLocationMapClient),
  { ssr: false, loading: () => <p role="status">Loading location map…</p> },
);
