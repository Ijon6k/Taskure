/**
 * Maps technical HTTP/API error messages into clear, non-technical messages
 * suitable for end users.
 */
export function formatUserFriendlyError(err: unknown, fallback = "Something went wrong. Please try again."): string {
  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  const msg = raw.trim();
  if (!msg) return fallback;

  const lower = msg.toLowerCase();

  if (lower.includes("401") || lower.includes("unauthorized") || lower.includes("invalid api key")) {
    return "Authentication failed. Please check your API key or credentials.";
  }
  if (lower.includes("403") || lower.includes("forbidden")) {
    return "You don't have permission to perform this action.";
  }
  if (lower.includes("404") || lower.includes("not found")) {
    return "The requested endpoint or resource could not be found. Please check the URL or model name.";
  }
  if (lower.includes("429") || lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Too many requests. Please wait a moment and try again.";
  }
  if (lower.includes("504") || lower.includes("timeout") || lower.includes("timed out")) {
    return "The request timed out. The server or AI provider took too long to respond.";
  }
  if (lower.includes("502") || lower.includes("503") || lower.includes("unreachable") || lower.includes("failed to fetch")) {
    return "Unable to reach the server. Please check your connection and try again.";
  }
  if (lower.includes("500") || lower.includes("internal server error")) {
    return "A server error occurred. Please try again in a moment.";
  }
  if (lower.includes("status 400") || lower === "bad request") {
    return "The request could not be processed. Please double-check your settings and try again.";
  }

  return msg;
}

