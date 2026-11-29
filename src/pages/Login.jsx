// src/pages/Login.jsx
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import './Login.css';

function Login({ user }) {
    // Si ya tiene sesión iniciada en localhost:5173, redirigir
    if (user) {
        const params = new URLSearchParams(window.location.search);
        const nextUrl = params.get('next');
        const access = localStorage.getItem('access');
        const refresh = localStorage.getItem('refresh');

        if (nextUrl && nextUrl.includes('.localhost:5173') && access && refresh) {
            const target = new URL(nextUrl);
            target.hash = `access=${encodeURIComponent(access)}&refresh=${encodeURIComponent(refresh)}`;
            window.location.replace(target.toString());
            return null;
        }

        window.location.replace('/');
        return null;
    }

    const handleSuccess = async (response) => {
        try {
            const result = await fetch(
                `${import.meta.env.VITE_API_URL}/auth/google/`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ credential: response.credential }),
                }
            );

            const data = await result.json();

            if (!result.ok) {
                throw new Error(data.error || 'Error al iniciar sesión');
            }

            localStorage.setItem('access', data.access);
            localStorage.setItem('refresh', data.refresh);

            const params = new URLSearchParams(window.location.search);
            const nextUrl = params.get('next');

            if (nextUrl && nextUrl.startsWith('http://') && nextUrl.includes('.localhost:5173')) {
                const target = new URL(nextUrl);
                target.hash = `access=${encodeURIComponent(data.access)}&refresh=${encodeURIComponent(data.refresh)}`;
                window.location.href = target.toString();
            } else {
                window.location.href = '/';
            }
        } catch (error) {
            console.error(error);
            alert(error.message);
        }
    };

    return (
        <div className="iniciar-sesion">
            <div className="login-card">
                <h1>Iniciar sesión</h1>
                <p>Accede a tu cuenta para continuar.</p>
                <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
                    <div className="google-login">
                        <GoogleLogin
                            theme="outline"
                            size="large"
                            shape="rectangular"
                            text="continue_with"
                            width="360"
                            onSuccess={handleSuccess}
                            onError={() => alert('Error con Google')}
                        />
                    </div>
                </GoogleOAuthProvider>
            </div>
        </div>
    );
}

export default Login;