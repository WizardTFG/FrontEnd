
import { useEffect, useState } from 'react';
import {
    User,
    Save,
    LogOut,
    Trash2
} from 'lucide-react';

import './Perfil.css';

const API = `${import.meta.env.VITE_API_URL}/auth`;

function Perfil() {
    const [username, setUsername] = useState('');
    const [originalUsername, setOriginalUsername] = useState('');
    const [email, setEmail] = useState('');
    const [firstName, setFirstName] = useState('');
    const [imagen, setImagen] = useState('');

    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const token = localStorage.getItem('access');

    useEffect(() => {
        const loadProfile = async () => {
            if (!token) {
                window.location.href = '/iniciar-sesion';
                return;
            }

            try {
                const response = await fetch(`${API}/me/`, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.detail || data.error || 'No se pudo cargar el perfil.'
                    );
                }

                setUsername(data.username || '');
                setOriginalUsername(data.username || '');
                setEmail(data.email || '');
                setFirstName(data.first_name || '');
                setImagen(data.imagen || '');

            } catch (err) {
                setError(err.message);
            }
        };

        loadProfile();
    }, [token]);

    const handleSave = async (e) => {
        e.preventDefault();

        setMessage('');
        setError('');

        const newUsername = username.trim();

        if (!newUsername) {
            setError('El nombre de usuario no puede estar vacío.');
            return;
        }

        if (newUsername === originalUsername) {
            setMessage('No has realizado ningún cambio.');
            return;
        }

        setSaving(true);

        try {
            const response = await fetch(`${API}/change-username/`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    username: newUsername,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || data.detail || 'No se pudo actualizar el usuario.'
                );
            }

            setUsername(data.username);
            setOriginalUsername(data.username);

            const storedUser = JSON.parse(
                localStorage.getItem('user') || '{}'
            );

            localStorage.setItem(
                'user',
                JSON.stringify({
                    ...storedUser,
                    username: data.username,
                })
            );

            setMessage('Nombre de usuario actualizado correctamente.');

        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('access');
        localStorage.removeItem('refresh');
        localStorage.removeItem('user');

        window.location.href = '/';
    };

    const handleDeleteAccount = async () => {
        const confirmed = window.confirm(
            '¿Seguro que quieres eliminar tu cuenta? Esta acción no se puede deshacer.'
        );

        if (!confirmed) return;

        setDeleting(true);
        setError('');

        try {
            const response = await fetch(`${API}/delete-account/`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || data.detail || 'No se pudo eliminar la cuenta.'
                );
            }

            localStorage.removeItem('access');
            localStorage.removeItem('refresh');
            localStorage.removeItem('user');

            window.location.href = '/';

        } catch (err) {
            setError(err.message);
            setDeleting(false);
        }
    };

    return (
        <main className="perfil-page">
            <section className="perfil-container">

                <header className="perfil-header">
                    <div className="perfil-avatar">
                        {imagen ? (
                            <img
                                src={imagen}
                                alt="Foto de perfil"
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                }}
                            />
                        ) : (
                            <User size={38} />
                        )}
                    </div>

                    <div>
                        <h1>Mi perfil</h1>
                        <p>Gestiona la información de tu cuenta.</p>
                    </div>
                </header>

                <form className="perfil-form" onSubmit={handleSave}>

                    <div className="perfil-field">
                        <label htmlFor="firstName">Nombre</label>
                        <input
                            id="firstName"
                            type="text"
                            value={firstName}
                            disabled
                        />
                    </div>

                    <div className="perfil-field">
                        <label htmlFor="email">Correo electrónico</label>
                        <input
                            id="email"
                            type="email"
                            value={email}
                            disabled
                        />
                    </div>

                    <div className="perfil-field">
                        <label htmlFor="username">Nombre de usuario</label>
                        <input
                            id="username"
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Introduce tu nombre de usuario"
                            maxLength={150}
                        />
                    </div>

                    {message && (
                        <p className="perfil-message">{message}</p>
                    )}

                    {error && (
                        <p className="perfil-error">{error}</p>
                    )}

                    <button
                        type="submit"
                        className="perfil-button perfil-save"
                        disabled={saving}
                    >
                        <Save size={18} />
                        {saving ? 'Guardando...' : 'Guardar cambios'}
                    </button>

                </form>

                <div className="perfil-divider" />

                <section className="perfil-actions">
                    <h2>Sesión</h2>

                    <p>Cierra tu sesión en WizardTFG.</p>

                    <button
                        type="button"
                        className="perfil-button perfil-logout"
                        onClick={handleLogout}
                    >
                        <LogOut size={18} />
                        Cerrar sesión
                    </button>
                </section>

                <div className="perfil-divider" />

                <section className="perfil-actions">
                    <h2>Zona de peligro</h2>

                    <p>
                        Eliminar tu cuenta borrará tu usuario y los datos
                        relacionados de forma permanente.
                    </p>

                    <button
                        type="button"
                        className="perfil-button perfil-delete"
                        onClick={handleDeleteAccount}
                        disabled={deleting}
                    >
                        <Trash2 size={18} />
                        {deleting ? 'Eliminando...' : 'Eliminar cuenta'}
                    </button>
                </section>

            </section>
        </main>
    );
}

export default Perfil;
