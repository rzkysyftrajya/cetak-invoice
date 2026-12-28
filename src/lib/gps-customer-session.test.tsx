import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getGpsCustomerSession } from "./gps.functions";
import { useGpsCustomerSession } from "./gps-customer-session";
import type { GpsPublicSession } from "./gps";

vi.mock("./gps.functions", () => ({
  getGpsCustomerSession: vi.fn(),
}));

const activeSession: GpsPublicSession = {
  id: "session-id",
  customer_name: "Customer",
  vehicle_label: "Vehicle",
  start_at: "2026-12-29T00:00:00.000Z",
  end_at: null,
  status: "active",
  consent_at: "2026-12-29T00:00:00.000Z",
};

describe("customer GPS link lookup", () => {
  const lookup = vi.mocked(getGpsCustomerSession);

  beforeEach(() => {
    lookup.mockReset();
  });

  it("returns a session when the server function succeeds with a session", async () => {
    lookup.mockResolvedValue(activeSession);
    const { result } = renderHook(() => useGpsCustomerSession("redacted-test-token"));

    await waitFor(() => expect(result.current.lookup.status).toBe("ready"));
    expect(result.current.lookup).toEqual({ status: "ready", session: activeSession });
  });

  it("classifies a successful null response as an invalid or unavailable link", async () => {
    lookup.mockResolvedValue(null);
    const { result } = renderHook(() => useGpsCustomerSession("redacted-test-token"));

    await waitFor(() => expect(result.current.lookup.status).toBe("invalid"));
  });

  it("classifies a server function error separately from an invalid link", async () => {
    lookup.mockRejectedValue(new Error("sensitive backend detail"));
    const { result } = renderHook(() => useGpsCustomerSession("redacted-test-token"));

    await waitFor(() => expect(result.current.lookup.status).toBe("error"));
    expect(result.current.lookup).toEqual({ status: "error", session: null });
  });

  it("retries the server function after a lookup error", async () => {
    lookup
      .mockRejectedValueOnce(new Error("backend unavailable"))
      .mockResolvedValueOnce(activeSession);
    const { result } = renderHook(() => useGpsCustomerSession("redacted-test-token"));

    await waitFor(() => expect(result.current.lookup.status).toBe("error"));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.lookup.status).toBe("ready"));

    expect(lookup).toHaveBeenCalledTimes(2);
  });

  it("does not expose backend error details in the lookup result", async () => {
    lookup.mockRejectedValue(new Error("secret service configuration"));
    const { result } = renderHook(() => useGpsCustomerSession("redacted-test-token"));

    await waitFor(() => expect(result.current.lookup.status).toBe("error"));
    expect(result.current.lookup).not.toHaveProperty("message");
    expect(result.current.lookup.status).not.toBe("invalid");
  });
});
