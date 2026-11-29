"use client";

import { useState } from "react";
import { formatLocalDateTime, localTimezoneOffset } from "../lib/local-date-time";

export function LocalDateTimeField({ name, label, initialDateTime }: {
  name: string;
  label: string;
  initialDateTime?: string;
}) {
  const [date, setDate] = useState(() => {
    const date = initialDateTime ? new Date(initialDateTime) : new Date();
    return { value: formatLocalDateTime(date), timezoneOffset: String(date.getTimezoneOffset()) };
  });
  return (
    <>
      <label>
        {label}
        <input name={name} type="datetime-local" required value={date.value} onChange={event => {
          const value = event.target.value;
          const timezoneOffset = localTimezoneOffset(value);
          event.target.setCustomValidity(value && !timezoneOffset ? "Choose a time that exists in your time zone." : "");
          setDate({ value, timezoneOffset });
        }} />
      </label>
      <input type="hidden" name={`${name}TimezoneOffset`} value={date.timezoneOffset} />
    </>
  );
}
