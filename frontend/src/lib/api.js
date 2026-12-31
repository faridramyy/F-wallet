const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const readJson = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

async function apiRequest(path, options) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: options.body && { "Content-Type": "application/json" },
  });
  const result = await readJson(response);

  if (!response.ok) {
    throw new Error(result.message || "An API request failed.");
  }

  return result;
}

// Shorthand for the JSON API:
//
//   const api = createApi();
//   const { data } = await api.patch(`/accounts/${id}`, changes);
export function createApi() {
  const call = (method) => (path, body) =>
    apiRequest(path, {
      method,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });

  return {
    get: call("GET"),
    post: call("POST"),
    put: call("PUT"),
    patch: call("PATCH"),
    delete: call("DELETE"),
  };
}
