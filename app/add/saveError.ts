/** Readable reason for a failed save. */
export const saveErrorMessage = (error: unknown) => {
  const status = (error as { statusCode?: number } | null)?.statusCode;
  if (status === 409) return "Taki zapis już istnieje albo nie można go już zmienić.";
  if (status === 400) return "Sprawdź pola formularza.";
  return "Nie udało się zapisać. Spróbuj ponownie.";
};
