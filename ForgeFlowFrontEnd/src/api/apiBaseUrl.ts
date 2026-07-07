export const DEFAULT_API_BASE_URL = 'http://localhost:8000/api';

export function resolveApiBaseUrl(
  rawValue: unknown,
  fallback = DEFAULT_API_BASE_URL,
): string {
  if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
    return fallback;
  }

  const value = rawValue.trim();
  if (value.startsWith('/') && !value.startsWith('//')) {
    return value;
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Invalid values use the established development fallback.
  }

  return fallback;
}
