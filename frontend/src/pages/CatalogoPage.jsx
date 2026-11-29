import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import { useCarrito } from '../context/CarritoContext';
import ComparadorBicisModal from '../components/ComparadorBicisModal';
import { obtenerImagenProducto } from '../utils/productVisuals';

const ITEMS_POR_PAGINA = 24;

export default function CatalogoPage({ seccion = 'Bicicletas' }) {
  const { agregarAlCarrito } = useCarrito();
  const [productos, setProductos] = useState([]);
  const [marcas, setMarcas] = useState([]);
  const [arbolCategorias, setArbolCategorias] = useState([]);

  const [filtroCategoriaId, setFiltroCategoriaId] = useState('');
  const [filtroMarcaId, setFiltroMarcaId] = useState('');
  const [filtroRodado, setFiltroRodado] = useState('');
  const [subTipoRepuesto, setSubTipoRepuesto] = useState('NoBicicleta');
  const [filtroVelocidades, setFiltroVelocidades] = useState('');
  const [ordenamiento, setOrdenamiento] = useState('relevancia');
  const [busqueda, setBusqueda] = useState('');
  const [debouncedBusqueda, setDebouncedBusqueda] = useState('');

  const [paginaActual, setPaginaActual] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);

  // Control de filtros desplegables en móvil y feedback al agregar al carrito
  const [filtrosMovilAbiertos, setFiltrosMovilAbiertos] = useState(false);
  const [idRecienAgregado, setIdRecienAgregado] = useState(null);

  // Estado para el Comparador Lado a Lado de Bicicletas (hasta 3 modelos)
  const [bicisComparar, setBicisComparar] = useState([]);
  const [modalCompararAbierto, setModalCompararAbierto] = useState(false);
  const [avisoComparador, setAvisoComparador] = useState('');

  const esSeccionBicis = seccion === 'Bicicletas';
  const tipoActual = esSeccionBicis ? 'Bicicleta' : subTipoRepuesto;

  // 1. Cargar taxonomía estática (marcas y árbol de categorías) UNA sola vez al montar
  useEffect(() => {
    let activo = true;
    Promise.all([
      axiosClient.get('/categorias/marcas'),
      axiosClient.get('/categorias/arbol')
    ])
      .then(([resMarcas, resArbol]) => {
        if (!activo) return;
        setMarcas(resMarcas.data || []);
        setArbolCategorias(resArbol.data || []);
      })
      .catch(() => {});

    return () => {
      activo = false;
    };
  }, []);

  // 2. Actualización en vivo al escribir: se activa a partir de 2 caracteres
  useEffect(() => {
    const q = busqueda.trim();
    if (q.length === 1) {
      if (debouncedBusqueda) setDebouncedBusqueda('');
      return;
    }

    const timer = setTimeout(() => {
      setDebouncedBusqueda(q.length >= 2 ? q : '');
    }, 260);

    return () => clearTimeout(timer);
  }, [busqueda]);

  // 3. Cargar productos paginados según filtros activos
  const cargarProductos = async (termino = debouncedBusqueda, pagina = paginaActual) => {
    setCargando(true);
    setErrorCarga(false);
    try {
      const params = {
        pagina,
        tamanioPagina: ITEMS_POR_PAGINA
      };
      if (tipoActual) params.tipoProducto = tipoActual;
      if (filtroCategoriaId) params.categoriaId = Number(filtroCategoriaId);
      if (filtroMarcaId) params.marcaId = Number(filtroMarcaId);
      if (filtroRodado) params.rodado = filtroRodado;
      if (filtroVelocidades) params.velocidades = Number(filtroVelocidades);

      const q = (termino || '').trim();
      if (q.length >= 2) params.buscar = q;

      const resProd = await axiosClient.get('/productos', { params });

      if (resProd.data && resProd.data.items) {
        setProductos(resProd.data.items);
        setTotalItems(resProd.data.totalItems);
        setTotalPaginas(Math.max(1, resProd.data.totalPaginas));
        setPaginaActual(resProd.data.paginaActual);
      } else if (Array.isArray(resProd.data)) {
        setProductos(resProd.data);
        setTotalItems(resProd.data.length);
        setTotalPaginas(Math.max(1, Math.ceil(resProd.data.length / ITEMS_POR_PAGINA)));
      }
    } catch {
      setProductos([]);
      setTotalItems(0);
      setTotalPaginas(1);
      setErrorCarga(true);
    } finally {
      setCargando(false);
    }
  };

  // Reiniciar filtros al cambiar entre /bicicletas y /repuestos
  useEffect(() => {
    setFiltroCategoriaId('');
    setFiltroMarcaId('');
    setFiltroRodado('');
    setFiltroVelocidades('');
    setOrdenamiento('relevancia');
    setBusqueda('');
    setDebouncedBusqueda('');
    setSubTipoRepuesto('NoBicicleta');
    setPaginaActual(1);
    setFiltrosMovilAbiertos(false);
  }, [seccion]);

  // Al cambiar filtros o término debounced, consultar desde página 1
  useEffect(() => {
    setPaginaActual(1);
    cargarProductos(debouncedBusqueda, 1);
  }, [seccion, tipoActual, filtroCategoriaId, filtroMarcaId, filtroRodado, filtroVelocidades, debouncedBusqueda]);

  const handleBuscarSubmit = (e) => {
    e.preventDefault();
    const q = busqueda.trim();
    const qFinal = q.length >= 2 ? q : '';
    setDebouncedBusqueda(qFinal);
    setPaginaActual(1);
    cargarProductos(qFinal, 1);
  };

  const limpiarTodosLosFiltros = () => {
    setBusqueda('');
    setDebouncedBusqueda('');
    setFiltroCategoriaId('');
    setFiltroMarcaId('');
    setFiltroRodado('');
    setFiltroVelocidades('');
    setOrdenamiento('relevancia');
    if (!esSeccionBicis) setSubTipoRepuesto('NoBicicleta');
  };

  const cambiarPagina = (nuevaPagina) => {
    const p = Math.max(1, Math.min(totalPaginas, nuevaPagina));
    if (p === paginaActual) return;
    setPaginaActual(p);
    cargarProductos(debouncedBusqueda, p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Subcategorías disponibles según la sección activa
  const subcategoriasDisponibles = useMemo(() => {
    if (!arbolCategorias.length) return [];
    if (esSeccionBicis) {
      const nodoBicis = arbolCategorias.find((c) => c.slug === 'bicicletas');
      return nodoBicis?.subCategorias || [];
    }
    const nodos = arbolCategorias.filter((c) => c.slug !== 'bicicletas');
    return nodos.flatMap((n) => n.subCategorias || []);
  }, [arbolCategorias, esSeccionBicis]);

  // Ordenamiento en cliente de la página activa
  const productosOrdenados = useMemo(() => {
    const copia = [...productos];
    if (ordenamiento === 'precio-asc') {
      return copia.sort((a, b) => (a.precioDescuento ?? a.precio) - (b.precioDescuento ?? b.precio));
    }
    if (ordenamiento === 'precio-desc') {
      return copia.sort((a, b) => (b.precioDescuento ?? b.precio) - (a.precioDescuento ?? a.precio));
    }
    if (ordenamiento === 'nombre-asc') {
      return copia.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    }
    return copia;
  }, [productos, ordenamiento]);

  const cantidadFiltrosActivos = [
    filtroCategoriaId,
    filtroMarcaId,
    filtroRodado,
    filtroVelocidades,
    !esSeccionBicis && subTipoRepuesto !== 'NoBicicleta' ? subTipoRepuesto : ''
  ].filter(Boolean).length;

  const hayCriterioActivo = Boolean(busqueda.trim() || cantidadFiltrosActivos > 0);

  // Generador de botones de paginación con elipsis
  const renderNumerosPagina = () => {
    if (totalPaginas <= 1) return null;
    const paginas = [];
    const delta = 2;
    const rangoIzq = Math.max(1, paginaActual - delta);
    const rangoDer = Math.min(totalPaginas, paginaActual + delta);

    if (rangoIzq > 1) {
      paginas.push(1);
      if (rangoIzq > 2) paginas.push('...');
    }

    for (let i = rangoIzq; i <= rangoDer; i++) {
      paginas.push(i);
    }

    if (rangoDer < totalPaginas) {
      if (rangoDer < totalPaginas - 1) paginas.push('...');
      paginas.push(totalPaginas);
    }

    return paginas.map((num, idx) => {
      if (num === '...') {
        return (
          <span key={`ellipsis-${idx}`} className="pagination-ellipsis" aria-hidden="true">
            …
          </span>
        );
      }
      return (
        <button
          key={`page-${num}`}
          type="button"
          className={`btn-sm pagination-num-btn ${paginaActual === num ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => cambiarPagina(num)}
          aria-label={`Ir a página ${num}`}
          aria-current={paginaActual === num ? 'page' : undefined}
        >
          {num}
        </button>
      );
    });
  };

  const toggleCompararBici = (bici) => {
    setBicisComparar((prev) => {
      const yaEsta = prev.some((x) => x.id === bici.id);
      if (yaEsta) {
        return prev.filter((x) => x.id !== bici.id);
      }
      if (prev.length >= 3) {
        const descartada = prev[0]?.nombre || 'el primer modelo';
        setAvisoComparador(`Máximo 3 modelos: se reemplazó "${descartada.slice(0, 24)}…" por "${bici.nombre.slice(0, 24)}…".`);
        setTimeout(() => setAvisoComparador(''), 3400);
        return [...prev.slice(1), bici];
      }
      return [...prev, bici];
    });
  };

  const handleAgregarRapido = (prod) => {
    agregarAlCarrito(prod, 1);
    setIdRecienAgregado(prod.id);
    setTimeout(() => {
      setIdRecienAgregado((actual) => (actual === prod.id ? null : actual));
    }, 1800);
  };

  // Devuelve solo información real de compatibilidad (sin repetir Marca ni SKU que ya están arriba)
  const obtenerEtiquetaCompatibilidad = (p) => {
    const marca = (p.marcaNombre || '').toLowerCase();
    if (marca.includes('shimano') && p.velocidades) {
      return `Compatible Shimano ${p.velocidades} velocidades`;
    }
    if (p.velocidades) {
      return `Compatible Transmisión ${p.velocidades} velocidades`;
    }
    return null;
  };

  return (
    <div className="container page-section">
      <header className="clean-section-header">
        <div>
          <span className="section-tag">
            {esSeccionBicis
              ? 'SHOWROOM OFICIAL EL CAIRO · CÓRDOBA'
              : 'STOCK OFICIAL · REPUESTOS, CÁMARAS & ACCESORIOS'}
          </span>
          <h1>
            {esSeccionBicis
              ? 'Bicicletas Importadas y Nacionales'
              : 'Repuestos, Cubiertas & Accesorios'}
          </h1>
          <p className="subtitle">
            {esSeccionBicis
              ? 'Modelos Venzo, Oxea, SLP, Firebird y Nacionales (Playeras, Tentación, Rondinella, Cross y Triciclos). Seleccioná de 2 a 3 bicicletas para compararlas lado a lado.'
              : 'Componentes genuinos Shimano, transmisiones, frenos, cámaras y cubiertas clasificados por medida y código oficial.'}
          </p>
        </div>

        {!esSeccionBicis ? (
          <div className="filter-chips" role="tablist" aria-label="Filtrar por tipo de artículo">
            {[
              { id: 'NoBicicleta', label: 'Todos los Rubros' },
              { id: 'Repuesto', label: 'Repuestos & Shimano' },
              { id: 'Cubierta', label: 'Cámaras y Cubiertas' },
              { id: 'Accesorio', label: 'Accesorios e Indumentaria' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={subTipoRepuesto === tab.id}
                className={`chip ${subTipoRepuesto === tab.id ? 'chip-active' : ''}`}
                onClick={() => {
                  setSubTipoRepuesto(tab.id);
                  setFiltroCategoriaId('');
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="filter-chips" role="tablist" aria-label="Filtrar por disciplina de bicicleta">
            <button
              type="button"
              role="tab"
              aria-selected={filtroCategoriaId === ''}
              className={`chip ${filtroCategoriaId === '' ? 'chip-active' : ''}`}
              onClick={() => setFiltroCategoriaId('')}
            >
              Todas las Bicis
            </button>
            {subcategoriasDisponibles.map((sc) => (
              <button
                key={sc.id}
                type="button"
                role="tab"
                aria-selected={String(filtroCategoriaId) === String(sc.id)}
                className={`chip ${String(filtroCategoriaId) === String(sc.id) ? 'chip-active' : ''}`}
                onClick={() => setFiltroCategoriaId(String(sc.id))}
              >
                {sc.nombre}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Barra de Herramientas Principal: Buscador Protagonista + Ordenamiento + Filtros Técnicos */}
      <div className="catalog-controls-panel">
        <div className="catalog-primary-bar">
          <form onSubmit={handleBuscarSubmit} className="catalog-search-form" role="search">
            <svg
              className="search-input-icon"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              className="input-control search-input-with-icon"
              aria-label={
                esSeccionBicis
                  ? 'Buscar bicicletas por modelo, marca o código SKU'
                  : 'Buscar repuestos por nombre, marca o código SKU'
              }
              placeholder={
                esSeccionBicis
                  ? 'Buscar modelo, marca o código SKU (ej. Venzo, Oxea, SLP, 001713)...'
                  : 'Buscar repuesto, medida o código SKU (ej. Shimano, Piñón, 095101)...'
              }
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            {busqueda && (
              <button
                type="button"
                className="search-clear-inline"
                onClick={() => {
                  setBusqueda('');
                  setDebouncedBusqueda('');
                }}
                aria-label="Borrar texto de búsqueda"
              >
                ✕
              </button>
            )}
          </form>

          <div className="catalog-primary-actions">
            <button
              type="button"
              className={`btn-outline mobile-filters-toggle ${filtrosMovilAbiertos ? 'active' : ''}`}
              onClick={() => setFiltrosMovilAbiertos((prev) => !prev)}
              aria-expanded={filtrosMovilAbiertos}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="4" y1="21" x2="4" y2="14" />
                <line x1="4" y1="10" x2="4" y2="3" />
                <line x1="12" y1="21" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12" y2="3" />
                <line x1="20" y1="21" x2="20" y2="16" />
                <line x1="20" y1="12" x2="20" y2="3" />
                <line x1="1" y1="14" x2="7" y2="14" />
                <line x1="9" y1="8" x2="15" y2="8" />
                <line x1="17" y1="16" x2="23" y2="16" />
              </svg>
              <span>Filtros{cantidadFiltrosActivos > 0 ? ` (${cantidadFiltrosActivos})` : ''}</span>
            </button>

            <select
              className="input-control select-sort"
              aria-label="Ordenar productos por"
              value={ordenamiento}
              onChange={(e) => setOrdenamiento(e.target.value)}
            >
              <option value="relevancia">Ordenar: Relevancia</option>
              <option value="precio-asc">Precio: Menor a Mayor</option>
              <option value="precio-desc">Precio: Mayor a Menor</option>
              <option value="nombre-asc">Nombre: A - Z</option>
            </select>

            {hayCriterioActivo && (
              <button
                type="button"
                className="btn-outline btn-clear-all"
                onClick={limpiarTodosLosFiltros}
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </div>

        {/* Fila de Filtros Técnicos (Colapsable en móvil para no empujar los productos bajo el pliegue) */}
        <div className={`catalog-technical-filters ${filtrosMovilAbiertos ? 'filters-open' : ''}`}>
          {!esSeccionBicis && (
            <select
              className="input-control select-brand"
              aria-label="Filtrar por subcategoría o rubro específico"
              value={filtroCategoriaId}
              onChange={(e) => setFiltroCategoriaId(e.target.value)}
            >
              <option value="">Subcategoría: Todas</option>
              {subcategoriasDisponibles.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.nombre}
                </option>
              ))}
            </select>
          )}

          <select
            className="input-control select-brand"
            aria-label="Filtrar por marca oficial"
            value={filtroMarcaId}
            onChange={(e) => setFiltroMarcaId(e.target.value)}
          >
            <option value="">Marca: Todas ({marcas.length})</option>
            {marcas.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre} {m.cantidadProductos ? `(${m.cantidadProductos})` : ''}
              </option>
            ))}
          </select>

          <select
            className="input-control select-brand"
            aria-label="Filtrar por medida de rodado"
            value={filtroRodado}
            onChange={(e) => setFiltroRodado(e.target.value)}
          >
            <option value="">Rodado: Todos</option>
            {['12"', '14"', '16"', '20"', '24"', '26"', '27.5"', '28"', '29"', '700c'].map((r) => (
              <option key={r} value={r}>
                Rodado {r}
              </option>
            ))}
          </select>

          {!esSeccionBicis && (
            <select
              className="input-control select-brand"
              aria-label="Filtrar por cantidad de velocidades"
              value={filtroVelocidades}
              onChange={(e) => setFiltroVelocidades(e.target.value)}
            >
              <option value="">Velocidades: Todas</option>
              {['6', '7', '8', '9', '10', '11', '12', '18', '21', '24'].map((v) => (
                <option key={v} value={v}>
                  {v} velocidades
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Contador de resultados y paginación superior */}
      {!cargando && productosOrdenados.length > 0 && (
        <div className="catalog-results-meta">
          <span>
            Mostrando <strong>{productosOrdenados.length}</strong> de{' '}
            <strong>{totalItems}</strong> artículos en stock
          </span>
          {totalPaginas > 1 && (
            <span>
              Página <strong>{paginaActual}</strong> de <strong>{totalPaginas}</strong>
            </span>
          )}
        </div>
      )}

      {cargando ? (
        <div className="product-grid" aria-busy="true" aria-label="Cargando artículos del catálogo">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="product-card hero-flagship-skeleton" style={{ minHeight: 375 }}>
              <div className="skeleton-media" style={{ height: 210 }} />
              <div className="skeleton-lines">
                <div className="skeleton-line short" />
                <div className="skeleton-line long" />
                <div className="skeleton-line medium" />
              </div>
            </div>
          ))}
        </div>
      ) : errorCarga ? (
        <div className="empty-state card-panel" role="alert">
          <h3>No pudimos conectar con el catálogo</h3>
          <p className="subtitle" style={{ marginBottom: '1.25rem' }}>
            Verificá tu conexión e intentá cargar nuevamente los productos disponibles.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => cargarProductos(debouncedBusqueda, paginaActual)}
          >
            Reintentar carga
          </button>
        </div>
      ) : productosOrdenados.length === 0 ? (
        <div className="empty-state card-panel">
          <h3>No encontramos artículos con esos filtros</h3>
          <p className="subtitle" style={{ marginBottom: '1.25rem' }}>
            Probá quitando alguno de los filtros activos o buscando por otro modelo / código SKU.
          </p>
          {hayCriterioActivo && (
            <button type="button" className="btn-primary" onClick={limpiarTodosLosFiltros}>
              Restablecer todos los filtros
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="product-grid">
            {productosOrdenados.map((p) => {
              const imgPrincipal = obtenerImagenProducto(p);
              const precioFinal = p.precioDescuento ?? p.precio;
              const seleccionadaParaComparar = bicisComparar.some((b) => b.id === p.id);
              const recienAgregado = idRecienAgregado === p.id;
              const compatLabel = !esSeccionBicis ? obtenerEtiquetaCompatibilidad(p) : null;

              return (
                <article key={p.id} className="product-card">
                  <Link to={`/producto/${p.id}`} className="product-image-wrap">
                    <img
                      src={imgPrincipal}
                      alt={p.nombre}
                      width="320"
                      height="220"
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="brand-tag">{p.marcaNombre}</span>
                    {p.precioDescuento && p.precio > p.precioDescuento && (
                      <span className="discount-badge-tag">
                        -{Math.round(((p.precio - p.precioDescuento) / p.precio) * 100)}%
                      </span>
                    )}
                  </Link>

                  <div className="product-body">
                    <div className="product-meta-top">
                      <small className="category-label">{p.categoriaNombre}</small>
                      <small className="sku-code-label">#{p.sku}</small>
                    </div>

                    <h3>
                      <Link to={`/producto/${p.id}`} className="product-title-link">
                        {p.nombre}
                      </Link>
                    </h3>

                    {p.descripcion && (
                      <p className="product-desc-preview">{p.descripcion}</p>
                    )}

                    {(p.rodado || p.talleCuadro || p.material || p.velocidades) && (
                      <div className="specs-row">
                        {p.rodado && <span className="spec-pill">Rodado {p.rodado}</span>}
                        {p.talleCuadro && <span className="spec-pill">Talle {p.talleCuadro}</span>}
                        {p.material && <span className="spec-pill">{p.material}</span>}
                        {p.velocidades && <span className="spec-pill">{p.velocidades}v</span>}
                      </div>
                    )}

                    {compatLabel && (
                      <div className="compat-pill-inline">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <circle cx="12" cy="12" r="3" />
                          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                        </svg>
                        <span>{compatLabel}</span>
                      </div>
                    )}

                    <div className="product-footer">
                      <div>
                        {p.precioDescuento && (
                          <span className="old-price">
                            ${p.precio.toLocaleString('es-AR')}
                          </span>
                        )}
                        <div className="current-price">
                          ${precioFinal.toLocaleString('es-AR')}
                        </div>
                        <small className={p.stock > 0 ? 'stock-ok' : 'stock-out'}>
                          {p.stock > 0 ? `${p.stock} disponibles` : 'Sin stock'}
                        </small>
                      </div>

                      <div className="card-actions-group">
                        {esSeccionBicis && (
                          <button
                            type="button"
                            onClick={() => toggleCompararBici(p)}
                            className={`btn-outline btn-sm compare-toggle-btn ${seleccionadaParaComparar ? 'compare-btn-active' : ''}`}
                            title="Seleccionar modelo para comparar lado a lado"
                            aria-pressed={seleccionadaParaComparar}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M16 3h5v5" />
                              <path d="M4 20L21 3" />
                              <path d="M21 16v5h-5" />
                              <path d="M15 15l6 6" />
                              <path d="M4 4l5 5" />
                            </svg>
                            <span>{seleccionadaParaComparar ? 'Comparando' : 'Comparar'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={p.stock <= 0}
                          onClick={() => handleAgregarRapido(p)}
                          className={`btn-primary btn-sm ${recienAgregado ? 'btn-added-ok' : ''}`}
                        >
                          {p.stock <= 0
                            ? 'Agotado'
                            : recienAgregado
                            ? '✓ Agregado'
                            : '+ Carrito'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPaginas > 1 && (
            <nav className="catalog-pagination" aria-label="Paginación de productos">
              <button
                type="button"
                className="btn-outline btn-sm"
                disabled={paginaActual <= 1}
                onClick={() => cambiarPagina(paginaActual - 1)}
              >
                ← Anterior
              </button>
              {renderNumerosPagina()}
              <button
                type="button"
                className="btn-outline btn-sm"
                disabled={paginaActual >= totalPaginas}
                onClick={() => cambiarPagina(paginaActual + 1)}
              >
                Siguiente →
              </button>
            </nav>
          )}
        </>
      )}

      {/* Barra Flotante Inferior cuando hay Bicicletas seleccionadas para Comparar */}
      {esSeccionBicis && bicisComparar.length > 0 && (
        <div className="floating-compare-bar" role="region" aria-label="Comparador de bicicletas">
          <div className="floating-compare-info">
            <strong className="floating-compare-title">
              Comparador ({bicisComparar.length}/3):
            </strong>
            <div className="floating-compare-pills">
              {bicisComparar.map((b) => (
                <span key={b.id} className="compare-mini-pill">
                  <span>{b.nombre.slice(0, 24)}</span>
                  <button
                    type="button"
                    onClick={() => toggleCompararBici(b)}
                    aria-label={`Quitar ${b.nombre} del comparador`}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
            {avisoComparador && (
              <small className="compare-toast-msg" role="status">
                {avisoComparador}
              </small>
            )}
          </div>
          <div className="card-actions-group">
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => setBicisComparar([])}
            >
              Limpiar
            </button>
            <button
              type="button"
              className="btn-primary btn-sm"
              disabled={bicisComparar.length < 2}
              onClick={() => setModalCompararAbierto(true)}
              title={
                bicisComparar.length < 2
                  ? 'Seleccioná al menos 2 bicicletas para compararlas lado a lado'
                  : 'Abrir tabla comparativa lado a lado'
              }
            >
              {bicisComparar.length < 2
                ? 'Elegí 1 modelo más para comparar'
                : `Comparar ${bicisComparar.length} Modelos →`}
            </button>
          </div>
        </div>
      )}

      {/* Modal Comparador Lado a Lado */}
      <ComparadorBicisModal
        abierto={modalCompararAbierto}
        bicicletas={bicisComparar}
        onQuitarBici={(idBici) =>
          setBicisComparar((prev) => prev.filter((x) => x.id !== idBici))
        }
        onLimpiarTodo={() => {
          setBicisComparar([]);
          setModalCompararAbierto(false);
        }}
        onCerrar={() => setModalCompararAbierto(false)}
        onAgregarAlCarrito={(bici) => handleAgregarRapido(bici)}
      />
    </div>
  );
}
