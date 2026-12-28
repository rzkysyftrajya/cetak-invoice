import { describe, expect, it } from "vitest";

import { getGoogleMapsDirectionsUrl } from "./gps-map";

describe("Google Maps GPS navigation URL", () => {
  it("uses the supplied latitude and longitude as the destination", () => {
    expect(getGoogleMapsDirectionsUrl({ latitude: 3.59, longitude: 98.67 })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=3.59,98.67",
    );
  });

  it.each([
    null,
    { latitude: Number.NaN, longitude: 98.67 },
    { latitude: 91, longitude: 98.67 },
    { latitude: 3.59, longitude: -181 },
  ])("does not create a URL for invalid coordinates %#", (coordinates) => {
    expect(getGoogleMapsDirectionsUrl(coordinates)).toBeNull();
  });
});
