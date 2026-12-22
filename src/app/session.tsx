import { createContext, useContext } from "react";

/** The open document, as block node views need it. */
export interface SessionInfo {
  sessionId: number;
  readOnly: boolean;
  /** Call after changing data the editor does not track, such as a canvas. */
  markDirty(): void;
}

export const SessionContext = createContext<SessionInfo | null>(null);

export function useSession(): SessionInfo {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useSession must be used inside a SessionContext provider");
  }
  return session;
}
