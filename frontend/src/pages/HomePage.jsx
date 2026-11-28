import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import { useCarrito } from '../context/CarritoContext';
import { obtenerImagenProducto } from '../utils/productVisuals';

export default function HomePage() {
  const { agregarAlCarrito } = useCarrito();
  const [destacados, setDestacados] = useState([]);
  const [indiceActivo, setIndiceActivo] = useState(0);
  const [enTransicion, setEnTransicion] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [touchInicioX, setTouchInicioX] = useState(null);

  useEffect(() => {
    axiosClient
      .get('/productos', { params: { soloDestacados: true } })
      .then((res) => {
        const lista = Array.isArray(res.data) ? res.data : (res.data?.items || []);
        if (lista.length > 0) {
          setDestacados(lista);
        }
      })
      .catch(() => setDestacados([]));
  }, []);

  const cambiarSlide = (nuevoIndice) => {
    if (destacados.length <= 1) return;
    setEnTransicion(true);
    setIndiceActivo((nuevoIndice + destacados.length) % destacados.length);
    setTimeout(() => setEnTransicion(false), 680);
  };

  useEffect(() => {
    if (pausado || destacados.length <= 1) return;
    const timer = setInterval(() => {
      cambiarSlide(indiceActivo + 1);
    }, 4200);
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

  return (
    <div className="container home-page">
      {/* 1. Intro Minimalista */}
      <section className="home-intro">
        <span className="home-eyebrow">TIENDA OFICIAL & SERVICE MECÁNICO</span>
        <h1>Pasión por rodar al máximo nivel</h1>
        <p>
          En <strong>Bicicleterías El Cairo</strong> encontrás toda la línea de bicicletas <strong>Venzo</strong>, <strong>Oxea</strong>, <strong>SLP</strong> y Nacionales, junto con repuestos originales <strong>Shimano</strong>, cámaras, cubiertas y accesorios.
        </p>
        <div className="home-cta-group">
          <Link to="/bicicletas" className="btn-primary">
            Ver Bicicletas
          </Link>
          <Link to="/repuestos" className="btn-outline">
            Explorar Repuestos
          </Link>
        </div>
      </section>

      {/* 2. Carrusel de Artículos Destacados con Difuminado en Movimiento */}
      {destacados.length > 0 && (
        <section
          className="carousel-section"
          onMouseEnter={() => setPausado(true)}
          onMouseLeave={() => setPausado(false)}
        >
          <div className="carousel-header">
            <div>
              <span className="section-tag">SELECCIÓN DESTACADA</span>
              <h2>Los mejores artículos de la temporada</h2>
            </div>
            <div className="carousel-arrows">
              <button
                type="button"
                className="carousel-arrow-btn"
                onClick={() => cambiarSlide(indiceActivo - 1)}
                aria-label="Anterior"
              >
                ←
              </button>
              <button
                type="button"
                className="carousel-arrow-btn"
                onClick={() => cambiarSlide(indiceActivo + 1)}
                aria-label="Siguiente"
              >
                →
              </button>
            </div>
          </div>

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
              const imgUrl = obtenerImagenProducto(item);
              const precioFinal = item.precioDescuento ?? item.precio;

              return (
                <article
                  key={item.id}
                  className={`carousel-slide slide-${pos}`}
                  onClick={() => pos !== 'active' && cambiarSlide(idx)}
                >
                  <div className="carousel-image-container">
                    <img src={imgUrl} alt={item.nombre} />
                    <span className="carousel-brand-pill">{item.marcaNombre}</span>
                  </div>

                  <div className="carousel-info">
                    <small className="carousel-category">{item.categoriaNombre}</small>
                    <h3>
                      <Link to={`/producto/${item.id}`} className="product-title-link">
                        {item.nombre}
                      </Link>
                    </h3>

                    <div className="carousel-bottom">
                      <div>
                        {item.precioDescuento && (
                          <span className="old-price">${item.precio.toLocaleString('es-AR')}</span>
                        )}
                        <div className="carousel-price">
                          ${precioFinal.toLocaleString('es-AR')}
                        </div>
                      </div>

                      {pos === 'active' && (
                        <div className="demo-btns" style={{ marginTop: 0 }}>
                          <Link
                            to={`/producto/${item.id}`}
                            className="btn-outline btn-sm"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Ver Ficha
                          </Link>
                          <button
                            type="button"
                            className="btn-primary btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              agregarAlCarrito(item, 1);
                            }}
                          >
                            + Agregar
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="carousel-dots">
            {destacados.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`carousel-dot ${idx === indiceActivo ? 'dot-active' : ''}`}
                onClick={() => cambiarSlide(idx)}
                aria-label={`Ir a ${item.nombre}`}
              />
            ))}
          </div>
        </section>
      )}

      {/* 3. Apartado Institucional: Conocer la Empresa (Sobre Nosotros) */}
      <section className="home-about-section">
        <div className="home-about-header">
          <span className="section-tag">SOBRE NOSOTROS · BICICLETERÍAS EL CAIRO</span>
          <h2>Más de 30 años de pasión, servicio oficial y excelencia mecánica</h2>
          <p className="home-about-lead">
            Desde nuestros inicios como taller artesanal hasta convertirnos en una tienda oficial y centro de service homologado, acompañamos a generaciones de ciclistas con un estándar innegociable: máxima seguridad, componentes genuinos y atención técnica experta.
          </p>
        </div>

        {/* Métricas y Credenciales de la Empresa */}
        <div className="home-about-stats-grid">
          <div className="about-stat-card">
            <span className="stat-number">+30</span>
            <strong className="stat-label">Años de Trayectoria</strong>
            <p className="stat-desc">Compromiso ininterrumpido al servicio de la comunidad ciclista de la región.</p>
          </div>

          <div className="about-stat-card">
            <span className="stat-number">100%</span>
            <strong className="stat-label">Distribuidor Oficial</strong>
            <p className="stat-desc">Punto de venta y service autorizado de Venzo, Oxea, SLP y repuestos originales Shimano.</p>
          </div>

          <div className="about-stat-card">
            <span className="stat-number">+15.000</span>
            <strong className="stat-label">Bicicletas Entregadas</strong>
            <p className="stat-desc">Cada unidad se ensambla, regula y testea minuciosamente en banco de trabajo.</p>
          </div>

          <div className="about-stat-card">
            <span className="stat-number">Oficial</span>
            <strong className="stat-label">Taller Multimarca</strong>
            <p className="stat-desc">Mecánicos certificados en transmisiones indexadas, purgado hidráulico y centrado.</p>
          </div>
        </div>

        {/* Pilares Operativos y Compromiso con el Ciclista */}
        <div className="home-about-pillars">
          <div className="about-pillar-card">
            <div className="pillar-header">
              <span className="pillar-index">01</span>
              <h3>Mecánica de Precisión</h3>
            </div>
            <p>
              Contamos con instrumental de calibración y herramental profesional específico. Cada bicicleta pasa por un control estricto de torques, alineación de cambios y purgado de frenos antes de ser entregada.
            </p>
          </div>

          <div className="about-pillar-card">
            <div className="pillar-header">
              <span className="pillar-index">02</span>
              <h3>Componentes 100% Genuinos</h3>
            </div>
            <p>
              Trabajamos únicamente con repuestos provistos por importadores oficiales y fabricantes autorizados. Cero imitaciones: aseguramos trazabilidad, máxima vida útil y garantía directa de fábrica.
            </p>
          </div>

          <div className="about-pillar-card">
            <div className="pillar-header">
              <span className="pillar-index">03</span>
              <h3>Asesoramiento Biomecánico</h3>
            </div>
            <p>
              Te asesoramos para que encuentres el talle exacto de cuadro, el rodado ideal y los ajustes ergonómicos precisos para tu fisonomía y disciplina (MTB, Ruta, Gravel o Paseo urbano).
            </p>
          </div>
        </div>

        {/* Banner Institucional con Acciones Clave */}
        <div className="home-about-cta">
          <div className="about-cta-text">
            <h4>¿Buscás asesoramiento para tu próxima bici o necesitás service técnico?</h4>
            <p>Agendá un turno online con nuestros mecánicos o descubrí los modelos disponibles en tienda.</p>
          </div>
          <div className="about-cta-actions">
            <Link to="/taller" className="btn-primary">
              Agendar Turno en Taller →
            </Link>
            <Link to="/bicicletas" className="btn-outline">
              Explorar Catálogo Oficial
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

