const BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

export const getToken = () => sessionStorage.getItem('expense_token');

export async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const token = getToken();
  if (token) headers.Authorization = 'Bearer ' + token;
  let response;
  try {
    response = await fetch(BASE_URL + '/api' + path, { ...options, headers });
  } catch {
    throw new Error('Cannot connect to the API. Check that the backend is running and VITE_API_URL is correct.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/')) {
      sessionStorage.removeItem('expense_token');
      window.dispatchEvent(new Event('expense-unauthorized'));
    }
    throw new Error(payload.message || 'Request failed (' + response.status + ')');
  }
  return payload;
}

export function saveSession(token) {
  sessionStorage.setItem('expense_token', token);
}

export function clearSession() {
  sessionStorage.removeItem('expense_token');
}
