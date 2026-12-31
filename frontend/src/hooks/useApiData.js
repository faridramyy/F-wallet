import { useEffect, useState } from "react";

import { api } from "../lib/api";

// Data only one tab or section needs, fetched when it is shown. `data` is
// undefined until it arrives; `retry` fetches it again after an error.
export function useApiData(path) {
  const [data, setData] = useState();
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    api
      .get(path)
      .then((result) => !cancelled && setData(result.data))
      .catch((err) => !cancelled && setError(err.message));

    return () => {
      cancelled = true;
    };
  }, [path, attempt]);

  function retry() {
    setError(null);
    setAttempt((current) => current + 1);
  }

  return { data, setData, error, retry };
}
