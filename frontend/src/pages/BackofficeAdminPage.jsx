import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import ConfirmModal from '../components/ConfirmModal';
import { obtenerImagenProducto } from '../utils/productVisuals';

const FORM_INICIAL = {
  categoriaId: '',
  marcaId: '',
  sku: '',
  nombre: '',
  slug: '',
  descripcion: '',
  tipoProducto: 'Bicicleta',
  precio: '',
  precioDescuento: '',
  stock: 5,
  stockMinimoAlerta: 2,
  rodado: '',
  talleCuadro: '',
  material: '',
  velocidades: '',
  pesoGramos: '',
  destacado: false,
  imagenUrl: ''
};

const ESTADOS_TURNO = [
  { id: 'Programado', label: 'Programado' },
  { id: 'EnProceso', label: 'En Proceso' },
  { id: 'Listo', label: 'Listo para Retirar' },
  { id: 'Entregado', label: 'Entregado' }
];

export default function BackofficeAdminPage() {
  // 'metricas' | 'inventario' | 'nuevo' | 'turnos'
  const [tabActiva, setTabActiva] = useState('inventario');

  const [metricas, setMetricas] = useState({
    gananciasVentasProductos: 0,
    gananciasServiciosTaller: 0,
    gananciaTotalAcumulada: 0,
    cantidadOrdenesValidas: 0,
    turnosTallerPendientes: 0,
    alertasStockCritico: [],
    ordenesRecientes: []
  });

  const [productos, setProductos] = useState([]);
  const [marcas, setMarcas] = useState([]);
  const [subcategorias, setSubcategorias] = useState([]);
  const [turnosTaller, setTurnosTaller] = useState([]);

  // Filtros de tabla de inventario
  const [busquedaAdmin, setBusquedaAdmin] = useState('');
  const [filtroTipoAdmin, setFiltroTipoAdmin] = useState('Todos');
  const [paginaAdmin, setPaginaAdmin] = useState(1);

  const [mensaje, setMensaje] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [modalErrorMsg, setModalErrorMsg] = useState('');
  const [guardando, setGuardando] = useState(false);

  // Estado para Alta de Nuevo Producto
  const [nuevoProducto, setNuevoProducto] = useState(FORM_INICIAL);
  const [archivoImagenNuevo, setArchivoImagenNuevo] = useState(null);
  const [previewLocalNuevo, setPreviewLocalNuevo] = useState('');

  // Estado para Edición Completa de Producto Existente (Modal)
  const [productoEditando, setProductoEditando] = useState(null);
  const [archivoImagenEditar, setArchivoImagenEditar] = useState(null);
  const [previewLocalEditar, setPreviewLocalEditar] = useState('');

  // Estado para Eliminación con Confirmación
  const [productoAEliminar, setProductoAEliminar] = useState(null);

  // Generar ObjectURL en vivo cuando el admin selecciona una foto local (Nuevo)
  useEffect(() => {
    if (!archivoImagenNuevo) {
      setPreviewLocalNuevo('');
      return;
    }
    const url = URL.createObjectURL(archivoImagenNuevo);
    setPreviewLocalNuevo(url);
    return () => URL.revokeObjectURL(url);
  }, [archivoImagenNuevo]);

  // Generar ObjectURL en vivo cuando el admin selecciona una foto local (Editar)
  useEffect(() => {
    if (!archivoImagenEditar) {
      setPreviewLocalEditar('');
      return;
    }
    const url = URL.createObjectURL(archivoImagenEditar);
    setPreviewLocalEditar(url);
    return () => URL.revokeObjectURL(url);
  }, [archivoImagenEditar]);

  // Cerrar el modal de edición con la tecla Escape
  useEffect(() => {
    if (!productoEditando) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setProductoEditando(null);
        setModalErrorMsg('');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [productoEditando]);

  const cargarDatosBackoffice = async () => {
    try {
      const [resGanancias, resProductos, resMarcas, resArbol, resTurnos] = await Promise.all([
        axiosClient.get('/ordenes/ganancias'),
        axiosClient.get('/productos', { params: { pagina: 1, tamanioPagina: 1500 } }),
        axiosClient.get('/categorias/marcas'),
        axiosClient.get('/categorias/arbol'),
        axiosClient.get('/taller/turnos').catch(() => ({ data: [] }))
      ]);

      setMetricas(resGanancias.data);
      const listaProd = Array.isArray(resProductos.data)
        ? resProductos.data
        : resProductos.data?.items || [];
      setProductos(listaProd);
      setMarcas(resMarcas.data);
      setTurnosTaller(resTurnos.data || []);

      const todasSubcats = (resArbol.data || []).flatMap((padre) =>
        (padre.subCategorias || []).map((sc) => ({
          ...sc,
          padreNombre: padre.nombre
        }))
      );
      setSubcategorias(todasSubcats);

      if (todasSubcats.length > 0 && !nuevoProducto.categoriaId) {
        setNuevoProducto((prev) => ({
          ...prev,
          categoriaId: todasSubcats[0].id,
          marcaId: resMarcas.data?.[0]?.id || ''
        }));
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.mensaje ||
          'No se pudieron obtener los datos del Backoffice.'
      );
    }
  };

  useEffect(() => {
    cargarDatosBackoffice();
  }, []);

  const construirPayloadProducto = (datos) => {
    const slugGenerado =
      datos.slug?.trim() ||
      `${datos.nombre
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')}-${datos.sku.trim().toLowerCase()}`;

    return {
      categoriaId: Number(datos.categoriaId),
      marcaId: Number(datos.marcaId),
      sku: datos.sku.trim(),
      nombre: datos.nombre.trim(),
      slug: slugGenerado,
      descripcion: datos.descripcion?.trim() || '',
      tipoProducto: datos.tipoProducto,
      precio: Number(datos.precio) || 0,
      precioDescuento:
        datos.precioDescuento !== '' &&
        datos.precioDescuento !== null &&
        Number(datos.precioDescuento) > 0
          ? Number(datos.precioDescuento)
          : null,
      stock: Number(datos.stock) || 0,
      stockMinimoAlerta: Number(datos.stockMinimoAlerta) || 2,
      rodado: datos.rodado?.trim() || null,
      talleCuadro: datos.talleCuadro?.trim() || null,
      material: datos.material?.trim() || null,
      velocidades:
        datos.velocidades !== '' &&
        datos.velocidades !== null &&
        Number(datos.velocidades) > 0
          ? Number(datos.velocidades)
          : null,
      pesoGramos:
        datos.pesoGramos !== '' &&
        datos.pesoGramos !== null &&
        Number(datos.pesoGramos) > 0
          ? Number(datos.pesoGramos)
          : null,
      destacado: Boolean(datos.destacado),
      imagenUrl: datos.imagenUrl?.trim() || null
    };
  };

  // 1. CREAR NUEVO PRODUCTO
  const handleCrearProducto = async (e) => {
    e.preventDefault();
    setMensaje('');
    setErrorMsg('');
    setGuardando(true);

    try {
      const payload = construirPayloadProducto(nuevoProducto);
      const { data: prodCreado } = await axiosClient.post('/productos', payload);

      if (archivoImagenNuevo) {
        const formData = new FormData();
        formData.append('archivo', archivoImagenNuevo);
        await axiosClient.post(
          `/productos/${prodCreado.id}/imagenes?esPrincipal=true`,
          formData,
          {
            headers: { 'Content-Type': 'multipart/form-data' }
          }
        );
      }

      setMensaje(
        `✓ Producto "${prodCreado.nombre}" (SKU: #${prodCreado.sku}) publicado con éxito.`
      );
      setNuevoProducto({
        ...FORM_INICIAL,
        categoriaId: subcategorias[0]?.id || '',
        marcaId: marcas[0]?.id || ''
      });
      setArchivoImagenNuevo(null);
      await cargarDatosBackoffice();
      setTabActiva('inventario');
    } catch (err) {
      setErrorMsg(err.response?.data?.mensaje || 'Error al crear el producto.');
    } finally {
      setGuardando(false);
    }
  };

  // 2. ABRIR MODAL DE EDICIÓN DE PRODUCTO EXISTENTE
  const abrirModalEditar = (prod) => {
    setMensaje('');
    setErrorMsg('');
    setModalErrorMsg('');
    setArchivoImagenEditar(null);
    const imgUrlActual = obtenerImagenProducto(prod);

    setProductoEditando({
      id: prod.id,
      categoriaId: prod.categoriaId,
      marcaId: prod.marcaId,
      sku: prod.sku || '',
      nombre: prod.nombre || '',
      slug: prod.slug || '',
      descripcion: prod.descripcion || '',
      tipoProducto: prod.tipoProducto || 'Repuesto',
      precio: prod.precio ?? '',
      precioDescuento: prod.precioDescuento ?? '',
      stock: prod.stock ?? 0,
      stockMinimoAlerta: prod.stockMinimoAlerta ?? 2,
      rodado: prod.rodado || '',
      talleCuadro: prod.talleCuadro || '',
      material: prod.material || '',
      velocidades: prod.velocidades ?? '',
      pesoGramos: prod.pesoGramos ?? '',
      destacado: Boolean(prod.destacado),
      imagenUrl: imgUrlActual?.startsWith('data:image/svg') ? '' : imgUrlActual || ''
    });
  };

  // 3. GUARDAR CAMBIOS DE PRODUCTO EDITADO
  const handleGuardarEdicion = async (e) => {
    e.preventDefault();
    if (!productoEditando) return;

    setMensaje('');
    setErrorMsg('');
    setModalErrorMsg('');
    setGuardando(true);

    try {
      const payload = construirPayloadProducto(productoEditando);
      await axiosClient.put(`/productos/${productoEditando.id}`, payload);

      if (archivoImagenEditar) {
        const formData = new FormData();
        formData.append('archivo', archivoImagenEditar);
        await axiosClient.post(
          `/productos/${productoEditando.id}/imagenes?esPrincipal=true`,
          formData,
          {
            headers: { 'Content-Type': 'multipart/form-data' }
          }
        );
      }

      setMensaje(
        `✓ Artículo "${productoEditando.nombre}" (SKU: #${productoEditando.sku}) actualizado correctamente.`
      );
      setProductoEditando(null);
      setArchivoImagenEditar(null);
      await cargarDatosBackoffice();
    } catch (err) {
      // Se muestra DENTRO del modal para que no quede oculto detrás del backdrop
      setModalErrorMsg(
        err.response?.data?.mensaje ||
          'No se pudieron guardar los cambios del producto. Verificá los campos obligatorios.'
      );
    } finally {
      setGuardando(false);
    }
  };

  // 4. ACTUALIZAR STOCK RÁPIDO (Actualización optimista en estado local + PATCH)
  const handleActualizarStock = async (productoId, nuevoStock) => {
    const stockValidado = Math.max(0, Number(nuevoStock) || 0);
    setProductos((prev) =>
      prev.map((p) => (p.id === productoId ? { ...p, stock: stockValidado } : p))
    );

    try {
      await axiosClient.patch(`/productos/${productoId}/stock`, {
        cantidadStock: stockValidado
      });
      setMensaje(`✓ Stock actualizado a ${stockValidado} u. para el artículo #${productoId}.`);
    } catch (err) {
      setErrorMsg(err.response?.data?.mensaje || 'No se pudo actualizar el stock.');
      cargarDatosBackoffice();
    }
  };

  // 5. ELIMINAR PRODUCTO CON CONFIRMACIÓN
  const confirmarEliminarProducto = async () => {
    if (!productoAEliminar) return;
    setErrorMsg('');
    try {
      await axiosClient.delete(`/productos/${productoAEliminar.id}`);
      setMensaje(
        `✓ El producto "${productoAEliminar.nombre}" (SKU: #${productoAEliminar.sku}) fue eliminado del catálogo.`
      );
      setProductoAEliminar(null);
      cargarDatosBackoffice();
    } catch (err) {
      setErrorMsg(err.response?.data?.mensaje || 'No se pudo eliminar el producto.');
      setProductoAEliminar(null);
    }
  };

  // 6. ACTUALIZAR ESTADO DE TURNO DE TALLER
  const handleCambiarEstadoTurno = async (turnoId, nuevoEstado) => {
    setTurnosTaller((prev) =>
      prev.map((t) => (t.id === turnoId ? { ...t, estado: nuevoEstado } : t))
    );
    try {
      await axiosClient.patch(`/taller/turnos/${turnoId}`, {
        estado: nuevoEstado
      });
      const label =
        ESTADOS_TURNO.find((e) => e.id === nuevoEstado)?.label || nuevoEstado;
      setMensaje(`✓ Estado del turno #${turnoId} actualizado a "${label}".`);
    } catch (err) {
      setErrorMsg(err.response?.data?.mensaje || 'No se pudo actualizar el turno de taller.');
      cargarDatosBackoffice();
    }
  };

  // Filtrado de productos para la tabla de inventario (en vivo a partir de 2 letras)
  const productosFiltrados = useMemo(() => {
    const q = busquedaAdmin.trim().toLowerCase();
    return productos.filter((p) => {
      const cumpleTipo =
        filtroTipoAdmin === 'Todos'
          ? true
          : filtroTipoAdmin === 'Destacados'
          ? p.destacado
          : filtroTipoAdmin === 'BajoStock'
          ? p.stock <= p.stockMinimoAlerta
          : p.tipoProducto === filtroTipoAdmin;

      if (!cumpleTipo) return false;
      if (!q || q.length < 2) return true;

      return (
        p.nombre.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.marcaNombre || '').toLowerCase().includes(q) ||
        (p.categoriaNombre || '').toLowerCase().includes(q) ||
        (p.descripcion || '').toLowerCase().includes(q)
      );
    });
  }, [productos, busquedaAdmin, filtroTipoAdmin]);

  const porPagina = 40;
  const totalPags = Math.max(1, Math.ceil(productosFiltrados.length / porPagina));
  const pagActual = Math.min(paginaAdmin, totalPags);
  const itemsPagina = productosFiltrados.slice(
    (pagActual - 1) * porPagina,
    pagActual * porPagina
  );

  const obtenerClaseEstado = (estado) => {
    const est = String(estado || '').toLowerCase();
    if (est.includes('listo') || est.includes('entregado')) return 'status-pill-ok';
    if (est.includes('proceso')) return 'status-pill-progress';
    return 'status-pill-scheduled';
  };

  const formatearEstado = (estado) => {
    if (estado === 'EnProceso') return 'En Proceso';
    return estado || 'Programado';
  };

  // Renderizador reutilizable de campos de formulario (Agrupado en 3 bloques con revelación progresiva)
  const renderCamposFormularioProducto = (
    datos,
    setDatos,
    archivo,
    setArchivo,
    previewLocalUrl
  ) => {
    const esBicicleta = datos.tipoProducto === 'Bicicleta';
    const esAccesorio = datos.tipoProducto === 'Accesorio';
    const urlVistaPrevia = previewLocalUrl || datos.imagenUrl || '';

    return (
      <div className="admin-form-sections">
        {/* Bloque 1: Identificación y Clasificación */}
        <div className="admin-form-block">
          <div className="admin-block-header">
            <span className="step-num-badge">1</span>
            <h4>Identificación y Clasificación</h4>
          </div>

          <div className="form-row-3">
            <label>
              Código SKU Oficial
              <input
                type="text"
                required
                className="input-control"
                placeholder="Ej. 001713"
                value={datos.sku}
                onChange={(e) => setDatos({ ...datos, sku: e.target.value })}
              />
            </label>

            <label>
              Tipo de Artículo
              <select
                className="input-control"
                value={datos.tipoProducto}
                onChange={(e) => setDatos({ ...datos, tipoProducto: e.target.value })}
              >
                <option value="Bicicleta">Bicicleta Completa</option>
                <option value="Repuesto">Repuesto / Componente</option>
                <option value="Cubierta">Cámara / Cubierta</option>
                <option value="Accesorio">Accesorio / Indumentaria</option>
              </select>
            </label>

            <label>
              Marca Oficial
              <select
                className="input-control"
                required
                value={datos.marcaId}
                onChange={(e) => setDatos({ ...datos, marcaId: Number(e.target.value) })}
              >
                <option value="" disabled>
                  Seleccionar marca...
                </option>
                {marcas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="form-row-2">
            <label>
              Nombre Comercial del Artículo
              <input
                type="text"
                required
                className="input-control"
                placeholder="Ej. BICICLETA TENTACION ROD. 26 FULL"
                value={datos.nombre}
                onChange={(e) => setDatos({ ...datos, nombre: e.target.value })}
              />
            </label>

            <label>
              Rubro / Subcategoría
              <select
                className="input-control"
                required
                value={datos.categoriaId}
                onChange={(e) =>
                  setDatos({ ...datos, categoriaId: Number(e.target.value) })
                }
              >
                <option value="" disabled>
                  Seleccionar rubro...
                </option>
                {subcategorias.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.padreNombre} › {sc.nombre}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Bloque 2: Precio e Inventario */}
        <div className="admin-form-block">
          <div className="admin-block-header">
            <span className="step-num-badge">2</span>
            <h4>Precio, Oferta e Inventario</h4>
          </div>

          <div className="form-row-3">
            <label>
              Precio de Lista ($)
              <input
                type="number"
                required
                min="0"
                step="any"
                className="input-control"
                value={datos.precio}
                onChange={(e) => setDatos({ ...datos, precio: e.target.value })}
              />
            </label>

            <label>
              Precio Promocional ($) <small style={{ color: 'var(--muted)' }}>(Opcional)</small>
              <input
                type="number"
                min="0"
                step="any"
                className="input-control"
                placeholder="Vacío si no tiene descuento"
                value={datos.precioDescuento}
                onChange={(e) => setDatos({ ...datos, precioDescuento: e.target.value })}
              />
            </label>

            <div className="form-row-2" style={{ gap: '0.65rem' }}>
              <label>
                Stock Actual
                <input
                  type="number"
                  required
                  min="0"
                  className="input-control"
                  value={datos.stock}
                  onChange={(e) => setDatos({ ...datos, stock: e.target.value })}
                />
              </label>
              <label>
                Alerta Mín.
                <input
                  type="number"
                  required
                  min="0"
                  className="input-control"
                  value={datos.stockMinimoAlerta}
                  onChange={(e) =>
                    setDatos({ ...datos, stockMinimoAlerta: e.target.value })
                  }
                />
              </label>
            </div>
          </div>

          <label className="admin-featured-checkbox">
            <input
              type="checkbox"
              checked={Boolean(datos.destacado)}
              onChange={(e) => setDatos({ ...datos, destacado: e.target.checked })}
            />
            <span>Destacar este artículo en la Vitrina Principal (Inicio)</span>
          </label>
        </div>

        {/* Bloque 3: Especificaciones Técnicas (con revelación progresiva según Tipo) & Fotografía */}
        <div className="admin-form-block">
          <div className="admin-block-header">
            <span className="step-num-badge">3</span>
            <h4>Ficha Técnica &amp; Fotografía</h4>
          </div>

          <div className="form-row-3">
            {!esAccesorio && (
              <label>
                Rodado / Medida
                <input
                  type="text"
                  className="input-control"
                  placeholder='Ej. 29", 26", 20", 700c'
                  value={datos.rodado}
                  onChange={(e) => setDatos({ ...datos, rodado: e.target.value })}
                />
              </label>
            )}

            {esBicicleta && (
              <label>
                Talle de Cuadro
                <input
                  type="text"
                  className="input-control"
                  placeholder="Ej. S / M, M / L, 54cm, Junior"
                  value={datos.talleCuadro}
                  onChange={(e) => setDatos({ ...datos, talleCuadro: e.target.value })}
                />
              </label>
            )}

            <label>
              Material Principal
              <input
                type="text"
                className="input-control"
                placeholder="Ej. Aluminio 6061, Acero Hi-Ten"
                value={datos.material}
                onChange={(e) => setDatos({ ...datos, material: e.target.value })}
              />
            </label>

            {(esBicicleta || datos.tipoProducto === 'Repuesto') && (
              <label>
                Velocidades (Transmisión)
                <input
                  type="number"
                  min="1"
                  max="36"
                  className="input-control"
                  placeholder="Ej. 21, 12, 10, 9, 6"
                  value={datos.velocidades}
                  onChange={(e) => setDatos({ ...datos, velocidades: e.target.value })}
                />
              </label>
            )}

            <label>
              Peso Declarado (gramos) <small style={{ color: 'var(--muted)' }}>(Opcional)</small>
              <input
                type="number"
                min="0"
                className="input-control"
                placeholder="Ej. 13400"
                value={datos.pesoGramos}
                onChange={(e) => setDatos({ ...datos, pesoGramos: e.target.value })}
              />
            </label>
          </div>

          <label>
            Descripción Técnica Completa
            <textarea
              rows={3}
              required
              className="input-control"
              placeholder="Describí las especificaciones técnicas, materiales, componentes y uso recomendado..."
              value={datos.descripcion}
              onChange={(e) => setDatos({ ...datos, descripcion: e.target.value })}
            />
          </label>

          <div className="admin-media-upload-grid">
            <div>
              <label>
                URL de la Foto del Artículo (Directa)
                <input
                  type="url"
                  className="input-control"
                  placeholder="https://... o /img/..."
                  value={datos.imagenUrl}
                  onChange={(e) => setDatos({ ...datos, imagenUrl: e.target.value })}
                />
              </label>
              <label style={{ marginTop: '0.75rem', display: 'block' }}>
                O subir archivo de imagen desde tu PC (Cloudinary)
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.avif"
                  className="input-control"
                  onChange={(e) => setArchivo(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <div className="admin-preview-column">
              <small className="admin-preview-label">
                {previewLocalUrl ? 'Vista previa de archivo local' : 'Vista previa de encuadre'}
              </small>
              <div className="admin-image-preview-box">
                {urlVistaPrevia ? (
                  <img
                    src={urlVistaPrevia}
                    alt="Vista previa del artículo"
                  />
                ) : (
                  <span className="admin-no-image-hint">Sin imagen cargada</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="container page-section">
      <header className="clean-section-header">
        <div>
          <span className="section-tag">ADMINISTRACIÓN OFICIAL · EL CAIRO</span>
          <h1>Panel de Control e Inventario</h1>
          <p className="subtitle">
            Gestioná precios, fotos, descripciones, stock en tiempo real y turnos de taller de los{' '}
            {productos.length} artículos del catálogo.
          </p>
        </div>

        <div className="filter-chips" role="tablist" aria-label="Secciones del panel administrador">
          <button
            type="button"
            role="tab"
            aria-selected={tabActiva === 'inventario'}
            className={`chip admin-tab-chip ${tabActiva === 'inventario' ? 'chip-active' : ''}`}
            onClick={() => setTabActiva('inventario')}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
              <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
            <span>Inventario ({productos.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tabActiva === 'nuevo'}
            className={`chip admin-tab-chip ${tabActiva === 'nuevo' ? 'chip-active' : ''}`}
            onClick={() => setTabActiva('nuevo')}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span>Nuevo Producto</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tabActiva === 'metricas'}
            className={`chip admin-tab-chip ${tabActiva === 'metricas' ? 'chip-active' : ''}`}
            onClick={() => setTabActiva('metricas')}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
            <span>Resumen &amp; Ganancias</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tabActiva === 'turnos'}
            className={`chip admin-tab-chip ${tabActiva === 'turnos' ? 'chip-active' : ''}`}
            onClick={() => setTabActiva('turnos')}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
            </svg>
            <span>Turnos Taller ({turnosTaller.length})</span>
          </button>
        </div>
      </header>

      {mensaje && (
        <div className="alert-success" role="status" aria-live="polite">
          {mensaje}
        </div>
      )}
      {errorMsg && (
        <div className="alert-error" role="alert">
          {errorMsg}
        </div>
      )}

      {/* =====================================================================
          VISTA 1: INVENTARIO, FILTROS Y EDICIÓN DE CUALQUIER PRODUCTO
         ===================================================================== */}
      {tabActiva === 'inventario' && (
        <div className="card-panel">
          <div className="admin-inventory-toolbar">
            <div className="catalog-search-form" style={{ maxWidth: 420 }}>
              <svg
                className="search-input-icon"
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
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                className="input-control search-input-with-icon"
                aria-label="Buscar artículo en inventario por código SKU, nombre, marca o rubro"
                placeholder="Buscar por código SKU, nombre, marca o rubro..."
                value={busquedaAdmin}
                onChange={(e) => {
                  setBusquedaAdmin(e.target.value);
                  setPaginaAdmin(1);
                }}
              />
              {busquedaAdmin && (
                <button
                  type="button"
                  className="search-clear-inline"
                  onClick={() => {
                    setBusquedaAdmin('');
                    setPaginaAdmin(1);
                  }}
                  aria-label="Limpiar búsqueda de inventario"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="filter-chips" role="tablist" aria-label="Filtrar inventario por categoría o estado">
              {[
                { id: 'Todos', label: 'Todos' },
                { id: 'Bicicleta', label: 'Bicicletas' },
                { id: 'Repuesto', label: 'Repuestos' },
                { id: 'Cubierta', label: 'Cámaras y Cubiertas' },
                { id: 'Accesorio', label: 'Accesorios' },
                { id: 'Destacados', label: 'Destacados' },
                { id: 'BajoStock', label: 'Bajo Stock' }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={filtroTipoAdmin === f.id}
                  className={`chip ${filtroTipoAdmin === f.id ? 'chip-active' : ''}`}
                  onClick={() => {
                    setFiltroTipoAdmin(f.id);
                    setPaginaAdmin(1);
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="catalog-results-meta">
            <span>
              Mostrando <strong>{itemsPagina.length}</strong> de{' '}
              <strong>{productosFiltrados.length}</strong> artículos filtrados
            </span>
            <span>
              Página <strong>{pagActual}</strong> de <strong>{totalPags}</strong>
            </span>
          </div>

          <div className="stock-table-wrap">
            <table className="stock-table responsive-stack-table">
              <thead>
                <tr>
                  <th>Foto</th>
                  <th>SKU</th>
                  <th>Artículo</th>
                  <th>Clasificación</th>
                  <th>Precio</th>
                  <th>Control de Stock</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {itemsPagina.map((p) => {
                  const foto = obtenerImagenProducto(p);
                  return (
                    <tr key={p.id}>
                      <td data-label="Foto">
                        <div className="admin-table-thumb">
                          <img
                            src={foto}
                            alt={p.nombre}
                            width="56"
                            height="42"
                            loading="lazy"
                          />
                        </div>
                      </td>
                      <td data-label="SKU">
                        <code>#{p.sku}</code>
                        {p.destacado && (
                          <span className="admin-featured-dot" title="Destacado en Inicio">
                            Vitrina
                          </span>
                        )}
                      </td>
                      <td data-label="Artículo">
                        <Link
                          to={`/producto/${p.id}`}
                          className="product-title-link"
                          style={{ fontWeight: 600 }}
                        >
                          {p.nombre}
                        </Link>
                        {p.rodado && (
                          <div className="admin-sub-spec">
                            Rodado {p.rodado} {p.velocidades ? `· ${p.velocidades}v` : ''}
                          </div>
                        )}
                      </td>
                      <td data-label="Clasificación">
                        <span className="spec-pill" style={{ marginRight: 6 }}>
                          {p.tipoProducto}
                        </span>
                        <small style={{ color: 'var(--muted)' }}>{p.categoriaNombre}</small> ·{' '}
                        <strong>{p.marcaNombre}</strong>
                      </td>
                      <td data-label="Precio">
                        {p.precioDescuento ? (
                          <>
                            <span className="old-price">
                              ${p.precio.toLocaleString('es-AR')}
                            </span>
                            <strong style={{ color: 'var(--accent-yellow)' }}>
                              ${p.precioDescuento.toLocaleString('es-AR')}
                            </strong>
                          </>
                        ) : (
                          <strong>${p.precio.toLocaleString('es-AR')}</strong>
                        )}
                      </td>
                      <td data-label="Stock">
                        <div className="admin-stock-stepper">
                          <button
                            type="button"
                            className="qty-btn btn-xs"
                            onClick={() =>
                              handleActualizarStock(p.id, Math.max(0, p.stock - 1))
                            }
                            title="Restar 1 unidad"
                            aria-label={`Restar 1 unidad de ${p.nombre}`}
                          >
                            −
                          </button>
                          <span
                            className={`admin-stock-count ${
                              p.stock <= p.stockMinimoAlerta ? 'stock-out' : 'stock-ok'
                            }`}
                          >
                            {p.stock} u.
                          </span>
                          <button
                            type="button"
                            className="qty-btn btn-xs"
                            onClick={() => handleActualizarStock(p.id, p.stock + 1)}
                            title="Sumar 1 unidad"
                            aria-label={`Sumar 1 unidad a ${p.nombre}`}
                          >
                            +
                          </button>
                          <button
                            type="button"
                            className="btn-outline btn-xs"
                            onClick={() => handleActualizarStock(p.id, p.stock + 5)}
                            title="Sumar 5 unidades al stock"
                          >
                            +5
                          </button>
                        </div>
                      </td>
                      <td data-label="Acciones">
                        <div className="admin-row-actions">
                          <button
                            type="button"
                            className="btn-outline btn-sm"
                            onClick={() => abrirModalEditar(p)}
                            title="Editar todos los datos del producto"
                          >
                            Editar ficha
                          </button>
                          <button
                            type="button"
                            className="btn-danger-outline btn-sm"
                            onClick={() => setProductoAEliminar(p)}
                            title="Dar de baja del catálogo"
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPags > 1 && (
            <nav className="catalog-pagination" aria-label="Paginación de inventario">
              <button
                type="button"
                className="btn-outline btn-sm"
                disabled={pagActual <= 1}
                onClick={() => setPaginaAdmin((prev) => Math.max(1, prev - 1))}
              >
                ← Anterior
              </button>
              <span className="admin-page-indicator">
                Página <strong>{pagActual}</strong> de <strong>{totalPags}</strong>
              </span>
              <button
                type="button"
                className="btn-outline btn-sm"
                disabled={pagActual >= totalPags}
                onClick={() => setPaginaAdmin((prev) => Math.min(totalPags, prev + 1))}
              >
                Siguiente →
              </button>
            </nav>
          )}
        </div>
      )}

      {/* =====================================================================
          VISTA 2: ALTA DE NUEVO PRODUCTO
         ===================================================================== */}
      {tabActiva === 'nuevo' && (
        <form onSubmit={handleCrearProducto} className="card-panel checkout-form">
          <div className="admin-panel-title-group">
            <h2>Publicar Nuevo Artículo en el Catálogo</h2>
            <p className="subtitle">
              Completá los 3 pasos para incorporar una bicicleta, repuesto, cubierta o accesorio a la tienda oficial.
            </p>
          </div>

          {renderCamposFormularioProducto(
            nuevoProducto,
            setNuevoProducto,
            archivoImagenNuevo,
            setArchivoImagenNuevo,
            previewLocalNuevo
          )}

          <div className="admin-form-footer-actions">
            <button
              type="button"
              className="btn-outline"
              onClick={() => setTabActiva('inventario')}
            >
              Cancelar
            </button>
            <button type="submit" disabled={guardando} className="btn-primary">
              {guardando ? 'Publicando artículo...' : 'Publicar Artículo en Catálogo →'}
            </button>
          </div>
        </form>
      )}

      {/* =====================================================================
          VISTA 3: RESUMEN, GANANCIAS, ALERTAS DE STOCK Y ÓRDENES RECIENTES
         ===================================================================== */}
      {tabActiva === 'metricas' && (
        <div className="admin-metrics-stack">
          <div className="kpi-grid">
            <div className="kpi-card">
              <small>Ganancia Total Acumulada</small>
              <strong>${metricas.gananciaTotalAcumulada.toLocaleString('es-AR')}</strong>
            </div>
            <div className="kpi-card">
              <small>Ventas de Catálogo</small>
              <strong>${metricas.gananciasVentasProductos.toLocaleString('es-AR')}</strong>
            </div>
            <div className="kpi-card">
              <small>Ingresos de Taller</small>
              <strong>${metricas.gananciasServiciosTaller.toLocaleString('es-AR')}</strong>
            </div>
            <div className="kpi-card">
              <small>Actividad General</small>
              <strong>
                {metricas.cantidadOrdenesValidas} órdenes · {metricas.turnosTallerPendientes} turnos
              </strong>
            </div>
          </div>

          <div className="form-row-2" style={{ alignItems: 'flex-start' }}>
            {/* Alertas de Stock Crítico */}
            <div className="card-panel">
              <div className="section-header-flex">
                <h3>
                  Alertas de Stock Crítico ({metricas.alertasStockCritico?.length || 0})
                </h3>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => {
                    setFiltroTipoAdmin('BajoStock');
                    setTabActiva('inventario');
                  }}
                >
                  Ver todos en Inventario →
                </button>
              </div>
              {!metricas.alertasStockCritico || metricas.alertasStockCritico.length === 0 ? (
                <p className="subtitle">
                  Todos los artículos superan actualmente el stock mínimo de alerta.
                </p>
              ) : (
                <div className="stock-table-wrap">
                  <table className="stock-table responsive-stack-table">
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th>Artículo</th>
                        <th>Stock</th>
                        <th>Reposición</th>
                      </tr>
                    </thead>
                    <tbody>
                      {metricas.alertasStockCritico.slice(0, 8).map((item) => (
                        <tr key={item.id}>
                          <td data-label="SKU">
                            <code>#{item.sku}</code>
                          </td>
                          <td data-label="Artículo">{item.nombre}</td>
                          <td data-label="Stock">
                            <span className="stock-out">{item.stock} u.</span>
                          </td>
                          <td data-label="Reposición">
                            <button
                              type="button"
                              className="btn-outline btn-sm"
                              onClick={() => handleActualizarStock(item.id, item.stock + 5)}
                            >
                              +5 Stock
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Órdenes de Compra Recientes */}
            <div className="card-panel">
              <div className="section-header-flex">
                <h3>Últimas Órdenes de Compra</h3>
              </div>
              {!metricas.ordenesRecientes || metricas.ordenesRecientes.length === 0 ? (
                <p className="subtitle">
                  Todavía no se registraron órdenes de compra.
                </p>
              ) : (
                <div className="stock-table-wrap">
                  <table className="stock-table responsive-stack-table">
                    <thead>
                      <tr>
                        <th>Orden</th>
                        <th>Cliente</th>
                        <th>Medio de Pago</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {metricas.ordenesRecientes.map((o) => (
                        <tr key={o.id}>
                          <td data-label="Orden">
                            <code>{o.numeroOrden}</code>
                          </td>
                          <td data-label="Cliente">{o.cliente}</td>
                          <td data-label="Pago">
                            <small style={{ color: 'var(--text-secondary)' }}>
                              {o.metodoPago}
                            </small>
                          </td>
                          <td data-label="Total">
                            <strong>${o.montoTotal.toLocaleString('es-AR')}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          VISTA 4: GESTIÓN DE TURNOS DE TALLER
         ===================================================================== */}
      {tabActiva === 'turnos' && (
        <div className="card-panel">
          <div className="admin-panel-title-group">
            <h2>Turnos de Taller Mecánico Agendados</h2>
            <p className="subtitle">
              Actualizá el estado de las bicicletas ingresadas al laboratorio mecánico.
            </p>
          </div>

          {turnosTaller.length === 0 ? (
            <p className="subtitle">No hay turnos de taller registrados por el momento.</p>
          ) : (
            <div className="stock-table-wrap">
              <table className="stock-table responsive-stack-table">
                <thead>
                  <tr>
                    <th>Orden</th>
                    <th>Cliente</th>
                    <th>Servicio / Bicicleta</th>
                    <th>Fecha Programada</th>
                    <th>Importe</th>
                    <th>Estado Actual</th>
                    <th>Actualizar Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {turnosTaller.map((t) => (
                    <tr key={t.id}>
                      <td data-label="Orden">
                        <code>#{t.id}</code>
                      </td>
                      <td data-label="Cliente">
                        <strong>{t.cliente}</strong>
                        <div className="admin-sub-spec">{t.clienteEmail}</div>
                      </td>
                      <td data-label="Servicio / Bici">
                        <strong>{t.servicio}</strong>
                        <div className="admin-sub-spec">{t.detallesBicicleta}</div>
                      </td>
                      <td data-label="Fecha">
                        {new Date(t.fechaProgramada).toLocaleString('es-AR', {
                          dateStyle: 'short',
                          timeStyle: 'short'
                        })}
                      </td>
                      <td data-label="Importe">
                        <strong>${(t.precioFinal || 0).toLocaleString('es-AR')}</strong>
                      </td>
                      <td data-label="Estado">
                        <span className={`status-badge-pill ${obtenerClaseEstado(t.estado)}`}>
                          {formatearEstado(t.estado)}
                        </span>
                      </td>
                      <td data-label="Actualizar">
                        <select
                          className="input-control admin-status-select"
                          aria-label={`Cambiar estado del turno #${t.id}`}
                          value={t.estado}
                          onChange={(e) => handleCambiarEstadoTurno(t.id, e.target.value)}
                        >
                          {ESTADOS_TURNO.map((est) => (
                            <option key={est.id} value={est.id}>
                              {est.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MODAL DE EDICIÓN COMPLETA DE PRODUCTO EXISTENTE
         ===================================================================== */}
      {productoEditando && (
        <div
          className="modal-backdrop"
          onClick={() => setProductoEditando(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <div
            className="compare-modal-card admin-edit-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="compare-modal-header">
              <div>
                <span className="section-tag">
                  EDITAR ARTÍCULO EXISTENTE · ID #{productoEditando.id}
                </span>
                <h2 id="edit-modal-title">Editar: {productoEditando.nombre}</h2>
              </div>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => setProductoEditando(null)}
              >
                ✕ Cerrar
              </button>
            </div>

            {modalErrorMsg && (
              <div className="alert-error" role="alert">
                {modalErrorMsg}
              </div>
            )}

            <form onSubmit={handleGuardarEdicion} className="checkout-form">
              {renderCamposFormularioProducto(
                productoEditando,
                setProductoEditando,
                archivoImagenEditar,
                setArchivoImagenEditar,
                previewLocalEditar
              )}

              <div className="admin-form-footer-actions">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setProductoEditando(null)}
                >
                  Cancelar
                </button>
                <button type="submit" disabled={guardando} className="btn-primary">
                  {guardando ? 'Guardando cambios...' : 'Guardar Cambios del Producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Confirmación al Eliminar Producto del Panel Admin */}
      <ConfirmModal
        abierto={Boolean(productoAEliminar)}
        titulo="¿Eliminar producto del catálogo?"
        mensaje={
          productoAEliminar
            ? `¿Estás seguro de que querés dar de baja el artículo "${productoAEliminar.nombre}" (SKU: #${productoAEliminar.sku})? Dejará de mostrarse en la tienda pública.`
            : ''
        }
        textoConfirmar="Sí, eliminar producto"
        textoCancelar="Cancelar"
        onConfirmar={confirmarEliminarProducto}
        onCancelar={() => setProductoAEliminar(null)}
      />
    </div>
  );
}
