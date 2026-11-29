import { readStoredPhotoFraming } from "./photo-framing";

export function lostReportPhotoView(report: { id: string } & Parameters<typeof readStoredPhotoFraming>[0]) {
  return { src: `/lost-pets/reports/${report.id}/photo`, framing: readStoredPhotoFraming(report) };
}
