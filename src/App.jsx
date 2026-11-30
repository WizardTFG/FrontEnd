import { useState, useEffect } from 'react';
import {
    apiFetch,
    getAccessToken,
    getRefreshToken,
    setAuthTokens,
    clearAuthTokens,
    verifyMainSession,
} from './services/api';

import Header from './templates/header';
import Home from './pages/Home';
import About from './pages/About';
import Login from './pages/Login';
import Aplicaciones from './pages/application/Aplicaciones';
import CreateApplication from './pages/application/CreateApplication';
import Perfil from './pages/Perfil';
import PublicApplication from './pages/application/PublicApplication';

const pages = {
    '/': Home,
    '/sobre-nosotros': About,
    '/iniciar-sesion': Login,
};

const protectedPages = {
    '/mis-aplicaciones': {
        component: Aplicaciones,
    },
    '/crear-aplicacion': {
        component: CreateApplication,
        adminOnly: true,
    },
    '/perfil': {
        component: Perfil,
    },
};

function App() {
    const hostname = window.location.hostname;
    const pathname = window.location.pathname;

    const isSubdomain =
        hostname.endsWith('.localhost') &&
        hostname !== 'localhost';

    const [user, setUser] = useState(null);
    const [sessionChecked, setSessionChecked] = useState(false);

    useEffect(() => {
        const redirectToLogin = () => {
            clearAuthTokens();
            const redirectUrl = encodeURIComponent(window.location.href);
            window.location.replace(
                `http://localhost:5173/iniciar-sesion?next=${redirectUrl}`
            );
        };

        const validateSession = async () => {
            if (isSubdomain) {
                localStorage.removeItem('access');
                localStorage.removeItem('refresh');
                localStorage.removeItem('user');

                if (window.location.hash.includes('access=')) {
                    const hashParams = new URLSearchParams(
                        window.location.hash.substring(1)
                    );
                    const hashAccess = hashParams.get('access');

                    if (hashAccess) {
                        setAuthTokens(hashAccess, null);
                        window.history.replaceState(
                            null,
                            '',
                            window.location.pathname + window.location.search
                        );
                    }
                } else if (!getAccessToken()) {
                    setUser(null);
                    setSessionChecked(true);
                    return;
                }
            }

            const access = getAccessToken();
            const refresh = getRefreshToken();

            if (!access && !refresh) {
                setUser(null);
                setSessionChecked(true);
                return;
            }

            try {
                const response = await apiFetch('/auth/me/');

                if (!response.ok) {
                    clearAuthTokens();
                    setUser(null);
                    setSessionChecked(true);
                    return;
                }

                const data = await response.json();
                setUser(data);
            } catch (error) {
                console.error('Error al validar la sesión:', error);
                setUser(null);
            } finally {
                setSessionChecked(true);
            }
        };

        validateSession();

        // Responder desde localhost:5173 cuando un subdominio pregunte si hay sesión
        const handleMessage = (event) => {
            if (
                !isSubdomain &&
                event.origin.endsWith('.localhost:5173') &&
                event.data === 'CHECK_AUTH'
            ) {
                const currentAccess = getAccessToken();
                event.source?.postMessage(
                    {
                        type: 'AUTH_STATUS',
                        authenticated: Boolean(currentAccess),
                        access: currentAccess,
                    },
                    event.origin
                );
            }
        };

        // En el subdominio, comprobar al volver a la pestaña si se cerró sesión en localhost:5173
        const handleFocus = async () => {
            if (isSubdomain) {
                const active = await verifyMainSession();
                if (!active) {
                    redirectToLogin();
                }
            }
        };

        window.addEventListener('message', handleMessage);
        window.addEventListener('focus', handleFocus);

        return () => {
            window.removeEventListener('message', handleMessage);
            window.removeEventListener('focus', handleFocus);
        };
    }, [isSubdomain]);

    if (!sessionChecked) {
        return null;
    }

    if (isSubdomain) {
        if (!user) {
            const redirectUrl = encodeURIComponent(window.location.href);
            window.location.replace(
                `http://localhost:5173/iniciar-sesion?next=${redirectUrl}`
            );
            return null;
        }

        return <PublicApplication user={user} />;
    }

    const Page = pages[pathname];

    if (Page) {
        return (
            <>
                <Header user={user} />
                <Page user={user} />
            </>
        );
    }

    const protectedPage = protectedPages[pathname];

    if (!protectedPage) {
        return (
            <>
                <Header user={user} />
                <Home user={user} />
            </>
        );
    }

    if (!user) {
        window.location.replace('/iniciar-sesion');
        return null;
    }

    if (protectedPage.adminOnly && !user.is_admin) {
        window.location.replace('/');
        return null;
    }

    const ProtectedPage = protectedPage.component;

    return (
        <>
            <Header user={user} />
            <ProtectedPage user={user} />
        </>
    );
}

export default App;