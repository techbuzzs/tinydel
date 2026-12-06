export function publicTrainNumber(value: unknown) {
  if (typeof value !== "string") return;
  const number = value.trim();
  if (/^[0-9]{5}$/.test(number) && number !== "00000") return number;
}

export function erailTrainUrl(value: unknown) {
  const number = publicTrainNumber(value);
  if (number) return "https://erail.in/train-running-status/" + number;
}
// Northern Railway identifies 64433 as the Ghaziabad–New Delhi EMU.
// https://nr.indianrailways.gov.in/documents/press-release/preview/1412
export const mappedRailTrain = {
  routeName: "Train 64433: Ghaziabad-New Delhi Local",
  number: "64433",
} as const;


export function erailRouteUrl(value: unknown) {
  const number = publicTrainNumber(value);
  if (number) return "https://erail.in/train-enquiry/" + number;
}
