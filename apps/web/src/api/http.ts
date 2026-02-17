const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

const getAuthHeader = () => {
  const token = localStorage.getItem('accessToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const apiGet = async <T>(path: string): Promise<T> => {
  const res = await fetch(`${API_URL}${path}`, {
    headers: getAuthHeader()
  });
  if (!res.ok) {
    throw new Error(`Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
};

const jsonRequest = async <T>(path: string, method: string, body?: unknown): Promise<T> => {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader()
    },
    body: body ? JSON.stringify(body) : undefined
  });

  if (!res.ok) {
    throw new Error(`Request failed: ${res.status}`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
};

export const apiPost = async <T>(path: string, body?: unknown): Promise<T> =>
  jsonRequest<T>(path, 'POST', body);

export const apiPatch = async <T>(path: string, body?: unknown): Promise<T> =>
  jsonRequest<T>(path, 'PATCH', body);

export const apiDelete = async <T>(path: string): Promise<T> =>
  jsonRequest<T>(path, 'DELETE');
