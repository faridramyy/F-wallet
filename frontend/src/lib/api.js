// In the container there is no VITE_API_BASE_URL: the API has the same address.
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? `${window.location.origin}/api/v1`;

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
  }).catch((cause) => {
    // No answer at all; the browser only says "Failed to fetch".
    throw new Error(
      "Can't reach the server. Check your connection and try again.",
      { cause },
    );
  });
  const result = await readJson(response);

  if (!response.ok) {
    throw new Error(result.message || "An API request failed.");
  }

  return result;
}

const call = (method) => (path, body) =>
  apiRequest(path, {
    method,
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

// The JSON API:
//
//   const { data } = await api.patch(`/accounts/${id}`, changes);
export const api = {
  get: call("GET"),
  post: call("POST"),
  put: call("PUT"),
  patch: call("PATCH"),
  delete: call("DELETE"),
};
