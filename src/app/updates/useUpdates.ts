import { createContext, useContext, useSyncExternalStore } from "react";

import type { UpdateService, UpdateState } from "./service";

export const UpdatesContext = createContext<UpdateService | null>(null);

/** The update service, or null outside a provider. */
export function useUpdateService(): UpdateService | null {
  return useContext(UpdatesContext);
}

const idle: UpdateState = {
  status: "idle",
  version: null,
  notes: "",
  percent: null,
  failed: null,
  detail: "",
  dialogOpen: false,
  autoChecks: true,
};

export function useUpdateState(service: UpdateService | null): UpdateState {
  return useSyncExternalStore(
    (listener) => (service ? service.subscribe(listener) : () => undefined),
    () => (service ? service.getState() : idle),
  );
}
