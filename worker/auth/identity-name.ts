import { z } from "zod";

export const NAME_MAX_LENGTH = 50;
const IDENTITY_TIMEOUT_MS = 2000;

const identityBody = z.object({ name: z.string().optional() });

// The app token only carries the email; the IdP profile (with the name) lives behind get-identity.
export const fetchIdentityName = async (teamDomain: string, accessToken: string) => {
  try {
    const response = await fetch(`https://${teamDomain}/cdn-cgi/access/get-identity`, {
      headers: { Cookie: `CF_Authorization=${accessToken}` },
      signal: AbortSignal.timeout(IDENTITY_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const identity = identityBody.safeParse(await response.json());
    if (!identity.success) return null;
    return identity.data.name?.trim().slice(0, NAME_MAX_LENGTH) || null;
  } catch {
    return null;
  }
};
