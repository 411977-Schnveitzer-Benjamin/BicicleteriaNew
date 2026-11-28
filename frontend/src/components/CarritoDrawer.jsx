import { useState, useEffect } from 'react';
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

  // Escuchar tecla Escape y bloquear scroll del body mientras esté abierto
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
      navigate('/login');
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

  // Verificación al quitar el artículo con el tacho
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
          aria-label="Carrito lateral de compras"
        >
          {/* Cabecera del panel */}
          <div className="cart-drawer-header">
            <div className="cart-drawer-title-group">
              <h3>Tu Carrito</h3>
              <span className="cart-drawer-count-badge">
                {cantidadTotalItems} {cantidadTotalItems === 1 ? 'artículo' : 'artículos'}
              </span>
            </div>
            <button
              type="button"
              className="cart-drawer-close-btn"
              onClick={cerrarCarrito}
              aria-label="Cerrar carrito lateral"
            >
              ✕
            </button>
          </div>

          {/* Cuerpo / Lista de productos */}
          {items.length === 0 ? (
            <div className="cart-drawer-empty">
              <div className="cart-drawer-empty-icon">🛒</div>
              <h4>Tu carrito está vacío</h4>
              <p>Descubrí bicicletas de alta gama, componentes Shimano originales y repuestos oficiales.</p>
              <div className="cart-drawer-empty-actions">
                <button
                  type="button"
                  className="btn-primary btn-block"
                  onClick={() => handleNavegar('/bicicletas')}
                >
                  Ver catálogo
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="cart-drawer-items">
                {items.map((item) => (
                  <div key={item.productoId} className="cart-drawer-item">
                    <div className="cart-drawer-item-img-wrap">
                      {item.imagenPrincipal ? (
                        <img
                          src={item.imagenPrincipal}
                          alt={item.nombreProducto}
                          className="cart-drawer-item-img"
                        />
                      ) : (
                        <div className="cart-drawer-item-placeholder">🚲</div>
                      )}
                    </div>

                    <div className="cart-drawer-item-details">
                      <div className="cart-drawer-item-top">
                        <div>
                          {item.marcaNombre && (
                            <span className="cart-drawer-item-brand">{item.marcaNombre}</span>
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
                          title="Quitar artículo"
                          aria-label={`Quitar ${item.nombreProducto}`}
                        >
                          🗑️
                        </button>
                      </div>

                      <div className="cart-drawer-item-bottom">
                        <div className="cart-drawer-qty-controls">
                          <button
                            type="button"
                            className="qty-btn"
                            onClick={() => handleRestarCantidad(item)}
                            aria-label="Restar una unidad"
                          >
                            -
                          </button>
                          <span className="qty-number">{item.cantidad}</span>
                          <button
                            type="button"
                            className="qty-btn"
                            onClick={() => cambiarCantidad(item.productoId, item.cantidad + 1)}
                            aria-label="Sumar una unidad"
                          >
                            +
                          </button>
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
                ))}
              </div>

              {/* Pie / Resumen y Botón de Checkout */}
              <div className="cart-drawer-footer">
                <div className="cart-drawer-shipping-badge">
                  <span>🚀 Envío a domicilio</span>
                  <strong className="free-tag">Bonificado</strong>
                </div>

                <div className="cart-drawer-subtotal-row">
                  <span>Total a pagar</span>
                  <span className="cart-drawer-total-amount">
                    ${totalCarrito.toLocaleString('es-AR')}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleIrACheckout}
                  className="btn-primary btn-block cart-drawer-checkout-btn"
                >
                  {usuario ? 'Iniciar Compra / Checkout →' : 'Iniciar Sesión para Comprar →'}
                </button>

                <div className="cart-drawer-footer-links">
                  <button
                    type="button"
                    onClick={() => handleNavegar('/carrito')}
                    className="cart-drawer-text-btn"
                  >
                    Ver carrito en pantalla completa
                  </button>
                  <span className="cart-drawer-link-divider">·</span>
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
        textoConfirmar="Sí, quitar del carrito"
        textoCancelar="Cancelar"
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
