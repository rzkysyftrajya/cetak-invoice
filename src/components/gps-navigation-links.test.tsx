import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { GpsNavigationLinks } from "./gps-navigation-links";

describe("GPS Google Maps actions", () => {
  it("opens the latest location in Google Maps from both actions", () => {
    render(<GpsNavigationLinks coordinates={{ latitude: 3.59, longitude: 98.67 }} />);

    for (const label of ["Lihat di Google Maps", "Navigasi ke lokasi"]) {
      const link = screen.getByRole("link", { name: label });
      expect(link).toHaveAttribute(
        "href",
        "https://www.google.com/maps/dir/?api=1&destination=3.59,98.67",
      );
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("does not render navigation actions without valid coordinates", () => {
    render(<GpsNavigationLinks coordinates={null} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
