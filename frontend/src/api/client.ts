const BASE_URL = import.meta.env.VITE_API_URL ?? "";

const USER_KEY = "vaultify:userId";

/**
 * Identidad del usuario activo.
 *
 * Mientras no haya login, la API resuelve el dueño de los datos con el
 * header X-User-Id (y cae en el primer usuario si no llega). Al añadir el
 * login, esto se reemplaza por el token y nada más cambia.
 */
export const session = {
  getUserId(): number | null {
    const raw = localStorage.getItem(USER_KEY);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  },
  setUserId(id: number | null) {
    if (id === null) localStorage.removeItem(USER_KEY);
    else localStorage.setItem(USER_KEY, String(id));
  },
};

export class ApiError extends Error {
  readonly status: number;
  readonly detail: unknown;

  constructor(status: number, message: string, detail: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

/** Traduce el `detail` de FastAPI (string o lista de errores) a un mensaje. */
function messageFrom(status: number, body: unknown): string {
  if (body && typeof body === "object" && "detail" in body) {
    const detail = (body as { detail: unknown }).detail;

    if (typeof detail === "string") return detail;

    if (Array.isArray(detail)) {
      const parts = detail
        .map((item) => {
          if (!item || typeof item !== "object") return null;
          const entry = item as { msg?: string; loc?: unknown[] };
          const field = Array.isArray(entry.loc)
            ? entry.loc.filter((part) => part !== "body").join(" › ")
            : "";
          const msg = (entry.msg ?? "").replace(/^Value error, /, "");
          return field ? `${field}: ${msg}` : msg;
        })
        .filter(Boolean);
      if (parts.length) return parts.join(" · ");
    }
  }

  // Antes de mostrar texto crudo: un 5xx sin `detail` de FastAPI viene del
  // proxy del dev server, que responde así cuando la API no está escuchando.
  // Su cuerpo es un volcado de error que no aporta nada al usuario.
  if (status >= 500) {
    return (
      "La API no respondió. Comprueba que esté levantada " +
      "(uvicorn app.main:app --reload) y revisa su consola."
    );
  }

  if (typeof body === "string" && body.trim()) return body.trim().slice(0, 300);

  if (status === 404) return "No se encontró el recurso";

  return `Error ${status}`;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  params?: Record<string, unknown>;
  signal?: AbortSignal;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, params, signal } = options;

  const url = new URL(`${BASE_URL}${path}`, window.location.origin);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === "") continue;
      // URLSearchParams codifica los valores: las fechas ISO con «+» del
      // desplazamiento horario llegan intactas.
      url.searchParams.set(key, String(value));
    }
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const userId = session.getUserId();
  if (userId !== null) headers["X-User-Id"] = String(userId);

  let response: Response;
  try {
    response = await fetch(url.toString().replace(window.location.origin, ""), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(
      0,
      "No se pudo conectar con la API. Comprueba que esté levantada.",
      error,
    );
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, messageFrom(response.status, payload), payload);
  }

  return payload as T;
}

export const api = {
  get: <T>(path: string, params?: Record<string, unknown>) =>
    request<T>(path, { params }),
  post: <T>(path: string, body?: unknown, params?: Record<string, unknown>) =>
    request<T>(path, { method: "POST", body, params }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string, params?: Record<string, unknown>) =>
    request<T>(path, { method: "DELETE", params }),
};
