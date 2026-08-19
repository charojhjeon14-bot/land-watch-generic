import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE_NAME = "land_watch_session";

function getSecret(): string {
  return `${process.env.APP_PASSWORD ?? ""}::land-watch-session`;
}

export function createSessionValue(): string {
  return createHmac("sha256", getSecret()).update("authenticated").digest("hex");
}

export function isValidSession(value: string | undefined): boolean {
  if (!value) return false;
  const expected = createSessionValue();
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function checkPassword(input: string): boolean {
  return Boolean(process.env.APP_PASSWORD) && input === process.env.APP_PASSWORD;
}
