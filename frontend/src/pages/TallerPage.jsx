import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

const SERVICIOS_DEMO = [
  {
    id: 1,
    nombre: 'Service Completo General',
    descripcion:
      'Desarme íntegro, lavado por ultrasonido de transmisión, centrado de ruedas, lubricación con grasa de teflón y ajuste fino de cambios y frenos.',
    precioBase: 45000,
    duracionEstimadaMinutos: 180
  },
  {
    id: 2,
    nombre: 'Regulación de Cambios (Shimano / L-TWOO / Sensah)',
    descripcion:
      'Alineación de fusible con galga, tensión de cable/indexado y regulación de topes (H/L/B-tension) en transmisiones de 6 a 12 velocidades.',
    precioBase: 15000,
    duracionEstimadaMinutos: 45
  },
  {
    id: 3,
    nombre: 'Purgado de Frenos Hidráulicos',
    descripcion:
      'Recambio de líquido mineral o DOT, limpieza de pistones de cálipers y descontaminación de pastillas y rotores (por freno).',
    precioBase: 18000,
    duracionEstimadaMinutos: 60
  }
];

const HORARIOS_TALLER = ['09:00', '10:30', '12:00', '15:00', '16:30', '18:00'];
const STORAGE_KEY_BORRADOR = 'elcairo_taller_borrador';

function obtenerFechaMinimaISO() {
  const hoy = new Date();
  // Si ya pasaron las 18:00 o es domingo, sugerir el día siguiente hábil
  if (hoy.getHours() >= 18) {
    hoy.setDate(hoy.getDate() + 1);
  }
  if (hoy.getDay() === 0) {
    hoy.setDate(hoy.getDate() + 1);
  }
  const yyyy = hoy.getFullYear();
  const mm = String(hoy.getMonth() + 1).padStart(2, '0');
  const dd = String(hoy.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export default function TallerPage() {
  const { usuario } = useAuth();
  const navigate = useNavigate();

  const fechaMinima = useMemo(() => obtenerFechaMinimaISO(), []);

  const [servicios, setServicios] = useState([]);
  const [misTurnos, setMisTurnos] = useState([]);
  const [enviando, setEnviando] = useState(false);

  const [form, setForm] = useState(() => {
    try {
      const guardado = sessionStorage.getItem(STORAGE_KEY_BORRADOR);
      if (guardado) {
        const parsed = JSON.parse(guardado);
        return {
          servicioTallerId: parsed.servicioTallerId || 1,
          detallesBicicleta: parsed.detallesBicicleta || '',
          notasCliente: parsed.notasCliente || '',
          fechaDia: parsed.fechaDia || obtenerFechaMinimaISO(),
          horaSlot: parsed.horaSlot || '10:30'
        };
      }
    } catch {
      // Ignorar si sessionStorage no es válido
    }
    return {
      servicioTallerId: 1,
      detallesBicicleta: '',
      notasCliente: '',
      fechaDia: obtenerFechaMinimaISO(),
      horaSlot: '10:30'
    };
  });

  const [mensajeExito, setMensajeExito] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Persistir borrador automáticamente mientras el usuario completa los datos
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY_BORRADOR, JSON.stringify(form));
    } catch {
      // Ignorar
    }
  }, [form]);

  const cargarMisTurnos = () => {
    if (!usuario) {
      setMisTurnos([]);
      return;
    }
    axiosClient
      .get('/taller/mis-turnos')
      .then((res) => setMisTurnos(res.data || []))
      .catch(() => setMisTurnos([]));
  };

  useEffect(() => {
    axiosClient
      .get('/taller/servicios')
      .then((res) => {
        if (res.data && res.data.length > 0) {
          setServicios(res.data);
          setForm((prev) => {
            const existe = res.data.some((s) => Number(s.id) === Number(prev.servicioTallerId));
            return existe ? prev : { ...prev, servicioTallerId: res.data[0].id };
          });
        } else {
          setServicios(SERVICIOS_DEMO);
        }
      })
      .catch(() => setServicios(SERVICIOS_DEMO));
  }, []);

  useEffect(() => {
    cargarMisTurnos();
  }, [usuario]);

  const servicioSeleccionado = useMemo(() => {
    return (
      servicios.find((s) => Number(s.id) === Number(form.servicioTallerId)) ||
      servicios[0] ||
      SERVICIOS_DEMO[0]
    );
  }, [servicios, form.servicioTallerId]);

  const esDomingo = useMemo(() => {
    if (!form.fechaDia) return false;
    const [y, m, d] = form.fechaDia.split('-').map(Number);
    if (!y || !m || !d) return false;
    const fechaObj = new Date(y, m - 1, d);
    return fechaObj.getDay() === 0;
  }, [form.fechaDia]);

  const handleReservar = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setMensajeExito('');

    if (!usuario) {
      // El borrador ya queda guardado en sessionStorage; enviamos state.from para regresar aquí tras el login
      navigate('/login', { state: { from: '/taller' } });
      return;
    }

    if (esDomingo) {
      setErrorMsg(
        'Nuestro taller mecánico permanece cerrado los domingos. Por favor seleccioná un día de lunes a sábado.'
      );
      return;
    }

    const fechaProgramadaISO = `${form.fechaDia}T${form.horaSlot}:00`;
    setEnviando(true);

    try {
      const { data } = await axiosClient.post('/taller/turnos', {
        servicioTallerId: Number(form.servicioTallerId),
        detallesBicicleta: form.detallesBicicleta.trim(),
        notasCliente: form.notasCliente.trim(),
        fechaProgramada: fechaProgramadaISO
      });

      setMensajeExito(
        `Turno #${data.id} confirmado para tu ${data.detallesBicicleta} el ${new Date(
          fechaProgramadaISO
        ).toLocaleDateString('es-AR')} a las ${form.horaSlot} hs.`
      );
      const limpio = {
        ...form,
        detallesBicicleta: '',
        notasCliente: ''
      };
      setForm(limpio);
      sessionStorage.removeItem(STORAGE_KEY_BORRADOR);
      cargarMisTurnos();
    } catch (err) {
      setErrorMsg(
        err.response?.data?.mensaje ||
          'No pudimos registrar el turno en este momento. Revisá los datos ingresados o intentá nuevamente.'
      );
    } finally {
      setEnviando(false);
    }
  };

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

  return (
    <div className="container page-section">
      <header className="clean-section-header">
        <div>
          <span className="section-tag">LABORATORIO MECÁNICO HOMOLOGADO · AV. COLÓN 1450</span>
          <h1>Taller Mecánico Especializado</h1>
          <p className="subtitle">
            Mantenimiento integral para bicicletas Venzo, Oxea, SLP y Nacionales, calibración de transmisiones Shimano y purgado de frenos hidráulicos.
          </p>
        </div>
        <div className="workshop-hours-pill">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <span>Lun a Vie 09:00–19:00 · Sáb 09:00–13:30</span>
        </div>
      </header>

      <div className="cart-layout workshop-layout">
        {/* Columna Izquierda: Paso 1 - Selección Interactiva de Servicio */}
        <div className="services-list" role="radiogroup" aria-label="Seleccioná el servicio mecánico requerido">
          <div className="workshop-step-label">
            <span className="step-num-badge">1</span>
            <h2>Elegí el Servicio Mecánico</h2>
          </div>

          {servicios.map((s) => {
            const seleccionado = Number(form.servicioTallerId) === Number(s.id);
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={seleccionado}
                onClick={() => setForm({ ...form, servicioTallerId: s.id })}
                className={`service-card card-panel ${seleccionado ? 'service-card-active' : ''}`}
              >
                <div className="service-header">
                  <div className="service-title-row">
                    <span className={`service-radio-dot ${seleccionado ? 'checked' : ''}`} aria-hidden="true" />
                    <h3>{s.nombre}</h3>
                  </div>
                  <span className="current-price">${s.precioBase.toLocaleString('es-AR')}</span>
                </div>

                <p className="service-desc">{s.descripcion}</p>

                <div className="service-footer-meta">
                  <span className="service-duration">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                    <span>Tiempo estimado en banco: {s.duracionEstimadaMinutos} min</span>
                  </span>
                  <span className={`service-select-pill ${seleccionado ? 'is-selected' : ''}`}>
                    {seleccionado ? '✓ Servicio seleccionado' : 'Seleccionar'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Columna Derecha: Paso 2 - Datos de la Bicicleta y Horario */}
        <form onSubmit={handleReservar} className="card-panel checkout-form workshop-booking-card">
          <div className="workshop-step-label">
            <span className="step-num-badge">2</span>
            <h2>Completá tu Reserva</h2>
          </div>

          {mensajeExito && (
            <div className="alert-success" role="status" aria-live="polite">
              {mensajeExito}
            </div>
          )}
          {errorMsg && (
            <div className="alert-error" role="alert">
              {errorMsg}
            </div>
          )}

          {/* Resumen compacto del servicio elegido a la izquierda (sin <select> duplicado) */}
          {servicioSeleccionado && (
            <div className="selected-service-summary">
              <div>
                <small>SERVICIO ELEGIDO</small>
                <strong>{servicioSeleccionado.nombre}</strong>
              </div>
              <div className="selected-service-price">
                <span>${servicioSeleccionado.precioBase.toLocaleString('es-AR')}</span>
                <small>{servicioSeleccionado.duracionEstimadaMinutos} min</small>
              </div>
            </div>
          )}

          <label>
            Marca, Modelo y Rodado de tu Bicicleta
            <input
              type="text"
              required
              className="input-control"
              placeholder="Ej. Venzo Skyline R29 - Shimano 21v"
              value={form.detallesBicicleta}
              onChange={(e) => setForm({ ...form, detallesBicicleta: e.target.value })}
            />
          </label>

          <label>
            Día de Ingreso al Taller (Lunes a Sábado)
            <input
              type="date"
              required
              min={fechaMinima}
              className="input-control"
              value={form.fechaDia}
              onChange={(e) => setForm({ ...form, fechaDia: e.target.value })}
            />
            {esDomingo && (
              <small className="field-warn-text" role="alert">
                El taller permanece cerrado los domingos. Elegí una fecha de lunes a sábado.
              </small>
            )}
          </label>

          <div className="slot-picker-group" role="radiogroup" aria-label="Franja horaria de ingreso">
            <span className="slot-picker-label">Franja Horaria de Recepción</span>
            <div className="slot-pills-grid">
              {HORARIOS_TALLER.map((hora) => {
                const activo = form.horaSlot === hora;
                return (
                  <button
                    key={hora}
                    type="button"
                    role="radio"
                    aria-checked={activo}
                    className={`slot-pill-btn ${activo ? 'slot-active' : ''}`}
                    onClick={() => setForm({ ...form, horaSlot: hora })}
                  >
                    {hora} hs
                  </button>
                );
              })}
            </div>
          </div>

          <label>
            Síntoma o Falla Detectada <small style={{ color: 'var(--muted)' }}>(Opcional)</small>
            <textarea
              rows={3}
              className="input-control"
              placeholder="Ej. Salta la cadena en los piñones chicos bajo carga o hace ruido el disco trasero."
              value={form.notasCliente}
              onChange={(e) => setForm({ ...form, notasCliente: e.target.value })}
            />
          </label>

          {!usuario && (
            <p className="guest-draft-note">
              Tus datos quedan guardados automáticamente mientras iniciás sesión.
            </p>
          )}

          <button type="submit" disabled={enviando || esDomingo} className="btn-primary btn-block">
            {enviando
              ? 'Confirmando turno...'
              : usuario
              ? 'Confirmar Turno de Taller →'
              : 'Iniciar Sesión y Confirmar Turno →'}
          </button>
        </form>
      </div>

      {usuario && misTurnos.length > 0 && (
        <section className="card-panel workshop-history-panel" aria-labelledby="mis-turnos-heading">
          <div className="workshop-history-header">
            <h2 id="mis-turnos-heading">Tus Turnos de Taller Agendados ({misTurnos.length})</h2>
          </div>
          <div className="stock-table-wrap">
            <table className="stock-table responsive-stack-table">
              <thead>
                <tr>
                  <th>Orden</th>
                  <th>Servicio Mecánico</th>
                  <th>Bicicleta</th>
                  <th>Fecha y Hora</th>
                  <th>Importe Base</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {misTurnos.map((t) => (
                  <tr key={t.id}>
                    <td data-label="Orden">
                      <code>#{t.id}</code>
                    </td>
                    <td data-label="Servicio">
                      <strong>{t.servicio}</strong>
                    </td>
                    <td data-label="Bicicleta">{t.detallesBicicleta}</td>
                    <td data-label="Fecha y Hora">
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
