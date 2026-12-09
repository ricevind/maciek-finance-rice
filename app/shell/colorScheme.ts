const DARK_QUERY = "(prefers-color-scheme: dark)";

export const followSystemColorScheme = () => {
  const media = window.matchMedia(DARK_QUERY);
  const apply = () => document.documentElement.classList.toggle("dark", media.matches);
  apply();
  media.addEventListener("change", apply);
};
