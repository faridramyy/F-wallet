import { loadUser } from "./auth";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const send = (path, user, options) => {
  const headers = {
    Authorization: `Bearer ${user.access_token}`,
    "X-ID-Token": user.id_token,
    ...options.headers,
  };

  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  return fetch(`${API_BASE_URL}${path}`, { ...options, headers });
};

const readJson = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

async function apiRequest(path, auth, options = {}) {
  // Also renews tokens that have expired; throws when Cognito can't be reached.
  let user = await loadUser();
  let response = user && (await send(path, user, options));
  let result = user && (await readJson(response));

  // The backend answers 401 "token_expired" when the tokens have run out
  // (e.g. this device's clock is behind). Renew them and retry once.
  if (response?.status === 401 && result.code === "token_expired") {
    user = await loadUser({ forceRefresh: true });

    if (user) {
      response = await send(path, user, options);
      result = await readJson(response);
    }
  }

  if (!user) {
    // The refresh token is gone or expired: send the user back to sign in.
    await auth.removeUser();
    throw new Error("Your session has expired. Please sign in again.");
  }

  if (!response.ok) {
    throw new Error(result.message || "An API request failed.");
  }

  return result;
}

// Shorthand for the JSON API, bound to the signed-in user:
//
//   const api = createApi(useAuth());
//   const { data } = await api.patch(`/accounts/${id}`, changes);
export function createApi(auth) {
  const call = (method) => (path, body) =>
    apiRequest(path, auth, {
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
