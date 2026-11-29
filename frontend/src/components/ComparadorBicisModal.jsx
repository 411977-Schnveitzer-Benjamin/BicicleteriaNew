import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { obtenerImagenProducto } from '../utils/productVisuals';

export default function ComparadorBicisModal({
  abierto,
  bicicletas,
  onQuitarBici,
  onLimpiarTodo,
  onCerrar,
  onAgregarAlCarrito
}) {
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!abierto) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Mover el foco inicial al botón de cerrar del modal
    setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 20);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCerrar();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [abierto, onCerrar]);

  if (!abierto || bicicletas.length === 0) return null;

  // Detecta si una propiedad tiene valores distintos entre las bicicletas comparadas
  const filaTieneDiferencias = (extractor) => {
    if (bicicletas.length < 2) return false;
    const valores = bicicletas.map((b) => String(extractor(b) ?? '—').trim().toLowerCase());
    return new Set(valores).size > 1;
  };

  const filasEspecificaciones = [
    {
      etiqueta: 'Precio Contado / Lista',
      extractor: (b) => b.precioDescuento ?? b.precio,
      render: (b) => (
        <strong className="current-price">
          ${(b.precioDescuento ?? b.precio).toLocaleString('es-AR')}
        </strong>
      )
    },
    {
      etiqueta: 'Código SKU',
      extractor: (b) => b.sku,
      render: (b) => <code>#{b.sku}</code>
    },
    {
      etiqueta: 'Marca Oficial',
      extractor: (b) => b.marcaNombre,
      render: (b) => <strong>{b.marcaNombre || '—'}</strong>
    },
    {
      etiqueta: 'Categoría / Disciplina',
      extractor: (b) => b.categoriaNombre,
      render: (b) => b.categoriaNombre || '—'
    },
    {
      etiqueta: 'Rodado',
      extractor: (b) => b.rodado,
      render: (b) => (b.rodado ? `Rodado ${b.rodado}` : <span className="spec-empty">No especificado</span>)
    },
    {
      etiqueta: 'Talle de Cuadro',
      extractor: (b) => b.talleCuadro,
      render: (b) => (b.talleCuadro ? `Talle ${b.talleCuadro}` : <span className="spec-empty">No especificado</span>)
    },
    {
      etiqueta: 'Material del Cuadro',
      extractor: (b) => b.material,
      render: (b) => b.material || <span className="spec-empty">No especificado</span>
    },
    {
      etiqueta: 'Transmisión (Velocidades)',
      extractor: (b) => b.velocidades,
      render: (b) =>
        b.velocidades ? (
          `${b.velocidades} ${b.velocidades === 1 ? 'velocidad' : 'velocidades'}`
        ) : (
          <span className="spec-empty">No especificado</span>
        )
    },
    {
      etiqueta: 'Peso Declarado',
      extractor: (b) => b.pesoGramos,
      render: (b) =>
        b.pesoGramos ? (
          `${(b.pesoGramos / 1000).toFixed(2)} kg`
        ) : (
          <span className="spec-empty">No especificado</span>
        )
    },
    {
      etiqueta: 'Disponibilidad',
      extractor: (b) => (b.stock > 0 ? 'disponible' : 'agotado'),
      render: (b) => (
        <span className={b.stock > 0 ? 'stock-ok' : 'stock-out'}>
          {b.stock > 0 ? `${b.stock} en stock` : 'Sin stock'}
        </span>
      )
    }
  ];

  return (
    <div
      className="modal-backdrop"
      onClick={onCerrar}
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
    >
      <div className="compare-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="compare-modal-header">
          <div>
            <span className="section-tag">COMPARADOR TÉCNICO · EL CAIRO</span>
            <h3 id="compare-modal-title">
              Comparativa Lado a Lado ({bicicletas.length}{' '}
              {bicicletas.length === 1 ? 'modelo' : 'modelos'})
            </h3>
            <p className="compare-modal-sub">
              Las filas resaltadas indican diferencias técnicas entre los modelos seleccionados.
            </p>
          </div>
          <div className="card-actions-group">
            <button type="button" className="btn-outline btn-sm" onClick={onLimpiarTodo}>
              Vaciar selección
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              className="btn-primary btn-sm"
              onClick={onCerrar}
              aria-label="Cerrar comparador de bicicletas"
            >
              Cerrar ✕
            </button>
          </div>
        </div>

        <div className="compare-table-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th>Especificación</th>
                {bicicletas.map((b) => {
                  const img = obtenerImagenProducto(b);
                  return (
                    <th key={b.id} className="compare-col-header">
                      <div className="compare-thumb-wrap">
                        <img
                          src={img}
                          alt={b.nombre}
                          className="compare-thumb"
                          width="155"
                          height="105"
                          loading="lazy"
                        />
                      </div>
                      <Link
                        to={`/producto/${b.id}`}
                        onClick={onCerrar}
                        className="compare-title-link"
                      >
                        {b.nombre}
                      </Link>
                      <button
                        type="button"
                        className="compare-remove-btn"
                        onClick={() => onQuitarBici(b.id)}
                        aria-label={`Quitar ${b.nombre} de la comparativa`}
                      >
                        Quitar modelo
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {filasEspecificaciones.map((fila) => {
                const difiere = filaTieneDiferencias(fila.extractor);
                return (
                  <tr key={fila.etiqueta} className={difiere ? 'compare-row-diff' : ''}>
                    <td>
                      <strong>{fila.etiqueta}</strong>
                      {difiere && <span className="diff-badge">Difiere</span>}
                    </td>
                    {bicicletas.map((b) => (
                      <td key={b.id}>{fila.render(b)}</td>
                    ))}
                  </tr>
                );
              })}
              <tr>
                <td>
                  <strong>Acción Rápida</strong>
                </td>
                {bicicletas.map((b) => (
                  <td key={b.id}>
                    <button
                      type="button"
                      disabled={b.stock <= 0}
                      onClick={() => onAgregarAlCarrito(b)}
                      className="btn-primary btn-sm"
                    >
                      {b.stock > 0 ? '+ Agregar al Carrito' : 'Sin Stock'}
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
