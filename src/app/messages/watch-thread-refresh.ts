export function watchThreadRefresh(refresh: () => void) {
  const check = () => {
    if (document.visibilityState === "visible" && navigator.onLine) refresh();
  };
  const interval = window.setInterval(check, 5_000);
  document.addEventListener("visibilitychange", check);
  window.addEventListener("online", check);
  return () => {
    window.clearInterval(interval);
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("online", check);
  };
}
