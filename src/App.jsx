import { useState, useEffect } from 'react';

import Header from './templates/header';
import Home from './pages/Home';
import About from './pages/About';
import Login from './pages/Login';
import Aplicaciones from './pages/application/Aplicaciones';
import CreateApplication from './pages/application/CreateApplication';
import Perfil from './pages/Perfil';
import PublicApplication from './pages/application/PublicApplication';

const API = `${import.meta.env.VITE_API_URL}/auth`;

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
        const validateSession = async () => {
            const refresh = localStorage.getItem('refresh');
            let access = localStorage.getItem('access');

            if (!access || !refresh) {
                setUser(null);
                setSessionChecked(true);
                return;
            }

            try {
                let response = await fetch(`${API}/me/`, {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${access}`,
                    },
                });

                // Si el access ha caducado, intentar renovarlo
                if (response.status === 401) {
                    const refreshResponse = await fetch(
                        `${API}/token/refresh/`,
                        {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({ refresh }),
                        }
                    );

                    if (refreshResponse.status === 401 || refreshResponse.status === 400) {
                        localStorage.removeItem('access');
                        localStorage.removeItem('refresh');
                        localStorage.removeItem('user');

                        setUser(null);
                        setSessionChecked(true);
                        return;
                    }

                    if (!refreshResponse.ok) {
                        throw new Error('No se pudo renovar la sesión.');
                    }

                    const tokens = await refreshResponse.json();

                    access = tokens.access;
                    localStorage.setItem('access', access);

                    if (tokens.refresh) {
                        localStorage.setItem('refresh', tokens.refresh);
                    }

                    response = await fetch(`${API}/me/`, {
                        method: 'GET',
                        headers: {
                            Authorization: `Bearer ${access}`,
                        },
                    });
                }

                if (!response.ok) {
                    throw new Error('No se pudo validar la sesión.');
                }

                const data = await response.json();

                setUser(data);
                localStorage.setItem('user', JSON.stringify(data));

            } catch (error) {
                console.error('Error al validar la sesión:', error);
                // No borrar los tokens por un error de conexión.
                setUser(null);
            } finally {
                setSessionChecked(true);
            }
        };

        validateSession();
    }, []);

    if (isSubdomain) {
        return <PublicApplication />;
    }

    const Page = pages[pathname];

    if (Page) {
        return (
            <>
                <Header user={user} />
                <Page />
            </>
        );
    }

    const protectedPage = protectedPages[pathname];

    if (!protectedPage) {
        return (
            <>
                <Header user={user} />
                <Home />
            </>
        );
    }

    if (!sessionChecked) {
        return null;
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