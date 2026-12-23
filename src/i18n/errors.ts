import type { Catalog, Params, Translator } from "./core";

/** Shape of errors sent by the Rust core (see `SessionError` in src-tauri/src/session.rs). */
export interface CoreError {
  code: string;
  message: string;
  params?: Params;
}

function isCoreError(error: unknown): error is CoreError {
  return typeof error === "object" && error !== null && typeof (error as CoreError).code === "string";
}

/** Text for any error, translated when the Rust core sent a known code. */
export function describeError<C extends Catalog>(error: unknown, t: Translator<C>): string {
  if (isCoreError(error)) {
    const key = `errors.${error.code}`;
    if (t.has(key)) return t(key as Parameters<Translator<C>>[0], error.params);
    return error.message || error.code;
  }
  if (error instanceof Error) return error.message;
  return String(error);
}
