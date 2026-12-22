// The token every backend call carries: the shop's admin session, kept by lib/session.
import { readSession } from "./session";

export function getAccessToken(): Promise<string | null> {
  return readSession();
}
