const UNIQUE_VIOLATION = "UNIQUE constraint failed";

const messageChain = (error: unknown): string[] =>
  error instanceof Error ? [error.message, ...messageChain(error.cause)] : [];

export const isUniqueViolation = (error: unknown) =>
  messageChain(error).some((message) => message.includes(UNIQUE_VIOLATION));
