/**
 * Centralised HTTP client for the JalPath FastAPI backend.
 * Parses FastAPI error structures cleanly without hiding failures.
 */

export class ApiError extends Error {
  status?: number;
  code?: string;
  isNetworkError: boolean;

  constructor(
    message: string,
    options?: { status?: number; code?: string; isNetworkError?: boolean },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options?.status;
    this.code = options?.code;
    this.isNetworkError = options?.isNetworkError ?? false;
  }
}

const DEFAULT_TIMEOUT_MS = 12000;

export const API_CONFIG = {
  baseUrl:
    (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ??
    'http://localhost:8000',
  useMockData: (import.meta.env.VITE_USE_MOCK_DATA as string | undefined) === 'true',
};

export function hasConfiguredLiveBackend(): boolean {
  return Boolean(API_CONFIG.baseUrl) && !API_CONFIG.useMockData;
}

export function isDemonstrationMode(): boolean {
  try {
    return localStorage.getItem('jalpath-operation-mode') === 'demo';
  } catch {
    return false;
  }
}

async function extractErrorPayload(response: Response): Promise<{ message: string; code?: string }> {
  try {
    const body = (await response.json()) as {
      detail?: string | { message?: string; code?: string };
    };
    if (typeof body.detail === 'string') {
      return { message: body.detail };
    }
    if (body.detail && typeof body.detail === 'object') {
      return {
        message: body.detail.message || `Request failed with status ${response.status}`,
        code: body.detail.code,
      };
    }
  } catch {
    // Non-JSON error body
  }
  return { message: `Request failed with status ${response.status}` };
}

export async function apiRequest<T>(
  path: string,
  init?: RequestInit & { timeoutMs?: number },
): Promise<T> {
  if (!API_CONFIG.baseUrl) {
    throw new ApiError('Backend API URL is not configured.', { isNetworkError: false });
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(
    () => controller.abort(),
    init?.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );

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
      const parsed = await extractErrorPayload(response);
      throw new ApiError(parsed.message, {
        status: response.status,
        code: parsed.code,
        isNetworkError: false,
      });
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('The backend server took too long to respond.', { isNetworkError: true });
    }
    throw new ApiError(
      'Unable to reach the JalPath backend server. Ensure FastAPI is running.',
      { isNetworkError: true },
    );
  } finally {
    window.clearTimeout(timeout);
  }
}
