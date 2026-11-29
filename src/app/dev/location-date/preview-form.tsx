"use client";

import { useState } from "react";
import { LocationDateFields } from "../../../components/location-date-fields";

export function PreviewForm() {
  const [values, setValues] = useState<Record<string, FormDataEntryValue> | null>(null);
  const [fieldsReady, setFieldsReady] = useState(false);

  return (
    <form className="stacked-form" onSubmit={event => {
      event.preventDefault();
      if (fieldsReady) setValues(Object.fromEntries(new FormData(event.currentTarget)));
    }}>
      <LocationDateFields dateName="spottedAt" dateLabel="Date and time spotted" onReady={setFieldsReady} />
      <button type="submit" disabled={!fieldsReady}>Show form values</button>
      {values && <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{JSON.stringify(values, null, 2)}</pre>}
    </form>
  );
}
