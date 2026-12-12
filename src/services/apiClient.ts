/**
 * Centralised HTTP client for the future Python FastAPI backend.
 * Keeps transport, timeouts, and error formatting out of UI components.
 */

export class ApiError extends Error {
  status?: number;
  isNetworkError: boolean;

  constructor(message: string, options?: { status?: number; isNetworkError?: boolean }) {
    super(message);
    this.name = 'ApiError';
    this.status = options?.status;
    this.isNetworkError = options?.isNetworkError ?? false;
  }
}

const DEFAULT_TIMEOUT_MS = 8000;

export const API_CONFIG = {
  baseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '',
  useMockData: (import.meta.env.VITE_USE_MOCK_DATA as string | undefined) !== 'false',
};

export function hasConfiguredLiveBackend(): boolean {
  return Boolean(API_CONFIG.baseUrl) && !API_CONFIG.useMockData;
}

export async function apiRequest<T>(
  path: string,
  init?: RequestInit & { timeoutMs?: number },
): Promise<T> {
  if (!API_CONFIG.baseUrl) {
    throw new ApiError('Live backend is not configured.', { isNetworkError: false });
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), init?.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_CONFIG.baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(`Request failed with status ${response.status}`, {
        status: response.status,
        isNetworkError: false,
      });
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('The server took too long to respond.', { isNetworkError: true });
    }
    throw new ApiError('Unable to reach the JalPath service.', { isNetworkError: true });
  } finally {
    window.clearTimeout(timeout);
  }
}
