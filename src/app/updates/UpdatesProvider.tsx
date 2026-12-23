import { useEffect, useMemo, type ReactNode } from "react";

import { createTauriBackend } from "./backend";
import { createUpdateService, type UpdateService } from "./service";
import { UpdateDialog } from "./UpdateDialog";
import { UpdateNotice } from "./UpdateNotice";
import { UpdatesContext } from "./useUpdates";

interface Props {
  /** Asks about unsaved changes; true when it is fine to restart. */
  confirmDiscard(): Promise<boolean>;
  /** Replaces the real service, for tests. */
  service?: UpdateService;
  children: ReactNode;
}

/** Runs the update schedule and shows the update dialog and notices. */
export function UpdatesProvider({ confirmDiscard, service: provided, children }: Props) {
  const service = useMemo(() => provided ?? createUpdateService({ backend: createTauriBackend() }), [provided]);
  useEffect(() => {
    service.start();
    return () => service.stop();
  }, [service]);
  return (
    <UpdatesContext.Provider value={service}>
      {children}
      <UpdateDialog confirmDiscard={confirmDiscard} />
      <UpdateNotice />
    </UpdatesContext.Provider>
  );
}
