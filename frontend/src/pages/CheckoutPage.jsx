import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import { useCarrito } from '../context/CarritoContext';

export default function CheckoutPage() {
  const { items, totalCarrito, cantidadTotalItems, vaciarCarrito, abrirCarrito } = useCarrito();
  const navigate = useNavigate();

  // Datos de envío y método seleccionado
  const [form, setForm] = useState({
    metodoPago: 'TarjetaCredito', // 'TarjetaCredito' | 'MercadoPagoQR' | 'MercadoPagoCuenta' | 'Transferencia'
    direccionEnvio: '',
    ciudadEnvio: '',
    codigoPostalEnvio: '',
    notas: ''
  });

  // 1. Estado para Tarjeta Visa / Mastercard
  const [tarjeta, setTarjeta] = useState({
    numero: '',
    titular: '',
    vencimiento: '',
    cvv: '',
    dni: '',
    cuotas: 3
  });

  // 2. Estado para Mercado Pago (QR / Dinero en Cuenta)
  const [mpPreferencia, setMpPreferencia] = useState(null);
  const [mpVerificado, setMpVerificado] = useState(false);
  const [emailMercadoPago, setEmailMercadoPago] = useState('');
  const [codigoOtpMp, setCodigoOtpMp] = useState('');

  // 3. Estado para Transferencia Bancaria
  const [datosBancarios, setDatosBancarios] = useState({
    banco: 'Banco Nación / Mercado Pago',
    titular: 'Bicicleterías El Cairo S.A.',
    cuit: '30-71654982-9',
    cbu: '0110599520000048291045',
    alias: 'EL.CAIRO.BICIS.MP',
    porcentajeDescuento: 10
  });
  const [nroComprobante, setNroComprobante] = useState('');
  const [copiadoTexto, setCopiadoTexto] = useState('');

  const [procesando, setProcesando] = useState(false);
  const [ordenConfirmada, setOrdenConfirmada] = useState(null);
  const [itemsCompradosSnapshot, setItemsCompradosSnapshot] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');

  // Descuento del 10% si elige Transferencia Bancaria
  const esTransferencia = form.metodoPago === 'Transferencia';
  const montoDescuento = esTransferencia ? Math.round(totalCarrito * 0.1) : 0;
  const totalFinalAPagar = totalCarrito - montoDescuento;

  // Detectar marca de tarjeta en vivo (Visa o Mastercard)
  const detectarMarcaTarjeta = (num) => {
    const limpio = num.replace(/\D/g, '');
    if (limpio.startsWith('4')) return 'VISA';
    if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(limpio)) {
      return 'MASTERCARD';
    }
    return 'TARJETA';
  };

  const marcaDetectada = detectarMarcaTarjeta(tarjeta.numero);

  // Cargar datos bancarios o preferencia de Mercado Pago según selección
  useEffect(() => {
    setErrorMsg('');
    if (form.metodoPago === 'Transferencia') {
      axiosClient
        .get('/pagos/datos-bancarios')
        .then((res) => setDatosBancarios(res.data))
        .catch(() => {});
    } else if (form.metodoPago === 'MercadoPagoQR' || form.metodoPago === 'MercadoPagoCuenta') {
      setMpVerificado(false);
      axiosClient
        .post('/pagos/mercado-pago/preferencia', {
          montoTotal: totalFinalAPagar,
          modalidad: form.metodoPago === 'MercadoPagoQR' ? 'QR' : 'DineroEnCuenta'
        })
        .then((res) => setMpPreferencia(res.data))
        .catch(() => {
          setMpPreferencia({
            preferenciaId: `MP-PREF-${Date.now().toString().slice(-6)}`,
            montoTotal: totalFinalAPagar,
            aliasMercadoPago: 'EL.CAIRO.BICIS.MP'
          });
        });
    }
  }, [form.metodoPago, totalFinalAPagar]);

  const formatearNumeroTarjeta = (valor) => {
    const digitos = valor.replace(/\D/g, '').slice(0, 16);
    return digitos.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const formatearVencimiento = (valor) => {
    const digitos = valor.replace(/\D/g, '').slice(0, 4);
    if (digitos.length >= 3) {
      return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
    }
    return digitos;
  };

  const copiarAlPortapapeles = (texto, etiqueta) => {
    navigator.clipboard.writeText(texto);
    setCopiadoTexto(etiqueta);
    setTimeout(() => setCopiadoTexto(''), 2200);
  };

  const handleVerificarMercadoPago = () => {
    setErrorMsg('');
    if (form.metodoPago === 'MercadoPagoCuenta') {
      if (!emailMercadoPago.includes('@')) {
        setErrorMsg('Ingresá el correo electrónico asociado a tu cuenta de Mercado Pago.');
        return;
      }
      if (codigoOtpMp.trim().length < 4) {
        setErrorMsg('Ingresá el código de autorización de 4 dígitos enviado a tu cuenta.');
        return;
      }
    }
    setMpVerificado(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setProcesando(true);

    try {
      let referenciaPago = '';
      let etiquetaMetodoPago = form.metodoPago;

      // 1. Validación y procesamiento según el medio de pago elegido
      if (form.metodoPago === 'TarjetaCredito') {
        const { data: resTarjeta } = await axiosClient.post('/pagos/procesar-tarjeta', {
          numeroTarjeta: tarjeta.numero,
          nombreTitular: tarjeta.titular,
          fechaVencimiento: tarjeta.vencimiento,
          codigoSeguridad: tarjeta.cvv,
          dniTitular: tarjeta.dni,
          cuotas: Number(tarjeta.cuotas),
          monto: totalFinalAPagar
        });

        referenciaPago = `${resTarjeta.marcaTarjeta} ****${resTarjeta.ultimosCuatroDigitos} (${resTarjeta.cuotas} cuota/s) - ${resTarjeta.codigoAutorizacion}`;
        etiquetaMetodoPago = `Tarjeta ${resTarjeta.marcaTarjeta} (${resTarjeta.cuotas} cuota/s)`;
      } else if (form.metodoPago === 'MercadoPagoQR') {
        if (!mpVerificado) {
          setProcesando(false);
          setErrorMsg('Por favor escaneá el código QR y presioná "Confirmar Pago QR" antes de finalizar.');
          return;
        }
        referenciaPago = mpPreferencia?.preferenciaId || 'MP-QR-VERIFICADO';
        etiquetaMetodoPago = 'Mercado Pago (Código QR)';
      } else if (form.metodoPago === 'MercadoPagoCuenta') {
        if (!mpVerificado) {
          setProcesando(false);
          setErrorMsg('Autorizá primero el pago con tu cuenta de Mercado Pago antes de finalizar.');
          return;
        }
        referenciaPago = `${mpPreferencia?.preferenciaId || 'MP-CTA'} (${emailMercadoPago})`;
        etiquetaMetodoPago = 'Mercado Pago (Dinero en Cuenta)';
      } else if (form.metodoPago === 'Transferencia') {
        if (nroComprobante.trim().length < 5) {
          setProcesando(false);
          setErrorMsg('Ingresá el número de comprobante o referencia de tu transferencia bancaria.');
          return;
        }
        referenciaPago = `Comprobante Transferencia #${nroComprobante.trim()}`;
        etiquetaMetodoPago = 'Transferencia Bancaria (10% OFF)';
      }

      // 2. Sincronizar los artículos del carrito con el backend en paralelo (sin cascada secuencial)
      await Promise.all(
        items.map((item) =>
          axiosClient.post('/ordenes/carrito/items', {
            productoId: item.productoId,
            cantidad: item.cantidad
          })
        )
      );

      // Guardar snapshot de artículos para el comprobante final antes de vaciar
      setItemsCompradosSnapshot([...items]);

      // 3. Crear la orden en SQL Server y descontar stock
      const { data } = await axiosClient.post('/ordenes/comprar', {
        metodoPago: etiquetaMetodoPago,
        direccionEnvio: form.direccionEnvio,
        ciudadEnvio: form.ciudadEnvio,
        codigoPostalEnvio: form.codigoPostalEnvio,
        notas: form.notas,
        referenciaPago
      });

      setOrdenConfirmada({
        ...data,
        referenciaPago,
        direccionEnvio: form.direccionEnvio,
        ciudadEnvio: form.ciudadEnvio,
        codigoPostalEnvio: form.codigoPostalEnvio
      });
      await vaciarCarrito();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMsg(
        err.response?.data?.mensaje ||
          'No se pudo verificar el pago. Revisá los datos ingresados e intentá nuevamente.'
      );
    } finally {
      setProcesando(false);
    }
  };

  if (ordenConfirmada) {
    return (
      <div className="container page-section">
        <div className="receipt-card card-panel">
          <div className="receipt-badge-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <span className="section-tag">PAGO VERIFICADO Y APROBADO · EL CAIRO</span>
          <h1>¡Compra Confirmada con Éxito!</h1>
          <p className="subtitle">
            Tu pedido ya ingresó a nuestro centro de despacho y taller de pre-entrega en Córdoba.
          </p>

          <div className="receipt-meta-grid">
            <div className="receipt-meta-item">
              <small>NÚMERO DE ORDEN</small>
              <strong><code>{ordenConfirmada.numeroOrden}</code></strong>
            </div>
            <div className="receipt-meta-item">
              <small>MEDIO DE PAGO</small>
              <strong>{ordenConfirmada.metodoPago}</strong>
            </div>
            <div className="receipt-meta-item">
              <small>DESTINO DE ENTREGA</small>
              <strong>
                {ordenConfirmada.direccionEnvio}, {ordenConfirmada.ciudadEnvio} (
                {ordenConfirmada.codigoPostalEnvio})
              </strong>
            </div>
            {ordenConfirmada.referenciaPago && (
              <div className="receipt-meta-item">
                <small>CÓDIGO DE AUTORIZACIÓN</small>
                <strong><code>{ordenConfirmada.referenciaPago}</code></strong>
              </div>
            )}
          </div>

          {itemsCompradosSnapshot.length > 0 && (
            <div className="receipt-items-box">
              <h3>Artículos Incluidos</h3>
              {itemsCompradosSnapshot.map((it) => (
                <div key={it.productoId} className="summary-line">
                  <span>
                    {it.cantidad}× {it.nombreProducto}
                  </span>
                  <strong>${(it.precioUnitario * it.cantidad).toLocaleString('es-AR')}</strong>
                </div>
              ))}
            </div>
          )}

          <div className="receipt-total-bar">
            <span>Total Abonado</span>
            <strong>${ordenConfirmada.montoTotal.toLocaleString('es-AR')}</strong>
          </div>

          <div className="receipt-actions">
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-outline"
            >
              Imprimir Comprobante
            </button>
            <button
              type="button"
              onClick={() => navigate('/bicicletas')}
              className="btn-primary"
            >
              Seguir Explorando Tienda →
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container page-section empty-state card-panel">
        <h2>No tenés artículos pendientes de pago</h2>
        <p className="subtitle" style={{ margin: '0.5rem auto 1.5rem' }}>
          Agregá bicicletas o repuestos a tu carrito antes de iniciar el proceso de pago.
        </p>
        <div className="home-cta-group" style={{ justifyContent: 'center', marginBottom: 0 }}>
          <Link to="/bicicletas" className="btn-primary">
            Ver Bicicletas
          </Link>
          <Link to="/repuestos" className="btn-outline">
            Explorar Repuestos
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-section">
      <header className="clean-section-header">
        <div>
          <span className="section-tag">PASARELA DE PAGO OFICIAL · CONEXIÓN CIFRADA</span>
          <h1>Finalizar Compra (Checkout)</h1>
        </div>

        {/* Barra de Progreso de 3 Pasos */}
        <ol className="checkout-steps-bar" aria-label="Progreso de compra">
          <li className="checkout-step is-done">
            <span className="step-check">✓</span>
            <span>1. Carrito</span>
          </li>
          <li className="checkout-step is-current" aria-current="step">
            <span className="step-check">2</span>
            <span>2. Entrega y Pago</span>
          </li>
          <li className="checkout-step">
            <span className="step-check">3</span>
            <span>3. Comprobante</span>
          </li>
        </ol>
      </header>

      {errorMsg && (
        <div className="alert-error" role="alert">
          {errorMsg}
        </div>
      )}

      <div className="cart-layout checkout-layout">
        <form onSubmit={handleSubmit} className="checkout-form card-panel">
          <div className="workshop-step-label">
            <span className="step-num-badge">1</span>
            <h2>Datos de Entrega a Domicilio</h2>
          </div>

          <label>
            Calle y Número (Dirección de Entrega)
            <input
              type="text"
              required
              autoComplete="street-address"
              className="input-control"
              placeholder="Ej. Av. Colón 1450, Piso 2 Dpto B"
              value={form.direccionEnvio}
              onChange={(e) => setForm({ ...form, direccionEnvio: e.target.value })}
            />
          </label>

          <div className="form-row-2">
            <label>
              Ciudad / Localidad
              <input
                type="text"
                required
                autoComplete="address-level2"
                className="input-control"
                placeholder="Ej. Córdoba Capital / Río Tercero"
                value={form.ciudadEnvio}
                onChange={(e) => setForm({ ...form, ciudadEnvio: e.target.value })}
              />
            </label>

            <label>
              Código Postal
              <input
                type="text"
                required
                autoComplete="postal-code"
                className="input-control"
                placeholder="Ej. X5000"
                value={form.codigoPostalEnvio}
                onChange={(e) => setForm({ ...form, codigoPostalEnvio: e.target.value })}
              />
            </label>
          </div>

          <hr className="checkout-divider" />

          <div className="workshop-step-label">
            <span className="step-num-badge">2</span>
            <h2>Seleccioná tu Medio de Pago</h2>
          </div>

          <div className="payment-methods-grid" role="radiogroup" aria-label="Medios de pago disponibles">
            <button
              type="button"
              role="radio"
              aria-checked={form.metodoPago === 'TarjetaCredito'}
              className={`payment-method-tab ${form.metodoPago === 'TarjetaCredito' ? 'pm-active' : ''}`}
              onClick={() => setForm({ ...form, metodoPago: 'TarjetaCredito' })}
            >
              <div className="pm-tab-top">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                  <line x1="1" y1="10" x2="23" y2="10" />
                </svg>
                <strong>Tarjeta Visa / Mastercard</strong>
              </div>
              <small>1, 3 y 6 cuotas con acreditación inmediata</small>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={form.metodoPago === 'Transferencia'}
              className={`payment-method-tab ${form.metodoPago === 'Transferencia' ? 'pm-active' : ''}`}
              onClick={() => setForm({ ...form, metodoPago: 'Transferencia' })}
            >
              <div className="pm-tab-top">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="12" y1="1" x2="12" y2="23" />
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
                <strong>Transferencia Bancaria</strong>
                <span className="pm-discount-pill">10% OFF</span>
              </div>
              <small>CBU / Alias oficial con descuento automático</small>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={form.metodoPago === 'MercadoPagoQR'}
              className={`payment-method-tab ${form.metodoPago === 'MercadoPagoQR' ? 'pm-active' : ''}`}
              onClick={() => setForm({ ...form, metodoPago: 'MercadoPagoQR' })}
            >
              <div className="pm-tab-top">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="14" y="14" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                </svg>
                <strong>Código QR Interoperable</strong>
              </div>
              <small>Escaneo desde Mercado Pago o MODO</small>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={form.metodoPago === 'MercadoPagoCuenta'}
              className={`payment-method-tab ${form.metodoPago === 'MercadoPagoCuenta' ? 'pm-active' : ''}`}
              onClick={() => setForm({ ...form, metodoPago: 'MercadoPagoCuenta' })}
            >
              <div className="pm-tab-top">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4" />
                  <path d="M4 6v12c0 1.1.9 2 2 2h14v-4" />
                  <path d="M18 12a2 2 0 0 0-2 2c0 1.1.9 2 2 2h4v-4h-4z" />
                </svg>
                <strong>Dinero en Cuenta MP</strong>
              </div>
              <small>Débito con saldo disponible en Mercado Pago</small>
            </button>
          </div>

          {/* OPCIÓN A: TARJETA VISA / MASTERCARD */}
          {form.metodoPago === 'TarjetaCredito' && (
            <div className="payment-detail-box">
              <div className="cc-header-bar">
                <div className="credit-card-preview">
                  <div className="cc-top">
                    <span className="cc-chip" />
                    <span className="cc-brand-badge">{marcaDetectada}</span>
                  </div>
                  <div className="cc-number">
                    {tarjeta.numero || '•••• •••• •••• ••••'}
                  </div>
                  <div className="cc-bottom">
                    <div>
                      <small>TITULAR</small>
                      <strong>
                        {tarjeta.titular ? tarjeta.titular.toUpperCase() : 'NOMBRE Y APELLIDO'}
                      </strong>
                    </div>
                    <div>
                      <small>VENCE</small>
                      <strong>{tarjeta.vencimiento || 'MM/AA'}</strong>
                    </div>
                  </div>
                </div>

                <div className="demo-credentials-box cc-demo-box">
                  <div className="demo-box-header">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                    </svg>
                    <small>Tarjetas de prueba (Modo Demo):</small>
                  </div>
                  <p className="cc-demo-hint">
                    Autocompletá una tarjeta homologada para simular la autorización en un clic.
                  </p>
                  <div className="demo-btns">
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() =>
                        setTarjeta({
                          ...tarjeta,
                          numero: '4509 9500 1234 5678',
                          titular: 'Benjamin Schnveitzer',
                          vencimiento: '09/29',
                          cvv: '742',
                          dni: '44123456'
                        })
                      }
                    >
                      Cargar Visa
                    </button>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() =>
                        setTarjeta({
                          ...tarjeta,
                          numero: '5412 7500 9876 5432',
                          titular: 'Benjamin Schnveitzer',
                          vencimiento: '11/28',
                          cvv: '819',
                          dni: '44123456'
                        })
                      }
                    >
                      Cargar Mastercard
                    </button>
                  </div>
                </div>
              </div>

              <label>
                Número de Tarjeta (Visa o Mastercard - 16 dígitos)
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  className="input-control"
                  placeholder="4509 9500 0000 0000"
                  value={tarjeta.numero}
                  onChange={(e) =>
                    setTarjeta({ ...tarjeta, numero: formatearNumeroTarjeta(e.target.value) })
                  }
                />
              </label>

              <div className="form-row-2">
                <label>
                  Nombre y Apellido del Titular
                  <input
                    type="text"
                    required
                    className="input-control"
                    placeholder="Como figura en el plástico"
                    value={tarjeta.titular}
                    onChange={(e) => setTarjeta({ ...tarjeta, titular: e.target.value })}
                  />
                </label>

                <label>
                  DNI del Titular
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    className="input-control"
                    placeholder="Ej. 44123456"
                    value={tarjeta.dni}
                    onChange={(e) =>
                      setTarjeta({
                        ...tarjeta,
                        dni: e.target.value.replace(/\D/g, '').slice(0, 8)
                      })
                    }
                  />
                </label>
              </div>

              <div className="form-row-3">
                <label>
                  Vencimiento (MM/AA)
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    className="input-control"
                    placeholder="09/29"
                    value={tarjeta.vencimiento}
                    onChange={(e) =>
                      setTarjeta({
                        ...tarjeta,
                        vencimiento: formatearVencimiento(e.target.value)
                      })
                    }
                  />
                </label>

                <label>
                  Código CVV (3 dígitos)
                  <input
                    type="password"
                    required
                    inputMode="numeric"
                    maxLength={3}
                    className="input-control"
                    placeholder="•••"
                    value={tarjeta.cvv}
                    onChange={(e) =>
                      setTarjeta({
                        ...tarjeta,
                        cvv: e.target.value.replace(/\D/g, '').slice(0, 3)
                      })
                    }
                  />
                </label>

                <label>
                  Plan de Cuotas
                  <select
                    className="input-control"
                    value={tarjeta.cuotas}
                    onChange={(e) => setTarjeta({ ...tarjeta, cuotas: Number(e.target.value) })}
                  >
                    <option value={1}>
                      1 pago de ${totalFinalAPagar.toLocaleString('es-AR')}
                    </option>
                    <option value={3}>
                      3 cuotas sin interés de ${Math.round(totalFinalAPagar / 3).toLocaleString('es-AR')}
                    </option>
                    <option value={6}>
                      6 cuotas fijas de ${Math.round(totalFinalAPagar / 6).toLocaleString('es-AR')}
                    </option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* OPCIÓN B: CÓDIGO QR MERCADO PAGO */}
          {form.metodoPago === 'MercadoPagoQR' && (
            <div className="payment-detail-box qr-payment-box">
              <div className="qr-code-frame" aria-hidden="true">
                <svg viewBox="0 0 140 140" width="145" height="145">
                  <rect width="140" height="140" rx="8" fill="#FFFFFF" />
                  <rect x="12" y="12" width="34" height="34" fill="#090b10" />
                  <rect x="18" y="18" width="22" height="22" fill="#FFFFFF" />
                  <rect x="23" y="23" width="12" height="12" fill="#090b10" />
                  <rect x="94" y="12" width="34" height="34" fill="#090b10" />
                  <rect x="100" y="18" width="22" height="22" fill="#FFFFFF" />
                  <rect x="105" y="23" width="12" height="12" fill="#090b10" />
                  <rect x="12" y="94" width="34" height="34" fill="#090b10" />
                  <rect x="18" y="100" width="22" height="22" fill="#FFFFFF" />
                  <rect x="23" y="105" width="12" height="12" fill="#090b10" />
                  <rect x="54" y="16" width="8" height="8" fill="#090b10" />
                  <rect x="70" y="24" width="10" height="10" fill="#090b10" />
                  <rect x="54" y="42" width="14" height="14" fill="#009EE3" />
                  <rect x="72" y="54" width="12" height="12" fill="#090b10" />
                  <rect x="18" y="56" width="16" height="8" fill="#090b10" />
                  <rect x="44" y="66" width="18" height="10" fill="#090b10" />
                  <rect x="92" y="58" width="24" height="10" fill="#090b10" />
                  <rect x="56" y="88" width="12" height="26" fill="#090b10" />
                  <rect x="78" y="84" width="16" height="16" fill="#009EE3" />
                  <rect x="102" y="96" width="22" height="22" fill="#090b10" />
                  <rect x="108" y="102" width="10" height="10" fill="#FFFFFF" />
                </svg>
              </div>

              <div className="qr-instructions">
                <span className="mp-badge">MERCADO PAGO · QR INTEROPERABLE</span>
                <h3>Escaneá el QR desde Mercado Pago o tu billetera</h3>
                <p>
                  Orden de preferencia: <code>{mpPreferencia?.preferenciaId || 'Generando...'}</code>
                </p>
                <p>
                  Importe a acreditar: <strong>${totalFinalAPagar.toLocaleString('es-AR')}</strong>
                </p>

                {mpVerificado ? (
                  <div className="alert-success" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
                    ✓ Pago por QR acreditado. Ya podés confirmar el pedido abajo.
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    style={{ marginTop: '0.75rem' }}
                    onClick={handleVerificarMercadoPago}
                  >
                    Confirmar Pago QR
                  </button>
                )}
              </div>
            </div>
          )}

          {/* OPCIÓN C: DINERO EN CUENTA MERCADO PAGO */}
          {form.metodoPago === 'MercadoPagoCuenta' && (
            <div className="payment-detail-box">
              <span className="mp-badge">MERCADO PAGO · AUTORIZACIÓN DE CUENTA</span>
              <p className="subtitle" style={{ fontSize: '0.88rem', margin: '0.35rem 0 1rem' }}>
                Vinculá el correo de tu cuenta Mercado Pago y el código de autorización temporal (OTP) para debitar de tu saldo disponible.
              </p>

              <div className="form-row-2">
                <label>
                  E-mail de tu cuenta Mercado Pago
                  <input
                    type="email"
                    className="input-control"
                    placeholder="tu-email@mercadopago.com"
                    value={emailMercadoPago}
                    onChange={(e) => setEmailMercadoPago(e.target.value)}
                  />
                </label>

                <label>
                  Código de Autorización OTP (4 a 6 dígitos)
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="input-control"
                    placeholder="Ej. 4821"
                    value={codigoOtpMp}
                    onChange={(e) => setCodigoOtpMp(e.target.value.replace(/\D/g, ''))}
                  />
                </label>
              </div>

              {mpVerificado ? (
                <div className="alert-success" style={{ marginBottom: 0 }}>
                  ✓ Cuenta Mercado Pago ({emailMercadoPago}) autorizada con saldo disponible.
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={handleVerificarMercadoPago}
                >
                  Autorizar Débito en Cuenta
                </button>
              )}
            </div>
          )}

          {/* OPCIÓN D: TRANSFERENCIA BANCARIA (10% OFF) */}
          {form.metodoPago === 'Transferencia' && (
            <div className="payment-detail-box">
              <span className="section-tag">10% DE DESCUENTO APLICADO AUTOMÁTICAMENTE</span>
              <p className="subtitle" style={{ fontSize: '0.88rem', marginBottom: '1rem' }}>
                Transferí el total con descuento (
                <strong style={{ color: '#fff' }}>${totalFinalAPagar.toLocaleString('es-AR')}</strong>
                ) a nuestra cuenta oficial e ingresá el número de comprobante:
              </p>

              <div className="bank-details-card">
                <div className="bank-row">
                  <span>Entidad Oficial:</span>
                  <strong>{datosBancarios.banco}</strong>
                </div>
                <div className="bank-row">
                  <span>Titular / CUIT:</span>
                  <strong>
                    {datosBancarios.titular} ({datosBancarios.cuit})
                  </strong>
                </div>
                <div className="bank-row">
                  <span>CBU:</span>
                  <div className="copy-group">
                    <code>{datosBancarios.cbu}</code>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => copiarAlPortapapeles(datosBancarios.cbu, 'CBU')}
                    >
                      {copiadoTexto === 'CBU' ? '✓ Copiado' : 'Copiar CBU'}
                    </button>
                  </div>
                </div>
                <div className="bank-row">
                  <span>Alias:</span>
                  <div className="copy-group">
                    <code>{datosBancarios.alias}</code>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => copiarAlPortapapeles(datosBancarios.alias, 'Alias')}
                    >
                      {copiadoTexto === 'Alias' ? '✓ Copiado' : 'Copiar Alias'}
                    </button>
                  </div>
                </div>
              </div>

              <label style={{ marginTop: '1rem' }}>
                Número de Comprobante / Operación Bancaria
                <input
                  type="text"
                  required
                  className="input-control"
                  placeholder="Ej. 00492817492"
                  value={nroComprobante}
                  onChange={(e) => setNroComprobante(e.target.value)}
                />
              </label>
            </div>
          )}

          <label style={{ marginTop: '1.1rem' }}>
            Notas adicionales para el armado / envío <small style={{ color: 'var(--muted)' }}>(Opcional)</small>
            <textarea
              rows={2}
              className="input-control"
              placeholder="Ej. Necesito que regulen la altura del asiento para 1,76 m o timbre por portón lateral."
              value={form.notas}
              onChange={(e) => setForm({ ...form, notas: e.target.value })}
            />
          </label>

          <button
            type="submit"
            disabled={procesando || items.length === 0}
            className="btn-primary btn-block checkout-submit-btn"
          >
            {procesando
              ? 'Verificando pago y generando orden...'
              : `Confirmar y Pagar $${totalFinalAPagar.toLocaleString('es-AR')} →`}
          </button>
        </form>

        {/* Resumen Lateral Sticky con Miniaturas y Botón Editar en Carrito */}
        <aside className="cart-summary-card checkout-sticky-summary">
          <div className="summary-card-header">
            <h2>Resumen del Pedido</h2>
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={abrirCarrito}
            >
              Editar ({cantidadTotalItems})
            </button>
          </div>

          <div className="checkout-summary-items">
            {items.map((i) => (
              <div key={i.productoId} className="checkout-mini-item">
                {i.imagenPrincipal && (
                  <img
                    src={i.imagenPrincipal}
                    alt={i.nombreProducto}
                    className="checkout-mini-thumb"
                    width="48"
                    height="48"
                    loading="lazy"
                  />
                )}
                <div className="checkout-mini-info">
                  <strong>{i.nombreProducto}</strong>
                  <small>
                    {i.cantidad} u. × ${i.precioUnitario.toLocaleString('es-AR')}
                  </small>
                </div>
                <strong className="checkout-mini-price">
                  ${(i.precioUnitario * i.cantidad).toLocaleString('es-AR')}
                </strong>
              </div>
            ))}
          </div>

          <hr className="checkout-divider" />

          <div className="summary-line">
            <span>
              Subtotal ({cantidadTotalItems}{' '}
              {cantidadTotalItems === 1 ? 'artículo' : 'artículos'})
            </span>
            <strong>${totalCarrito.toLocaleString('es-AR')}</strong>
          </div>

          {esTransferencia && (
            <div className="summary-line" style={{ color: 'var(--success)' }}>
              <span>Descuento 10% Transferencia</span>
              <strong>-${montoDescuento.toLocaleString('es-AR')}</strong>
            </div>
          )}

          <div className="summary-line">
            <span>Costo de Envío</span>
            <strong className="free-tag">Bonificado</strong>
          </div>

          <hr className="checkout-divider" />

          <div className="summary-line summary-total">
            <span>Total a Pagar</span>
            <strong>${totalFinalAPagar.toLocaleString('es-AR')}</strong>
          </div>
        </aside>
      </div>
    </div>
  );
}
