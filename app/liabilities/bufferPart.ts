/** The buffer part to send: zero unless "Wpłacono też bufor" is checked. */
export const bufferPart = (paid: boolean, amount: number | null) => (paid ? (amount ?? 0) : 0);
