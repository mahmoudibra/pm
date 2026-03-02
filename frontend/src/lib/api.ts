let reloading = false;

function handleResponse(path: string, res: Response): Response {
  const authPaths = ["/api/me", "/api/login", "/api/register", "/api/logout"];
  if (res.status === 401 && !authPaths.includes(path) && !reloading) {
    reloading = true;
    window.location.reload();
  }
  return res;
}

function apiFetch(path: string, options?: RequestInit): Promise<Response> {
  return fetch(path, { credentials: "include", ...options }).then((res) =>
    handleResponse(path, res)
  );
}

function apiMutate(method: string, path: string, body?: unknown): Promise<Response> {
  return apiFetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export function apiGet(path: string): Promise<Response> {
  return apiFetch(path);
}

export function apiPost(path: string, body?: unknown): Promise<Response> {
  return apiMutate("POST", path, body);
}

export function apiPut(path: string, body: unknown): Promise<Response> {
  return apiMutate("PUT", path, body);
}

export function apiPatch(path: string, body: unknown): Promise<Response> {
  return apiMutate("PATCH", path, body);
}

export function apiDelete(path: string): Promise<Response> {
  return apiFetch(path, { method: "DELETE" });
}
