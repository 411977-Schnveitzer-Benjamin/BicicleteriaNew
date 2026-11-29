// Placeholder SVG local de Bicicleterías El Cairo (evita URLs externas de Bing/Unsplash si un artículo no tiene foto)
const PLACEHOLDER_BICI_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" fill="none">
    <rect width="640" height="420" fill="#F8FAFC"/>
    <circle cx="320" cy="210" r="180" fill="#F1F5F9"/>
    <g stroke="#94A3B8" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="195" cy="255" r="68" stroke="#CBD5E1" stroke-width="12"/>
      <circle cx="445" cy="255" r="68" stroke="#CBD5E1" stroke-width="12"/>
      <circle cx="195" cy="255" r="10" fill="#DC2626" stroke="none"/>
      <circle cx="445" cy="255" r="10" fill="#F97316" stroke="none"/>
      <path d="M195 255 L280 155 L405 155 L310 255 Z"/>
      <path d="M280 155 L260 120 M240 120 H282"/>
      <path d="M405 155 L445 255 M405 155 L392 122 H430"/>
    </g>
    <text x="320" y="368" text-anchor="middle" fill="#64748B" font-family="sans-serif" font-weight="700" font-size="16" letter-spacing="3">BICICLETERÍAS EL CAIRO</text>
  </svg>`
)}`;

// Devuelve siempre la foto real del producto almacenada en la base de datos (o subida a Cloudinary).
export function obtenerImagenProducto(producto) {
  const imgObj = producto?.imagenes?.find((i) => i.esPrincipal) || producto?.imagenes?.[0];
  if (imgObj?.imagenUrl) {
    return imgObj.imagenUrl;
  }
  return PLACEHOLDER_BICI_SVG;
}
