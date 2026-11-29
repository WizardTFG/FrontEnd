const API_URL = import.meta.env.VITE_API_URL;

if (!API_URL) {
    throw new Error('VITE_API_URL no está configurada');
}

export function setAuthTokens(access, refresh) {
    localStorage.setItem('access', access);
    if (refresh) {
        localStorage.setItem('refresh', refresh);
    }
}

export function getAccessToken() {
    return localStorage.getItem('access');
}

export function getRefreshToken() {
    return localStorage.getItem('refresh');
}

export function clearAuthTokens() {
    localStorage.removeItem('access');
    localStorage.removeItem('refresh');
    localStorage.removeItem('user');
}

export async function apiFetch(endpoint, options = {}) {
    let token = getAccessToken();

    const makeRequest = (authToken) =>
        fetch(`${API_URL}${endpoint}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
                ...options.headers,
            },
        });

    let response = await makeRequest(token);

    if (response.status === 401 && getRefreshToken()) {
        const refreshResponse = await fetch(`${API_URL}/auth/token/refresh/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh: getRefreshToken() }),
        });

        if (refreshResponse.ok) {
            const data = await refreshResponse.json();
            setAuthTokens(data.access, data.refresh);
            response = await makeRequest(data.access);
        } else {
            clearAuthTokens();
        }
    }

    return response;
}