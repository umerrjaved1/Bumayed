/**
 * Runs `fn` after the page has loaded and the main thread is idle, so
 * third-party SDKs never compete with first paint or first input.
 * Returns a cancel function.
 */
export function whenIdle(
  fn: () => void | Promise<void>,
  timeout = 4000,
): () => void {
  if (typeof window === "undefined") return () => {};
  let idleId: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let done = false;

  const run = () => {
    if (done) return;
    done = true;
    void fn();
  };
  const schedule = () => {
    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(run, { timeout });
    } else {
      timer = setTimeout(run, 1500);
    }
  };

  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });

  return () => {
    done = true;
    window.removeEventListener("load", schedule);
    if (idleId !== undefined) window.cancelIdleCallback(idleId);
    if (timer !== undefined) clearTimeout(timer);
  };
}
