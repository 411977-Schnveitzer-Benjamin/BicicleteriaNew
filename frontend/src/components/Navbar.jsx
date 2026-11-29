import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCarrito } from '../context/CarritoContext';
import LogoElCairo from './LogoElCairo';

export default function Navbar() {
  const { usuario, esAdmin, logout } = useAuth();
  const { cantidadTotalItems, abrirCarrito } = useCarrito();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const headerRef = useRef(null);

  // Cerrar el menú móvil automáticamente al cambiar de ruta
  useEffect(() => {
    setMenuAbierto(false);
  }, [location.pathname]);

  // Cerrar el menú móvil con tecla Escape o haciendo clic fuera del header
  useEffect(() => {
    if (!menuAbierto) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMenuAbierto(false);
      }
    };

    const handleClickOutside = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setMenuAbierto(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [menuAbierto]);

  const handleLogout = () => {
    setMenuAbierto(false);
    logout();
    navigate('/');
  };

  return (
    <header className="navbar" ref={headerRef}>
      <div className="navbar-inner">
        <Link to="/" className="brand-logo" title="Bicicleterías El Cairo">
          <LogoElCairo height={44} />
        </Link>

        <nav
          className={`nav-links ${menuAbierto ? 'nav-links-open' : ''}`}
          aria-label="Navegación principal"
        >
          <NavLink to="/" end>Inicio</NavLink>
          <NavLink to="/bicicletas">Bicicletas</NavLink>
          <NavLink to="/repuestos">Repuestos</NavLink>
          <NavLink to="/taller">Taller Mecánico</NavLink>
          {esAdmin && (
            <NavLink to="/admin" className="admin-badge-link">
              Panel Admin
            </NavLink>
          )}

          {/* Bloque de usuario visible dentro del menú desplegable en móviles */}
          <div className="nav-mobile-user">
            {usuario ? (
              <div className="nav-mobile-user-row">
                <div>
                  <strong>{usuario.nombreCompleto}</strong>
                  <small>{usuario.rol}</small>
                </div>
                <button type="button" onClick={handleLogout} className="btn-outline btn-sm">
                  Salir
                </button>
              </div>
            ) : (
              <Link to="/login" className="btn-primary btn-sm" style={{ width: '100%' }}>
                Iniciar Sesión / Registrarme
              </Link>
            )}
          </div>
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="cart-btn"
            onClick={abrirCarrito}
            aria-label={`Abrir carrito de compras (${cantidadTotalItems} artículos)`}
          >
            <svg
              className="cart-icon-svg"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="9" cy="21" r="1.5" />
              <circle cx="20" cy="21" r="1.5" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            <span className="cart-label-text">Carrito</span>
            {cantidadTotalItems > 0 && (
              <span className="cart-badge">{cantidadTotalItems}</span>
            )}
          </button>

          <div className="nav-desktop-auth">
            {usuario ? (
              <div className="user-pill">
                <span className="user-name">
                  {usuario.nombreCompleto.split(' ')[0]}
                  <small>{usuario.rol}</small>
                </span>
                <button type="button" onClick={handleLogout} className="btn-outline btn-sm">
                  Salir
                </button>
              </div>
            ) : (
              <Link to="/login" className="btn-primary btn-sm">
                Ingresar
              </Link>
            )}
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMenuAbierto((prev) => !prev)}
            aria-label={menuAbierto ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
            aria-expanded={menuAbierto}
          >
            {menuAbierto ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
