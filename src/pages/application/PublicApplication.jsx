import { useEffect, useState } from 'react';
import { apiFetch, verifyMainSession, clearAuthTokens } from '../../services/api';

import './PublicApplication.css';

function PublicApplication({ user }) {
    const hostname = window.location.hostname;
    const slug = hostname.replace(/\.localhost$/, '');

    const [application, setApplication] = useState(null);
    const [answers, setAnswers] = useState({});
    const [fieldErrors, setFieldErrors] = useState({});
    const [loading, setLoading] = useState(true);
    const [accessDenied, setAccessDenied] = useState(false);
    const [notFound, setNotFound] = useState(false);
    const [globalError, setGlobalError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [submittedMessage, setSubmittedMessage] = useState('');

    useEffect(() => {
        const fetchApplication = async () => {
            setLoading(true);
            setAccessDenied(false);
            setNotFound(false);
            setGlobalError('');

            try {
                const response = await apiFetch(`/applications/${slug}/`);

                if (response.status === 401) {
                    clearAuthTokens();
                    const redirectUrl = encodeURIComponent(window.location.href);
                    window.location.replace(
                        `http://localhost:5173/iniciar-sesion?next=${redirectUrl}`
                    );
                    return;
                }

                if (response.status === 403) {
                    setAccessDenied(true);
                    return;
                }

                if (response.status === 404) {
                    setNotFound(true);
                    return;
                }

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || 'No se pudo cargar la aplicación.');
                }

                setApplication(data);

                const initialAnswers = {};
                (data.forms || []).forEach((form) => {
                    (form.fields || []).forEach((field, index) => {
                        const key = `field-${form.id}-${index}`;
                        initialAnswers[key] =
                            field.type === 'checkbox' ? false : '';
                    });
                });

                setAnswers(initialAnswers);
            } catch (err) {
                setGlobalError(err.message);
            } finally {
                setLoading(false);
            }
        };

        if (slug) {
            fetchApplication();
        }
    }, [slug]);

    const handleChange = (key, value) => {
        setAnswers((prev) => ({
            ...prev,
            [key]: value,
        }));

        if (fieldErrors[key]) {
            setFieldErrors((prev) => {
                const updated = { ...prev };
                delete updated[key];
                return updated;
            });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setFieldErrors({});
        setGlobalError('');
        setSubmittedMessage('');

        // Verificar en tiempo real que la sesión sigue iniciada en localhost:5173
        const isStillAuthenticated = await verifyMainSession();
        if (!isStillAuthenticated) {
            clearAuthTokens();
            const redirectUrl = encodeURIComponent(window.location.href);
            window.location.replace(
                `http://localhost:5173/iniciar-sesion?next=${redirectUrl}`
            );
            return;
        }

        try {
            const response = await apiFetch(
                `/applications/${slug}/responses/`,
                {
                    method: 'POST',
                    body: JSON.stringify({ answers }),
                }
            );

            if (response.status === 401) {
                clearAuthTokens();
                const redirectUrl = encodeURIComponent(window.location.href);
                window.location.replace(
                    `http://localhost:5173/iniciar-sesion?next=${redirectUrl}`
                );
                return;
            }

            const data = await response.json();

            if (!response.ok) {
                if (response.status === 403) {
                    setAccessDenied(true);
                    return;
                }

                if (response.status === 400 && typeof data === 'object') {
                    setFieldErrors(data);
                    setGlobalError(
                        data.error ||
                        data.fields ||
                        data.answers ||
                        'Revisa los errores en el formulario.'
                    );
                    return;
                }

                throw new Error(data.error || 'Error al enviar las respuestas.');
            }

            setSubmittedMessage(
                data.message || 'Respuestas guardadas correctamente.'
            );

            const resetAnswers = {};
            (application.forms || []).forEach((form) => {
                (form.fields || []).forEach((field, index) => {
                    const key = `field-${form.id}-${index}`;
                    resetAnswers[key] =
                        field.type === 'checkbox' ? false : '';
                });
            });

            setAnswers(resetAnswers);
        } catch (err) {
            setGlobalError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <main className="public-loading">
                <div className="loading-spinner" />
                <p>Cargando aplicación...</p>
            </main>
        );
    }

    if (accessDenied || notFound || !application) {
        const title = accessDenied
            ? 'Acceso denegado'
            : notFound
                ? 'Aplicación no encontrada'
                : 'No se pudo cargar la aplicación';

        const message = accessDenied
            ? `No tienes permisos para acceder a esta aplicación con la cuenta ${user?.email || ''}.`
            : notFound
                ? `La aplicación ${slug} no existe o ha sido eliminada.`
                : globalError || 'Se ha producido un error inesperado.';

        return (
            <main className="public-error">
                <div className="public-error-card">
                    <span className="public-error-icon">!</span>
                    <h1>{title}</h1>
                    <p>{message}</p>
                    <a href={
                        accessDenied
                            ? 'http://localhost:5173/mis-aplicaciones'
                            : 'http://localhost:5173/'
                    }>
                        {accessDenied ? 'Volver a mis aplicaciones' : 'Ir al inicio'}
                    </a>
                </div>
            </main>
        );
    }

    return (
        <div className="public-application">
            <header className="public-header">
                <div className="public-header-content">
                    <div className="public-logo">
                        <span className="public-logo-icon">+</span>
                        <span>WEBGEN</span>
                    </div>
                </div>
            </header>

            <main className="public-container">
                <div className="public-intro">
                    <span className="public-label">FORMULARIO</span>
                    <h1>{application.name}</h1>
                    {application.description && (
                        <p>{application.description}</p>
                    )}
                </div>

                <form className="public-form" onSubmit={handleSubmit}>
                    {(application.forms || []).map((form, formIndex) => (
                        <section
                            key={form.id}
                            className="public-form-section"
                        >
                            <div className="public-form-heading">
                                <span className="form-number">
                                    {formIndex + 1}
                                </span>
                                <h2>{form.name}</h2>
                            </div>

                            <div className="public-fields">
                                {(form.fields || []).map((field, index) => {
                                    const key = `field-${form.id}-${index}`;
                                    const value = answers[key] ?? '';
                                    const error = fieldErrors[key];

                                    return (
                                        <div key={key} className="public-field">
                                            {field.type !== 'checkbox' && (
                                                <label htmlFor={key}>
                                                    {field.label || `Campo ${index + 1}`}
                                                    {field.required && (
                                                        <span className="required-mark">*</span>
                                                    )}
                                                </label>
                                            )}

                                            {field.type === 'textarea' ? (
                                                <textarea
                                                    id={key}
                                                    value={value}
                                                    required={Boolean(field.required)}
                                                    placeholder={field.placeholder || ''}
                                                    onChange={(e) =>
                                                        handleChange(key, e.target.value)
                                                    }
                                                />
                                            ) : field.type === 'checkbox' ? (
                                                <label
                                                    htmlFor={key}
                                                    className="checkbox-field"
                                                >
                                                    <input
                                                        id={key}
                                                        type="checkbox"
                                                        checked={Boolean(value)}
                                                        required={Boolean(field.required)}
                                                        onChange={(e) =>
                                                            handleChange(key, e.target.checked)
                                                        }
                                                    />
                                                    <span>
                                                        {field.label || `Opción ${index + 1}`}
                                                        {field.required && (
                                                            <span className="required-mark">*</span>
                                                        )}
                                                    </span>
                                                </label>
                                            ) : (
                                                <input
                                                    id={key}
                                                    type={field.type || 'text'}
                                                    value={value}
                                                    required={Boolean(field.required)}
                                                    placeholder={field.placeholder || ''}
                                                    onChange={(e) =>
                                                        handleChange(key, e.target.value)
                                                    }
                                                />
                                            )}

                                            {error && (
                                                <span className="public-field-error">
                                                    {Array.isArray(error)
                                                        ? error.join(', ')
                                                        : error}
                                                </span>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    ))}

                    {globalError && (
                        <p className="public-error-message">{globalError}</p>
                    )}

                    {submittedMessage && (
                        <p className="public-success-message">
                            {submittedMessage}
                        </p>
                    )}

                    <div className="public-form-actions">
                        <button type="submit" disabled={submitting}>
                            {submitting ? 'Enviando...' : 'Enviar respuestas'}
                        </button>
                    </div>
                </form>

                <footer className="public-footer">
                    Formulario creado con WEBGEN
                </footer>
            </main>
        </div>
    );
}

export default PublicApplication;