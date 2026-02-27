let reloading = false;

function handleResponse(path: string, res: Response): Response {
  const authPaths = ["/api/me", "/api/login", "/api/register", "/api/logout"];
  if (res.status === 401 && !authPaths.includes(path) && !reloading) {
    reloading = true;
    window.location.reload();
  }
  return res;
}

export async function apiGet(path: string) {
  return fetch(path, { credentials: "include" }).then((res) => handleResponse(path, res));
}

export async function apiPost(path: string, body?: unknown) {
  return fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: body ? JSON.stringify(body) : undefined,
  }).then((res) => handleResponse(path, res));
}

export async function apiPut(path: string, body: unknown) {
  return fetch(path, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  }).then((res) => handleResponse(path, res));
}

export async function apiPatch(path: string, body: unknown) {
  return fetch(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  }).then((res) => handleResponse(path, res));
}

export async function apiDelete(path: string) {
  return fetch(path, { method: "DELETE", credentials: "include" }).then((res) => handleResponse(path, res));
}
