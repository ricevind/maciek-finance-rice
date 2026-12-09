const RELOAD_GUARD_KEY = "maciek-finance-rice:access-reload-at";
// A reload that still lands on an expired session (e.g. a misconfigured Access app) must not loop.
const RELOAD_GUARD_MS = 30_000;

// Access answers an expired session with a redirect to its login page on another origin;
// following it from fetch only ends in a CORS failure.
const isAccessSessionExpired = (response: Response) =>
  response.type === "opaqueredirect" || response.status === 401;

export const reloadThroughAccess = () => {
  try {
    const lastReloadAt = Number(sessionStorage.getItem(RELOAD_GUARD_KEY));
    if (Date.now() - lastReloadAt < RELOAD_GUARD_MS) return;
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    return;
  }
  window.location.reload();
};

export const fetchThroughAccess: typeof fetch = async (input, init) => {
  const response = await fetch(input, { ...init, redirect: "manual" });
  if (isAccessSessionExpired(response)) reloadThroughAccess();
  return response;
};
