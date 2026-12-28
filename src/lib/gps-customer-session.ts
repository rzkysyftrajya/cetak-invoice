import { useCallback, useEffect, useState } from "react";

import { getGpsCustomerSession } from "./gps.functions";
import type { GpsPublicSession } from "./gps";

export type GpsCustomerSessionLookup =
  | { status: "loading"; session: null }
  | { status: "error"; session: null }
  | { status: "invalid"; session: null }
  | { status: "ready"; session: GpsPublicSession };

export function useGpsCustomerSession(token: string) {
  const [lookup, setLookup] = useState<GpsCustomerSessionLookup>({
    status: "loading",
    session: null,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLookup({ status: "loading", session: null });
    void getGpsCustomerSession({ data: { token } })
      .then((session) => {
        if (!active) return;
        setLookup(session ? { status: "ready", session } : { status: "invalid", session: null });
      })
      .catch(() => {
        if (active) setLookup({ status: "error", session: null });
      });
    return () => {
      active = false;
    };
  }, [attempt, token]);

  const retry = useCallback(() => {
    setLookup({ status: "loading", session: null });
    setAttempt((currentAttempt) => currentAttempt + 1);
  }, []);

  const updateSession = useCallback((session: GpsPublicSession | null) => {
    setLookup(session ? { status: "ready", session } : { status: "invalid", session: null });
  }, []);

  return { lookup, retry, updateSession };
}
