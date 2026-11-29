import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import { useCarrito } from '../context/CarritoContext';
import { obtenerImagenProducto } from '../utils/productVisuals';

export default function HomePage() {
  const { agregarAlCarrito } = useCarrito();
  const [destacados, setDestacados] = useState([]);
  const [cargandoDestacados, setCargandoDestacados] = useState(true);
  const [indiceActivo, setIndiceActivo] = useState(0);
  const [enTransicion, setEnTransicion] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [touchInicioX, setTouchInicioX] = useState(null);
  const [idRecienAgregado, setIdRecienAgregado] = useState(null);

  useEffect(() => {
    let activo = true;
    setCargandoDestacados(true);
    axiosClient
      .get('/productos', { params: { soloDestacados: true } })
      .then((res) => {
        if (!activo) return;
        const lista = Array.isArray(res.data) ? res.data : (res.data?.items || []);
        if (lista.length > 0) {
          setDestacados(lista);
        }
      })
      .catch(() => {
        if (activo) setDestacados([]);
      })
      .finally(() => {
        if (activo) setCargandoDestacados(false);
      });

    return () => {
      activo = false;
    };
  }, []);

  const cambiarSlide = (nuevoIndice) => {
    if (destacados.length <= 1) return;
    setEnTransicion(true);
    setIndiceActivo((nuevoIndice + destacados.length) % destacados.length);
    setTimeout(() => setEnTransicion(false), 620);
  };

  useEffect(() => {
    if (pausado || destacados.length <= 1) return;
    const prefiereMovimientoReducido =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefiereMovimientoReducido) return;

    const timer = setInterval(() => {
      cambiarSlide(indiceActivo + 1);
    }, 4600);
    return () => clearInterval(timer);
  }, [indiceActivo, pausado, destacados.length]);

  const obtenerPosicionSlide = (index) => {
    const total = destacados.length;
    if (total === 0) return 'hidden';
    if (index === indiceActivo) return 'active';
    if (index === (indiceActivo - 1 + total) % total) return 'prev';
    if (index === (indiceActivo + 1) % total) return 'next';
    return 'hidden';
  };

  const handleAgregarRapido = (item, e) => {
    if (e) e.stopPropagation();
    agregarAlCarrito(item, 1);
    setIdRecienAgregado(item.id);
    setTimeout(() => {
      setIdRecienAgregado((actual) => (actual === item.id ? null : actual));
    }, 1800);
  };

  const handleKeyDownCarrusel = (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      cambiarSlide(indiceActivo - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      cambiarSlide(indiceActivo + 1);
    }
  };

  return (
    <div className="home-page">
      {/* 1. Hero Centrado Full-Width con Banner de Fondo y Tipografías Actuales */}
      <section className="home-hero-banner">
        <div className="container">
          <div className="home-hero-banner-content">
            <div className="hero-status-pill">
              <span className="status-dot" aria-hidden="true" />
              <span>TIENDA OFICIAL &amp; TALLER HOMOLOGADO · CÓRDOBA</span>
            </div>

            <h1>PASIÓN POR RODAR AL MÁXIMO NIVEL</h1>

            <p className="home-hero-lead">
              En <strong>Bicicleterías El Cairo</strong> encontrás toda la línea de bicicletas{' '}
              <strong>Venzo</strong>, <strong>Oxea</strong>, <strong>SLP</strong> y Nacionales, junto con repuestos originales{' '}
              <strong>Shimano</strong>, cámaras, cubiertas y laboratorio mecánico de precisión.
            </p>

            <div className="home-cta-group">
              <Link to="/bicicletas" className="btn-primary btn-lg">
                <span>Ver Catálogo de Bicicletas</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </Link>
              <Link to="/repuestos" className="btn-outline btn-lg">
                Explorar Repuestos &amp; Shimano
              </Link>
            </div>

            {/* Barra de garantías rápidas */}
            <div className="hero-trust-strip">
              <div className="hero-trust-item">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                  <line x1="1" y1="10" x2="23" y2="10" />
                </svg>
                <span><strong>3 cuotas sin interés</strong> o 10% OFF transf.</span>
              </div>
              <div className="hero-trust-item">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span><strong>100% Genuino</strong> con garantía oficial</span>
              </div>
              <div className="hero-trust-item">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                </svg>
                <span><strong>Armado y calibrado</strong> en banco propio</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container">
      {/* 2. Carrusel de Artículos Destacados (Con reserva de espacio sin salto CLS) */}
      {(cargandoDestacados || destacados.length > 0) && (
        <section
          className="carousel-section"
          onMouseEnter={() => setPausado(true)}
          onMouseLeave={() => setPausado(false)}
          onFocusCapture={() => setPausado(true)}
          onBlurCapture={() => setPausado(false)}
          onKeyDown={handleKeyDownCarrusel}
          aria-label="Carrusel de artículos destacados"
        >
          <div className="carousel-header">
            <div>
              <span className="section-tag">VITRINA DE TEMPORADA</span>
              <h2>Selección Destacada en Tienda</h2>
            </div>
            <div className="carousel-arrows">
              <button
                type="button"
                className="carousel-arrow-btn"
                onClick={() => cambiarSlide(indiceActivo - 1)}
                aria-label="Artículo destacado anterior"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="19" y1="12" x2="5" y2="12" />
                  <polyline points="12 19 5 12 12 5" />
                </svg>
              </button>
              <button
                type="button"
                className="carousel-arrow-btn"
                onClick={() => cambiarSlide(indiceActivo + 1)}
                aria-label="Siguiente artículo destacado"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
            </div>
          </div>

          {cargandoDestacados ? (
            <div className="carousel-stage">
              <div className="carousel-slide slide-active hero-flagship-skeleton" style={{ height: 390 }} />
            </div>
          ) : (
            <>
              <div
                className={`carousel-stage ${enTransicion ? 'is-moving' : ''}`}
                onTouchStart={(e) => setTouchInicioX(e.touches[0]?.clientX ?? null)}
                onTouchEnd={(e) => {
                  if (touchInicioX === null) return;
                  const finX = e.changedTouches[0]?.clientX ?? touchInicioX;
                  const delta = touchInicioX - finX;
                  if (Math.abs(delta) > 40) {
                    cambiarSlide(delta > 0 ? indiceActivo + 1 : indiceActivo - 1);
                  }
                  setTouchInicioX(null);
                }}
              >
                {destacados.map((item, idx) => {
                  const pos = obtenerPosicionSlide(idx);
                  const esActivo = pos === 'active';
                  const imgUrl = obtenerImagenProducto(item);
                  const precioFinal = item.precioDescuento ?? item.precio;
                  const recienAgregado = idRecienAgregado === item.id;

                  return (
                    <article
                      key={item.id}
                      className={`carousel-slide slide-${pos}`}
                      aria-hidden={!esActivo}
                      onClick={() => !esActivo && cambiarSlide(idx)}
                    >
                      <div className="carousel-image-container">
                        <img
                          src={imgUrl}
                          alt={item.nombre}
                          width="480"
                          height="255"
                          loading={idx === 0 ? 'eager' : 'lazy'}
                          decoding="async"
                        />
                        <span className="carousel-brand-pill">{item.marcaNombre}</span>
                        <span className="carousel-sku-pill">#{item.sku}</span>
                      </div>

                      <div className="carousel-info">
                        <small className="carousel-category">
                          {item.categoriaNombre}
                          {item.rodado ? ` · Rodado ${item.rodado}` : ''}
                        </small>
                        <h3>
                          <Link
                            to={`/producto/${item.id}`}
                            className="product-title-link"
                            tabIndex={esActivo ? 0 : -1}
                          >
                            {item.nombre}
                          </Link>
                        </h3>

                        <div className="carousel-bottom">
                          <div>
                            {item.precioDescuento && (
                              <span className="old-price">
                                ${item.precio.toLocaleString('es-AR')}
                              </span>
                            )}
                            <div className="carousel-price">
                              ${precioFinal.toLocaleString('es-AR')}
                            </div>
                          </div>

                          {esActivo && (
                            <div className="card-actions-group">
                              <Link
                                to={`/producto/${item.id}`}
                                className="btn-outline btn-sm"
                                onClick={(e) => e.stopPropagation()}
                              >
                                Ver Ficha
                              </Link>
                              <button
                                type="button"
                                className={`btn-primary btn-sm ${recienAgregado ? 'btn-added-ok' : ''}`}
                                onClick={(e) => handleAgregarRapido(item, e)}
                              >
                                {recienAgregado ? '✓ Agregado' : '+ Agregar'}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="carousel-dots" role="tablist" aria-label="Selector de artículo destacado">
                {destacados.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === indiceActivo}
                    className={`carousel-dot-btn ${idx === indiceActivo ? 'dot-active' : ''}`}
                    onClick={() => cambiarSlide(idx)}
                    aria-label={`Ver ${item.nombre}`}
                  >
                    <span className="carousel-dot-indicator" />
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* 4. Apartado Institucional: Autoridad Mecánica y Trayectoria */}
      <section className="home-about-section">
        <div className="home-authority-banner">
          <div className="authority-copy">
            <span className="section-tag">TRAYECTORIA &amp; RESPALDO OFICIAL · AV. COLÓN 1450</span>
            <h2>Más de 30 años de ingeniería mecánica y pasión ciclista</h2>
            <p className="home-about-lead">
              Desde nuestros inicios como taller artesanal hasta convertirnos en tienda oficial y centro de service homologado en Córdoba, cada bicicleta que sale de nuestro banco de trabajo se entrega regulada, torqueada y lista para rodar.
            </p>
          </div>

          <div className="authority-metrics-strip">
            <div className="authority-metric">
              <span className="stat-number">+30</span>
              <strong className="stat-label">Años en Córdoba</strong>
              <span className="stat-sub">Trayectoria ininterrumpida</span>
            </div>
            <div className="authority-metric">
              <span className="stat-number">+15K</span>
              <strong className="stat-label">Bicis Entregadas</strong>
              <span className="stat-sub">Calibradas en banco propio</span>
            </div>
            <div className="authority-metric">
              <span className="stat-number">100%</span>
              <strong className="stat-label">Stock Genuino</strong>
              <span className="stat-sub">Shimano, Venzo, Oxea, SLP</span>
            </div>
          </div>
        </div>

        {/* Pilares Operativos con Iconografía Técnica SVG */}
        <div className="home-about-pillars">
          <div className="about-pillar-card">
            <div className="pillar-header">
              <span className="pillar-icon-badge" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                </svg>
              </span>
              <h3>Mecánica de Precisión</h3>
            </div>
            <p>
              Instrumental de calibración específico para alineación de fusibles, indexado de transmisiones de 6 a 12 velocidades, purgado hidráulico y centrado milimétrico.
            </p>
          </div>

          <div className="about-pillar-card">
            <div className="pillar-header">
              <span className="pillar-icon-badge" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <polyline points="9 12 11 14 15 10" />
                </svg>
              </span>
              <h3>Componentes 100% Genuinos</h3>
            </div>
            <p>
              Trabajamos directo con importadores oficiales. Cero imitaciones: aseguramos trazabilidad, máxima vida útil de cadena/piñón y garantía directa de fábrica.
            </p>
          </div>

          <div className="about-pillar-card">
            <div className="pillar-header">
              <span className="pillar-icon-badge" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 12h20" />
                  <path d="M6 8v8" />
                  <path d="M18 8v8" />
                  <path d="M10 10v4" />
                  <path d="M14 10v4" />
                </svg>
              </span>
              <h3>Asesoramiento Biomecánico</h3>
            </div>
            <p>
              Calculá tu talle exacto de cuadro según tu altura y entrepierna en cada ficha de bicicleta, o recibí asesoramiento personalizado para MTB, Ruta, Gravel o Urbano.
            </p>
          </div>
        </div>

        {/* Banner Institucional con Acciones Clave */}
        <div className="home-about-cta">
          <div className="about-cta-text">
            <h3>¿Necesitás poner a punto tu bicicleta o elegir tu próximo cuadro?</h3>
            <p>Reservas online de taller sin esperas y catálogo oficial actualizado en tiempo real.</p>
          </div>
          <div className="about-cta-actions">
            <Link to="/taller" className="btn-primary">
              Agendar Turno en Taller →
            </Link>
            <Link to="/bicicletas" className="btn-outline">
              Comparar Bicicletas
            </Link>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}
