import { useEffect, useState } from "react";

import { createApi } from "../lib/api";

// Data only one tab or section needs, fetched when it is shown. `data` is
// undefined until it arrives.
export function useApiData(path) {
  const [data, setData] = useState();
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    createApi()
      .get(path)
      .then((result) => !cancelled && setData(result.data))
      .catch((err) => !cancelled && setError(err.message));

    return () => {
      cancelled = true;
    };
  }, [path]);

  return { data, setData, error };
}
