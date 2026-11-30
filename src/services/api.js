const API_URL = import.meta.env.VITE_API_URL;

if (!API_URL) {
    throw new Error('VITE_API_URL no está configurada');
}

const isSubdomainOrigin = () =>
    window.location.hostname.endsWith('.localhost') &&
    window.location.hostname !== 'localhost';

export function setAuthTokens(access, refresh) {
    if (isSubdomainOrigin()) {
        sessionStorage.setItem('sub_access', access);
        return;
    }
    localStorage.setItem('access', access);
    if (refresh) {
        localStorage.setItem('refresh', refresh);
    }
}

export function getAccessToken() {
    if (isSubdomainOrigin()) {
        return sessionStorage.getItem('sub_access');
    }
    return localStorage.getItem('access');
}

export function getRefreshToken() {
    if (isSubdomainOrigin()) {
        return null;
    }
    return localStorage.getItem('refresh');
}

export function clearAuthTokens() {
    sessionStorage.removeItem('sub_access');
    localStorage.removeItem('access');
    localStorage.removeItem('refresh');
    localStorage.removeItem('user');
}

// Comprueba en tiempo real con localhost:5173 si la sesión sigue abierta
export function verifyMainSession() {
    return new Promise((resolve) => {
        if (!isSubdomainOrigin()) {
            resolve(Boolean(getAccessToken()));
            return;
        }

        const iframe = document.createElement('iframe');
        iframe.src = 'http://localhost:5173/';
        iframe.style.display = 'none';

        const cleanup = () => {
            clearTimeout(timeout);
            window.removeEventListener('message', onMessage);
            iframe.remove();
        };

        const timeout = setTimeout(() => {
            cleanup();
            resolve(false);
        }, 2000);

        const onMessage = (event) => {
            if (
                event.origin === 'http://localhost:5173' &&
                event.data?.type === 'AUTH_STATUS'
            ) {
                if (event.data.authenticated && event.data.access) {
                    setAuthTokens(event.data.access, null);
                    cleanup();
                    resolve(true);
                } else {
                    clearAuthTokens();
                    cleanup();
                    resolve(false);
                }
            }
        };

        window.addEventListener('message', onMessage);
        iframe.onload = () => {
            iframe.contentWindow?.postMessage(
                'CHECK_AUTH',
                'http://localhost:5173'
            );
        };

        document.body.appendChild(iframe);
    });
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