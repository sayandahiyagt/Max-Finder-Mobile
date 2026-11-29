export const weightRanges = ["Under 10 lbs", "10–25 lbs", "26–50 lbs", "51–75 lbs", "Over 75 lbs", "Unknown"];
export const speciesOptions = ["Dog", "Cat"] as const;

export function readSpecies(value: unknown) {
  return speciesOptions.find(option => option === value);
}
