let list: Promise<Set<string> | undefined> | undefined;
/** The list of throwaway domains is 1.8 MB, so it is only loaded when a check runs. */
export const loadDisposable = () =>
  (list ??= fetch("/data/disposable-domains.txt")
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((t) => new Set(t.split("\n")))
    .catch(() => {
      list = undefined;
      return undefined;
    }));
