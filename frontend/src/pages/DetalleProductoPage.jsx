import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import { useCarrito } from '../context/CarritoContext';
import { obtenerImagenProducto } from '../utils/productVisuals';

export default function DetalleProductoPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { agregarAlCarrito, abrirCarrito } = useCarrito();

  const [producto, setProducto] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [imagenActiva, setImagenActiva] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [agregadoMsg, setAgregadoMsg] = useState(false);

  // Estado para la Calculadora Biomecánica de Talle (Altura + Entrepierna reales)
  const [alturaCm, setAlturaCm] = useState(175);
  const [entrepiernaCm, setEntrepiernaCm] = useState(81);
  const calcSectionRef = useRef(null);

  useEffect(() => {
    setCargando(true);
    setCantidad(1);
    setAgregadoMsg(false);
    axiosClient
      .get(`/productos/${id}`)
      .then((res) => {
        setProducto(res.data);
        setImagenActiva(obtenerImagenProducto(res.data));
      })
      .catch(() => setProducto(null))
      .finally(() => setCargando(false));
  }, [id]);

  // Cálculo biomecánico real combinando Altura (55%) y Largo de Entrepierna (45% - factor LeMond 0.665 / 0.226")
  const calcularTalleRecomendado = (altura, entrepierna) => {
    const alt = Number(altura) || 175;
    const ent = Number(entrepierna) || Math.round(alt * 0.46);

    // Índice biomecánico equivalente en cm de estatura ajustado por proporción de pierna
    const estaturaEquivalente = Math.round(alt * 0.55 + (ent / 0.46) * 0.45);
    const cmRutaExacto = Math.round(ent * 0.665);
    const pulgadasMtb = (ent * 0.226).toFixed(1);

    if (estaturaEquivalente < 164) {
      return {
        mtb: 'S',
        pulgadas: `${pulgadasMtb}" (15" - 16")`,
        ruta: `${Math.max(48, Math.min(52, cmRutaExacto))} cm`,
        codigosAceptados: ['XS', 'S', '15', '16', '48', '50', '51', '52', 'JUNIOR'],
        rango: `Altura ${alt} cm · Entrepierna ${ent} cm`
      };
    }
    if (estaturaEquivalente < 176) {
      return {
        mtb: 'M',
        pulgadas: `${pulgadasMtb}" (17" - 18")`,
        ruta: `${Math.max(52, Math.min(55, cmRutaExacto))} cm`,
        codigosAceptados: ['M', '17', '17.5', '18', '52', '53', '54', '55', 'ADULTO'],
        rango: `Altura ${alt} cm · Entrepierna ${ent} cm`
      };
    }
    if (estaturaEquivalente < 186) {
      return {
        mtb: 'L',
        pulgadas: `${pulgadasMtb}" (19" - 20")`,
        ruta: `${Math.max(55, Math.min(58, cmRutaExacto))} cm`,
        codigosAceptados: ['L', '19', '19.5', '20', '56', '57', '58', 'ADULTO'],
        rango: `Altura ${alt} cm · Entrepierna ${ent} cm`
      };
    }
    return {
      mtb: 'XL',
      pulgadas: `${pulgadasMtb}" (21" - 22")`,
      ruta: `${Math.max(58, Math.min(62, cmRutaExacto))} cm`,
      codigosAceptados: ['XL', 'XXL', '21', '22', '58', '59', '60', '61', '62'],
      rango: `Altura ${alt} cm · Entrepierna ${ent} cm`
    };
  };

  // Evalúa si el talle publicado del cuadro (ej. "M", "S / M", "54cm", "18\"") coincide con la recomendación
  const verificarCoincidenciaTalle = (talleProducto, talleRec) => {
    if (!talleProducto) return false;
    const limpio = String(talleProducto).toUpperCase();
    const tokens = limpio
      .replace(/CM|"/g, '')
      .split(/[/,\s-]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    return tokens.some((tk) => talleRec.codigosAceptados.includes(tk));
  };

  const obtenerCompatibilidadRepuesto = (prod) => {
    const marca = (prod.marcaNombre || '').toLowerCase();
    const vel = prod.velocidades;
    if (marca.includes('shimano') && vel === 12) {
      return 'Compatible con transmisiones Shimano Hyperglide+ 12v (Deore M6100, SLX M7100, XT M8100 y XTR M9100).';
    }
    if (marca.includes('shimano') && vel === 11) {
      return 'Compatible con grupos Shimano 11 velocidades (Deore M5100, SLX M7000, XT M8000) y cadenas HG-X11.';
    }
    if (marca.includes('sram') && vel === 12) {
      return 'Compatible con ecosistema SRAM Eagle 12v (SX, NX, GX, X01 y XX1 Eagle). Requiere cadena Eagle 12v.';
    }
    if (vel) {
      return `Componente original ${prod.marcaNombre} homologado para transmisiones indexadas de ${vel} velocidades.`;
    }
    return `Componente original ${prod.marcaNombre} verificado por nuestro laboratorio mecánico en Córdoba.`;
  };

  const handleAgregar = () => {
    if (!producto || producto.stock <= 0) return;
    agregarAlCarrito(producto, cantidad);
    setAgregadoMsg(true);
    setTimeout(() => setAgregadoMsg(false), 3500);
  };

  const irACalculadora = () => {
    calcSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (cargando) {
    return (
      <div className="container page-section">
        <div className="detail-grid" aria-busy="true">
          <div className="hero-flagship-skeleton card-panel" style={{ height: 440 }} />
          <div className="hero-flagship-skeleton card-panel" style={{ height: 440 }} />
        </div>
      </div>
    );
  }

  if (!producto) {
    return (
      <div className="container page-section empty-state card-panel">
        <h2>Artículo no encontrado</h2>
        <p className="subtitle" style={{ margin: '0.5rem auto 1.5rem' }}>
          El producto que buscás no existe o fue dado de baja del catálogo.
        </p>
        <button type="button" onClick={() => navigate(-1)} className="btn-primary">
          ← Volver al catálogo
        </button>
      </div>
    );
  }

  const precioFinal = producto.precioDescuento ?? producto.precio;
  const porcentajeOff =
    producto.precioDescuento && producto.precio > producto.precioDescuento
      ? Math.round(((producto.precio - producto.precioDescuento) / producto.precio) * 100)
      : 0;
  const esBicicleta = producto.tipoProducto === 'Bicicleta';
  const talleRec = calcularTalleRecomendado(alturaCm, entrepiernaCm);
  const coincideTalle = verificarCoincidenciaTalle(producto.talleCuadro, talleRec);

  return (
    <div className="container page-section">
      <nav className="breadcrumb-bar" aria-label="Ruta de navegación">
        <Link to="/">Inicio</Link>
        <span aria-hidden="true">/</span>
        <Link to={esBicicleta ? '/bicicletas' : '/repuestos'}>
          {esBicicleta ? 'Bicicletas' : 'Repuestos'}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="breadcrumb-current" aria-current="page">
          {producto.nombre}
        </span>
      </nav>

      <div className="detail-grid">
        {/* Columna Izquierda: Galería de Imágenes */}
        <div className="detail-gallery">
          <div className="detail-main-image">
            <img
              src={imagenActiva}
              alt={producto.nombre}
              width="560"
              height="420"
            />
            <span className="brand-tag">{producto.marcaNombre}</span>
            {porcentajeOff > 0 && (
              <span className="discount-badge-tag">-{porcentajeOff}% OFF</span>
            )}
          </div>

          {producto.imagenes && producto.imagenes.length > 1 && (
            <div className="detail-thumbnails" role="list" aria-label="Galería de vistas del producto">
              {producto.imagenes.map((img, idx) => (
                <button
                  key={img.id || idx}
                  type="button"
                  className={`thumb-btn ${imagenActiva === img.imagenUrl ? 'thumb-active' : ''}`}
                  onClick={() => setImagenActiva(img.imagenUrl)}
                  aria-label={`Ver imagen ${idx + 1} de ${producto.nombre}`}
                  aria-pressed={imagenActiva === img.imagenUrl}
                >
                  <img
                    src={img.imagenUrl}
                    alt={`Vista ${idx + 1} de ${producto.nombre}`}
                    width="76"
                    height="60"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Columna Derecha: Información Comercial y Compra */}
        <div className="detail-info">
          <div className="detail-top-meta">
            <span className="section-tag" style={{ marginBottom: 0 }}>
              {producto.categoriaNombre} · CÓD #{producto.sku}
            </span>
            <span className={`detail-stock-badge ${producto.stock > 0 ? 'is-available' : 'is-empty'}`}>
              {producto.stock > 0
                ? `✓ ${producto.stock} ${producto.stock === 1 ? 'unidad disponible' : 'unidades disponibles'}`
                : 'Agotado temporalmente'}
            </span>
          </div>

          <h1>{producto.nombre}</h1>

          {/* Píldoras técnicas rápidas + Ancla directa a la Calculadora de Talle */}
          {(producto.rodado || producto.talleCuadro || producto.material || producto.velocidades || esBicicleta) && (
            <div className="detail-quick-pills">
              {producto.rodado && <span className="spec-pill">Rodado {producto.rodado}</span>}
              {producto.talleCuadro && <span className="spec-pill">Talle {producto.talleCuadro}</span>}
              {producto.material && <span className="spec-pill">{producto.material}</span>}
              {producto.velocidades && <span className="spec-pill">{producto.velocidades} velocidades</span>}
              {esBicicleta && (
                <button
                  type="button"
                  className="size-anchor-btn"
                  onClick={irACalculadora}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2 12h20" />
                    <path d="M6 8v8" />
                    <path d="M18 8v8" />
                    <path d="M10 10v4" />
                    <path d="M14 10v4" />
                  </svg>
                  <span>¿Cuál es mi talle? Calcular</span>
                </button>
              )}
            </div>
          )}

          <div className="detail-price-box">
            {producto.precioDescuento && (
              <span className="old-price">${producto.precio.toLocaleString('es-AR')}</span>
            )}
            <div className="detail-price">${precioFinal.toLocaleString('es-AR')}</div>

            <div className="detail-finance-breakdown">
              <div className="finance-row">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                  <line x1="1" y1="10" x2="23" y2="10" />
                </svg>
                <span>
                  Hasta <strong>3 cuotas sin interés</strong> de{' '}
                  <strong>${Math.round(precioFinal / 3).toLocaleString('es-AR')}</strong>
                </span>
              </div>
              <div className="finance-row highlight-transfer">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="12" y1="1" x2="12" y2="23" />
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
                <span>
                  <strong>10% OFF por Transferencia:</strong>{' '}
                  <strong>${Math.round(precioFinal * 0.9).toLocaleString('es-AR')}</strong>
                </span>
              </div>
            </div>
          </div>

          <p className="detail-description">
            {producto.descripcion ||
              'Artículo original con garantía oficial en Bicicleterías El Cairo.'}
          </p>

          {/* Sello de Compatibilidad Técnica para Repuestos Shimano / SRAM */}
          {!esBicicleta && (
            <div className="compatibility-banner">
              <div className="compat-banner-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                <strong>Compatibilidad Técnica Verificada</strong>
              </div>
              <p>{obtenerCompatibilidadRepuesto(producto)}</p>
            </div>
          )}

          {/* Controles de Stock y Carrito (botones táctiles >= 38x38px) */}
          <div className="detail-buy-row">
            <div className="cart-item-controls" aria-label="Selector de cantidad">
              <button
                type="button"
                className="qty-btn"
                disabled={cantidad <= 1 || producto.stock <= 0}
                onClick={() => setCantidad(Math.max(1, cantidad - 1))}
                aria-label="Restar una unidad"
              >
                −
              </button>
              <span className="qty-number" aria-live="polite">
                {cantidad}
              </span>
              <button
                type="button"
                className="qty-btn"
                disabled={cantidad >= producto.stock || producto.stock <= 0}
                onClick={() => setCantidad(Math.min(producto.stock, cantidad + 1))}
                aria-label="Sumar una unidad"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={producto.stock <= 0}
              onClick={handleAgregar}
              className={`btn-primary detail-add-btn ${agregadoMsg ? 'btn-added-ok' : ''}`}
            >
              {producto.stock <= 0
                ? 'Sin Stock Disponible'
                : agregadoMsg
                ? `✓ ${cantidad} u. en tu Carrito`
                : '+ Agregar al Carrito'}
            </button>
          </div>

          {agregadoMsg && (
            <div className="alert-success detail-added-banner" role="status" aria-live="polite">
              <span>
                Se {cantidad === 1 ? 'agregó 1 unidad' : `agregaron ${cantidad} unidades`} al carrito.
              </span>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={abrirCarrito}
              >
                Ver carrito →
              </button>
            </div>
          )}

          {/* Ficha Técnica Estructurada */}
          <div className="tech-specs-card">
            <h3>Ficha de Especificaciones Técnicas</h3>
            <div className="tech-specs-table">
              <div className="tech-spec-row">
                <span>Código de Artículo (SKU)</span>
                <strong><code>#{producto.sku}</code></strong>
              </div>
              <div className="tech-spec-row">
                <span>Marca Oficial</span>
                <strong>{producto.marcaNombre}</strong>
              </div>
              <div className="tech-spec-row">
                <span>Categoría / Rubro</span>
                <strong>{producto.categoriaNombre}</strong>
              </div>
              {producto.rodado && (
                <div className="tech-spec-row">
                  <span>Rodado / Medida</span>
                  <strong>{producto.rodado}</strong>
                </div>
              )}
              {producto.talleCuadro && (
                <div className="tech-spec-row">
                  <span>Talle de Cuadro</span>
                  <strong>Talle {producto.talleCuadro}</strong>
                </div>
              )}
              {producto.material && (
                <div className="tech-spec-row">
                  <span>Material Principal</span>
                  <strong>{producto.material}</strong>
                </div>
              )}
              {producto.velocidades && (
                <div className="tech-spec-row">
                  <span>Velocidades / Transmisión</span>
                  <strong>{producto.velocidades} velocidades</strong>
                </div>
              )}
              {producto.pesoGramos && (
                <div className="tech-spec-row">
                  <span>Peso Declarado</span>
                  <strong>
                    {producto.pesoGramos >= 1000
                      ? `${(producto.pesoGramos / 1000).toFixed(2)} kg (${producto.pesoGramos} g)`
                      : `${producto.pesoGramos} gramos`}
                  </strong>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Calculadora Biomecánica Interactiva de Talle de Cuadro */}
      {esBicicleta && (
        <section
          ref={calcSectionRef}
          className="size-calculator-card card-panel"
          aria-labelledby="size-calc-heading"
        >
          <div className="size-calc-header">
            <div>
              <span className="section-tag">LABORATORIO BIOMECÁNICO · EL CAIRO</span>
              <h2 id="size-calc-heading">Calculadora de Talle de Cuadro ("¿Cuál es mi talle?")</h2>
              <p className="subtitle">
                Ajustá tu estatura total y el largo de tu entrepierna (medida desde el suelo hasta la ingle descalzo) para calcular tu geometría ideal en MTB y Ruta/Gravel.
              </p>
            </div>
          </div>

          <div className="size-calc-body">
            <div className="size-sliders">
              <label className="slider-control-group">
                <div className="slider-label-row">
                  <span>1. Tu Estatura Total</span>
                  <strong className="slider-val-pill">{alturaCm} cm</strong>
                </div>
                <input
                  type="range"
                  min="150"
                  max="202"
                  value={alturaCm}
                  onChange={(e) => setAlturaCm(Number(e.target.value))}
                  className="range-slider"
                />
                <div className="slider-scale-hints">
                  <span>150 cm</span>
                  <span>175 cm</span>
                  <span>202 cm</span>
                </div>
              </label>

              <label className="slider-control-group">
                <div className="slider-label-row">
                  <span>2. Largo de Entrepierna (Suelo a ingle)</span>
                  <strong className="slider-val-pill">{entrepiernaCm} cm</strong>
                </div>
                <input
                  type="range"
                  min="66"
                  max="96"
                  value={entrepiernaCm}
                  onChange={(e) => setEntrepiernaCm(Number(e.target.value))}
                  className="range-slider"
                />
                <div className="slider-scale-hints">
                  <span>66 cm</span>
                  <span>81 cm</span>
                  <span>96 cm</span>
                </div>
              </label>
            </div>

            <div className="size-result-box" aria-live="polite">
              <small>GEOMETRÍA RECOMENDADA ({talleRec.rango})</small>
              <div className="size-badges-row">
                <div className="size-badge-main">
                  <span>Mountain Bike (MTB)</span>
                  <strong>Talle {talleRec.mtb}</strong>
                  <small className="size-sub-measure">{talleRec.pulgadas}</small>
                </div>
                <div className="size-badge-main">
                  <span>Ruta / Gravel / Urbano</span>
                  <strong>{talleRec.ruta}</strong>
                  <small className="size-sub-measure">Fórmula LeMond (0.665)</small>
                </div>
              </div>

              {producto.talleCuadro ? (
                <div className={coincideTalle ? 'match-ok' : 'match-warn'}>
                  {coincideTalle
                    ? `✓ Coincidencia verificada: esta unidad es Talle ${producto.talleCuadro}, ideal para tu estatura (${alturaCm} cm) y entrepierna (${entrepiernaCm} cm).`
                    : `Nota biomecánica: esta unidad publicada es Talle ${producto.talleCuadro}. Para tus medidas (${alturaCm} cm / ${entrepiernaCm} cm de entrepierna) el talle óptimo sugerido es ${talleRec.mtb} (${talleRec.ruta}).`}
                </div>
              ) : (
                <div className="match-ok">
                  Consultanos por WhatsApp para confirmar disponibilidad en Talle {talleRec.mtb} ({talleRec.ruta}) de este modelo.
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
