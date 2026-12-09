import { createContext, useContext } from "react";

export type AddKind = "expense" | "invoice" | "liability";

export const AddSheetContext = createContext<(kind?: AddKind) => void>(() => {});

/** Opens the add sheet, optionally on one record type. */
export const useOpenAddSheet = () => useContext(AddSheetContext);
