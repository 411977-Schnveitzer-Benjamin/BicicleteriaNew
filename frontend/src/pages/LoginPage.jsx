import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LogoElCairo from '../components/LogoElCairo';

export default function LoginPage() {
  const { login, registro } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Si el usuario vino redirigido desde /checkout o /taller, lo devolvemos allí tras autenticarse
  const rutaOrigen = location.state?.from || '';

  const [esRegistro, setEsRegistro] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [cargando, setCargando] = useState(false);

  const [form, setForm] = useState({
    nombre: '',
    apellido: '',
    email: '',
    password: '',
    telefono: ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setCargando(true);

    try {
      if (esRegistro) {
        await registro(form);
        navigate(rutaOrigen || '/');
      } else {
        const data = await login(form.email, form.password);
        if (rutaOrigen) {
          navigate(rutaOrigen);
        } else if (data.rol === 'Administrador') {
          navigate('/admin');
        } else {
          navigate('/');
        }
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.mensaje ||
          'No pudimos validar tus datos. Verificá tu correo y contraseña e intentá nuevamente.'
      );
    } finally {
      setCargando(false);
    }
  };

  const autocompletarDemo = (email, password) => {
    setEsRegistro(false);
    setErrorMsg('');
    setForm((prev) => ({ ...prev, email, password }));
  };

  const etiquetaDestino =
    rutaOrigen === '/checkout'
      ? 'finalizar tu compra'
      : rutaOrigen === '/taller'
      ? 'confirmar tu turno de taller'
      : null;

  return (
    <div className="container page-section auth-wrapper">
      <div className="auth-card card-panel">
        <div className="auth-brand-header">
          <Link to="/" className="auth-logo-link" aria-label="Volver al inicio">
            <LogoElCairo height={40} />
          </Link>
          <span className="section-tag" style={{ marginBottom: 0 }}>
            CUENTA OFICIAL EL CAIRO
          </span>
        </div>

        {etiquetaDestino && (
          <div className="auth-redirect-notice" role="status">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            <span>
              Iniciá sesión o creá tu cuenta en 30 segundos para <strong>{etiquetaDestino}</strong>.
            </span>
          </div>
        )}

        {/* Pestañas claras: Iniciar Sesión vs. Crear Cuenta */}
        <div className="auth-tabs" role="tablist" aria-label="Tipo de acceso">
          <button
            type="button"
            role="tab"
            aria-selected={!esRegistro}
            className={`auth-tab-btn ${!esRegistro ? 'active' : ''}`}
            onClick={() => {
              setEsRegistro(false);
              setErrorMsg('');
            }}
          >
            Iniciar Sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={esRegistro}
            className={`auth-tab-btn ${esRegistro ? 'active' : ''}`}
            onClick={() => {
              setEsRegistro(true);
              setErrorMsg('');
            }}
          >
            Crear Cuenta
          </button>
        </div>

        <h1>{esRegistro ? 'Crear Cuenta de Cliente' : 'Bienvenido a El Cairo'}</h1>
        <p className="subtitle" style={{ marginBottom: '1.15rem' }}>
          {esRegistro
            ? 'Completá tus datos para comprar con envío bonificado y agendar turnos en nuestro taller.'
            : 'Ingresá con tu correo electrónico y contraseña para gestionar tus compras y turnos.'}
        </p>

        {/* Acceso Rápido de Demostración (Limpio y sin jerga de backend) */}
        <div className="demo-credentials-box">
          <div className="demo-box-header">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
            <small>Acceso rápido de prueba (Modo Demo):</small>
          </div>
          <div className="demo-btns">
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => autocompletarDemo('cliente@bicicleteria.com', 'Cliente123!')}
            >
              Autocompletar Cliente
            </button>
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => autocompletarDemo('admin@bicicleteria.com', 'Admin123!')}
            >
              Autocompletar Admin
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="alert-error" role="alert">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="checkout-form">
          {esRegistro && (
            <>
              <div className="form-row-2">
                <label>
                  Nombre
                  <input
                    type="text"
                    required
                    autoComplete="given-name"
                    className="input-control"
                    placeholder="Ej. Martín"
                    value={form.nombre}
                    onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  />
                </label>
                <label>
                  Apellido
                  <input
                    type="text"
                    required
                    autoComplete="family-name"
                    className="input-control"
                    placeholder="Ej. Pereyra"
                    value={form.apellido}
                    onChange={(e) => setForm({ ...form, apellido: e.target.value })}
                  />
                </label>
              </div>

              <label>
                Teléfono / WhatsApp <small style={{ color: 'var(--muted)' }}>(Para avisos de envío y taller)</small>
                <input
                  type="tel"
                  autoComplete="tel"
                  className="input-control"
                  placeholder="Ej. 351 555-4321"
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                />
              </label>
            </>
          )}

          <label>
            Correo Electrónico
            <input
              type="email"
              required
              autoComplete="email"
              className="input-control"
              placeholder="tu-correo@ejemplo.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>

          <label>
            Contraseña
            <input
              type="password"
              required
              autoComplete={esRegistro ? 'new-password' : 'current-password'}
              className="input-control"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </label>

          <button type="submit" disabled={cargando} className="btn-primary btn-block">
            {cargando
              ? 'Verificando cuenta...'
              : esRegistro
              ? 'Crear mi Cuenta y Continuar →'
              : 'Ingresar a mi Cuenta →'}
          </button>
        </form>
      </div>
    </div>
  );
}
