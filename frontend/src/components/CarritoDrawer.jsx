import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCarrito } from '../context/CarritoContext';
import { useAuth } from '../context/AuthContext';
import ConfirmModal from './ConfirmModal';

export default function CarritoDrawer() {
  const {
    items,
    totalCarrito,
    cantidadTotalItems,
    cambiarCantidad,
    quitarDelCarrito,
    vaciarCarrito,
    carritoAbierto,
    cerrarCarrito
  } = useCarrito();
  const { usuario } = useAuth();
  const navigate = useNavigate();

  // Estados para modal de confirmación
  const [itemAEliminar, setItemAEliminar] = useState(null);
  const [confirmarVaciar, setConfirmarVaciar] = useState(false);
  const closeBtnRef = useRef(null);

  // Escuchar tecla Escape, mover foco inicial y bloquear scroll del body mientras esté abierto
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && carritoAbierto) {
        if (itemAEliminar) {
          setItemAEliminar(null);
          return;
        }
        if (confirmarVaciar) {
          setConfirmarVaciar(false);
          return;
        }
        cerrarCarrito();
      }
    };

    if (carritoAbierto) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
      setTimeout(() => {
        closeBtnRef.current?.focus();
      }, 30);
    } else {
      document.body.style.overflow = '';
      setItemAEliminar(null);
      setConfirmarVaciar(false);
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [carritoAbierto, itemAEliminar, confirmarVaciar, cerrarCarrito]);

  const handleIrACheckout = () => {
    cerrarCarrito();
    if (!usuario) {
      navigate('/login', { state: { from: '/checkout' } });
      return;
    }
    navigate('/checkout');
  };

  const handleNavegar = (ruta) => {
    cerrarCarrito();
    navigate(ruta);
  };

  // Verificación al sacar la última unidad del artículo
  const handleRestarCantidad = (item) => {
    if (item.cantidad <= 1) {
      setItemAEliminar(item);
    } else {
      cambiarCantidad(item.productoId, item.cantidad - 1);
    }
  };

  const handleQuitarClick = (item) => {
    setItemAEliminar(item);
  };

  const confirmarQuitarItem = () => {
    if (!itemAEliminar) return;
    quitarDelCarrito(itemAEliminar.productoId);
    setItemAEliminar(null);
  };

  const confirmarVaciarTodo = () => {
    vaciarCarrito();
    setConfirmarVaciar(false);
  };

  const totalConTransferencia = Math.round(totalCarrito * 0.9);
  const valorCuotaSinInteres = Math.round(totalCarrito / 3);

  return (
    <>
      <div
        className={`cart-drawer-wrapper ${carritoAbierto ? 'cart-drawer-active' : ''}`}
        aria-hidden={!carritoAbierto}
      >
        {/* Fondo semitransparente con blur */}
        <div
          className="cart-drawer-backdrop"
          onClick={cerrarCarrito}
          title="Cerrar carrito"
        />

        {/* Panel lateral desplegable */}
        <aside
          className="cart-drawer-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-drawer-heading"
        >
          {/* Cabecera del panel */}
          <div className="cart-drawer-header">
            <div className="cart-drawer-title-group">
              <h2 id="cart-drawer-heading">Tu Carrito</h2>
              <span className="cart-drawer-count-badge">
                {cantidadTotalItems} {cantidadTotalItems === 1 ? 'artículo' : 'artículos'}
              </span>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              className="cart-drawer-close-btn"
              onClick={cerrarCarrito}
              aria-label="Cerrar carrito lateral"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {/* Cuerpo / Lista de productos */}
          {items.length === 0 ? (
            <div className="cart-drawer-empty">
              <div className="cart-drawer-empty-icon" aria-hidden="true">
                <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="21" r="1.5" />
                  <circle cx="20" cy="21" r="1.5" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>
              </div>
              <h3>Tu carrito está vacío</h3>
              <p>
                Explorá nuestras bicicletas Venzo, Oxea, SLP y Nacionales o sumá componentes originales Shimano.
              </p>
              <div className="cart-drawer-empty-actions">
                <button
                  type="button"
                  className="btn-primary btn-block"
                  onClick={() => handleNavegar('/bicicletas')}
                >
                  Ver Bicicletas
                </button>
                <button
                  type="button"
                  className="btn-outline btn-block"
                  onClick={() => handleNavegar('/repuestos')}
                >
                  Explorar Repuestos
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="cart-drawer-items">
                {items.map((item) => {
                  const topeAlcanzado = item.stockMax && item.cantidad >= item.stockMax;

                  return (
                    <div key={item.productoId} className="cart-drawer-item">
                      <Link
                        to={`/producto/${item.productoId}`}
                        onClick={cerrarCarrito}
                        className="cart-drawer-item-img-wrap"
                      >
                        {item.imagenPrincipal ? (
                          <img
                            src={item.imagenPrincipal}
                            alt={item.nombreProducto}
                            className="cart-drawer-item-img"
                            width="74"
                            height="74"
                            loading="lazy"
                          />
                        ) : (
                          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="5.5" cy="17.5" r="3.5" />
                            <circle cx="18.5" cy="17.5" r="3.5" />
                            <path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm-3 11.5V14l-3-3 4-3 2 3h2" />
                          </svg>
                        )}
                      </Link>

                      <div className="cart-drawer-item-details">
                        <div className="cart-drawer-item-top">
                          <div>
                            {item.marcaNombre && (
                              <span className="cart-drawer-item-brand">
                                {item.marcaNombre}
                                {item.sku ? ` · #${item.sku}` : ''}
                              </span>
                            )}
                            <Link
                              to={`/producto/${item.productoId}`}
                              onClick={cerrarCarrito}
                              className="cart-drawer-item-title"
                            >
                              {item.nombreProducto}
                            </Link>
                          </div>
                          <button
                            type="button"
                            className="cart-drawer-item-remove"
                            onClick={() => handleQuitarClick(item)}
                            title="Quitar artículo del carrito"
                            aria-label={`Quitar ${item.nombreProducto} del carrito`}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                          </button>
                        </div>

                        <div className="cart-drawer-item-bottom">
                          <div className="cart-drawer-qty-wrap">
                            <div className="cart-drawer-qty-controls">
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() => handleRestarCantidad(item)}
                                aria-label={`Restar una unidad de ${item.nombreProducto}`}
                              >
                                −
                              </button>
                              <span className="qty-number">{item.cantidad}</span>
                              <button
                                type="button"
                                className="qty-btn"
                                disabled={Boolean(topeAlcanzado)}
                                onClick={() =>
                                  cambiarCantidad(item.productoId, item.cantidad + 1)
                                }
                                title={topeAlcanzado ? `Stock máximo disponible (${item.stockMax} u.)` : 'Sumar una unidad'}
                                aria-label={`Sumar una unidad de ${item.nombreProducto}`}
                              >
                                +
                              </button>
                            </div>
                            {topeAlcanzado && (
                              <small className="cart-max-stock-hint">Máx. stock</small>
                            )}
                          </div>

                          <div className="cart-drawer-item-price">
                            <strong>
                              ${(item.precioUnitario * item.cantidad).toLocaleString('es-AR')}
                            </strong>
                            {item.cantidad > 1 && (
                              <small>${item.precioUnitario.toLocaleString('es-AR')} c/u</small>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pie / Resumen y Botón de Checkout */}
              <div className="cart-drawer-footer">
                <div className="cart-drawer-shipping-badge">
                  <span className="shipping-badge-left">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="1" y="3" width="15" height="13" />
                      <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                      <circle cx="5.5" cy="18.5" r="2.5" />
                      <circle cx="18.5" cy="18.5" r="2.5" />
                    </svg>
                    <span>Envío a domicilio</span>
                  </span>
                  <strong className="free-tag">Bonificado</strong>
                </div>

                <div className="cart-drawer-subtotal-row">
                  <span>
                    Total ({cantidadTotalItems}{' '}
                    {cantidadTotalItems === 1 ? 'artículo' : 'artículos'})
                  </span>
                  <span className="cart-drawer-total-amount">
                    ${totalCarrito.toLocaleString('es-AR')}
                  </span>
                </div>

                <div className="cart-drawer-finance-hints">
                  <span>
                    3 cuotas sin interés de{' '}
                    <strong>${valorCuotaSinInteres.toLocaleString('es-AR')}</strong>
                  </span>
                  <span className="transfer-hint">
                    10% OFF Transferencia:{' '}
                    <strong>${totalConTransferencia.toLocaleString('es-AR')}</strong>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleIrACheckout}
                  className="btn-primary btn-block cart-drawer-checkout-btn"
                >
                  {usuario ? 'Finalizar Compra (Checkout) →' : 'Iniciar Sesión para Comprar →'}
                </button>

                <div className="cart-drawer-footer-links">
                  <button
                    type="button"
                    onClick={cerrarCarrito}
                    className="cart-drawer-text-btn"
                  >
                    ← Seguir comprando
                  </button>
                  <span className="cart-drawer-link-divider" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setConfirmarVaciar(true)}
                    className="cart-drawer-text-btn danger"
                  >
                    Vaciar carrito
                  </button>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Modal de confirmación al quitar un artículo (por tacho o por restar la última unidad) */}
      <ConfirmModal
        abierto={Boolean(itemAEliminar)}
        titulo="¿Quitar artículo del carrito?"
        mensaje={
          itemAEliminar
            ? `¿Estás seguro de que querés quitar "${itemAEliminar.nombreProducto}" de tu carrito de compras?`
            : ''
        }
        textoConfirmar="Sí, quitar artículo"
        textoCancelar="Conservar"
        onConfirmar={confirmarQuitarItem}
        onCancelar={() => setItemAEliminar(null)}
      />

      {/* Modal de confirmación al vaciar todo el carrito */}
      <ConfirmModal
        abierto={confirmarVaciar}
        titulo="¿Vaciar todo el carrito?"
        mensaje="Esta acción quitará todos los productos que agregaste a tu carrito. ¿Deseás continuar?"
        textoConfirmar="Sí, vaciar carrito"
        textoCancelar="Cancelar"
        onConfirmar={confirmarVaciarTodo}
        onCancelar={() => setConfirmarVaciar(false)}
      />
    </>
  );
}
