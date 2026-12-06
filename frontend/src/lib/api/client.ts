import axios, { AxiosError, AxiosRequestConfig } from "axios";

/** Base URL for all API requests, resolved from env with a localhost fallback. */
export const API_BASE_URL = "/api";

export class ApiError extends Error {
  status?: number | undefined;
  data?: unknown;

  constructor(message: string, status?: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

/** Shared axios instance: JSON handling, credentials and the API base URL. */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30_000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const status = error.response?.status;
    const data = error.response?.data;
    const url = error.config?.url || "";
    const message =
      getApiErrorMessage(data) ||
      error.response?.statusText ||
      error.message ||
      "API request failed";

    if (
      status === 401 &&
      typeof window !== "undefined" &&
      !url.startsWith("/auth/") &&
      !["/login", "/setup", "/register"].includes(window.location.pathname)
    ) {
      window.location.href = "/login";
    }

    return Promise.reject(new ApiError(message, status, data));
  }
);

/** Extracts a human-readable message from an API error (axios or generic). */
function getApiErrorMessage(data: unknown): string | undefined {
  if (!data || typeof data !== "object") return undefined;
  const payload = data as { message?: unknown; error?: unknown };
  if (typeof payload.error === "string") return payload.error;
  if (typeof payload.message === "string") return payload.message;
  return undefined;
}

/** Typed GET helper used by every query — wraps apiClient.get and unwraps the payload. */
export async function fetcher<T>(
  endpoint: string,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await apiClient.request<T>({
    url: endpoint,
    ...config,
  });
  return response.data;
}

/** Downloads a binary/archive response from the API using authenticated session cookies. */
export async function downloadFileFromApi(endpoint: string, fallbackFilename: string): Promise<void> {
  const response = await apiClient.get(endpoint, {
    responseType: "blob",
    timeout: 120_000,
  });
  const disposition = response.headers["content-disposition"] as string | undefined;
  let filename = fallbackFilename;
  if (disposition) {
    const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
    if (match?.[1]) {
      filename = decodeURIComponent(match[1]);
    }
  }
  const blob = new Blob([response.data]);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
