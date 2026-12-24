const TOKEN_KEY = 'ieee_recsys_token';
/** Fired on window when the server no longer accepts the token. */
export const SIGNED_OUT = 'signed-out';

/** Each window keeps the account it signed in with, so a student and an admin can be open side by side. */
export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  for (const storage of [sessionStorage, localStorage]) {
    if (token) storage.setItem(TOKEN_KEY, token);
    else storage.removeItem(TOKEN_KEY);
  }
}
// A new window starts with the account that signed in last.
if (!getToken()) setToken(localStorage.getItem(TOKEN_KEY));

/** FastAPI reports a failed check as a list of {loc, msg}, everything else as a sentence. */
function reason(detail: unknown, status: number): string {
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length) return detail.map((d) => d?.msg ?? '').filter(Boolean).join('；');
  return status >= 500 ? '服务器出错了' : `请求被拒绝（${status}）`;
}

/** JSON_ARRAYAGG over no rows is NULL. For every page that is an empty list. */
const emptyLists = (key: string, value: unknown) => (value === null && key.endsWith('_json') ? [] : value);

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('连不上服务器，请确认后端在运行');
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    if (res.status === 401 && token) window.dispatchEvent(new Event(SIGNED_OUT));
    throw new Error(reason(body?.detail, res.status));
  }
  return JSON.parse(await res.text(), emptyLists) as T;
}

export const send = <T,>(method: 'POST' | 'PUT', path: string, body: unknown, options: RequestInit = {}) =>
  apiRequest<T>(path, { method, body: JSON.stringify(body), ...options });

export const because = (e: unknown) => (e instanceof Error ? e.message : String(e));
