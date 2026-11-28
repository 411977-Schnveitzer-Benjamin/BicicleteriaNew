using Bicicleteria.API.Data;
using Bicicleteria.API.DTOs;
using Bicicleteria.API.Entities;
using Bicicleteria.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Bicicleteria.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProductosController : ControllerBase
{
    private readonly BicicleteriaDbContext _context;
    private readonly ICloudinaryService _cloudinaryService;

    public ProductosController(BicicleteriaDbContext context, ICloudinaryService cloudinaryService)
    {
        _context = context;
        _cloudinaryService = cloudinaryService;
    }

    // Público: cualquier visitante o cliente puede navegar el catálogo
    [HttpGet]
    public async Task<ActionResult> ObtenerCatalogo(
        [FromQuery] int? categoriaId,
        [FromQuery] int? marcaId,
        [FromQuery] string? tipoProducto,
        [FromQuery] int? velocidades,
        [FromQuery] string? rodado,
        [FromQuery] string? buscar,
        [FromQuery] bool? soloDestacados,
        [FromQuery] int? pagina = null,
        [FromQuery] int? tamanioPagina = null)
    {
        var query = _context.Productos
            .AsNoTracking()
            .Include(p => p.Categoria)
            .Include(p => p.Marca)
            .Include(p => p.Imagenes)
            .Where(p => p.Activo);

        if (categoriaId.HasValue)
            query = query.Where(p => p.CategoriaId == categoriaId.Value || p.Categoria.CategoriaPadreId == categoriaId.Value);

        if (marcaId.HasValue)
            query = query.Where(p => p.MarcaId == marcaId.Value);

        if (!string.IsNullOrWhiteSpace(tipoProducto))
        {
            if (tipoProducto.Equals("NoBicicleta", StringComparison.OrdinalIgnoreCase))
                query = query.Where(p => p.TipoProducto != "Bicicleta");
            else
                query = query.Where(p => p.TipoProducto == tipoProducto);
        }

        if (velocidades.HasValue)
            query = query.Where(p => p.Velocidades == velocidades.Value);

        if (!string.IsNullOrWhiteSpace(rodado))
            query = query.Where(p => p.Rodado == rodado);

        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var b = buscar.Trim();
            query = query.Where(p => p.Nombre.Contains(b) || p.SKU.Contains(b) || (p.Marca != null && p.Marca.Nombre.Contains(b)));
        }

        if (soloDestacados == true)
            query = query.Where(p => p.Destacado);

        var queryOrdenada = query
            .OrderByDescending(p => p.Destacado)
            .ThenByDescending(p => p.FechaCreacion);

        // Si se especifica número de página (paginación en base de datos)
        if (pagina.HasValue && pagina.Value > 0)
        {
            int totalItems = await query.CountAsync();
            int pageSize = tamanioPagina is > 0 and <= 100 ? tamanioPagina.Value : 24;
            int pageIndex = Math.Max(1, pagina.Value);
            int totalPaginas = Math.Max(1, (int)Math.Ceiling(totalItems / (double)pageSize));

            var itemsPaginados = await queryOrdenada
                .Skip((pageIndex - 1) * pageSize)
                .Take(pageSize)
                .Select(p => new ProductoDto(
                    p.Id,
                    p.SKU,
                    p.Nombre,
                    p.Slug,
                    p.Descripcion,
                    p.TipoProducto,
                    p.CategoriaId,
                    p.Categoria.Nombre,
                    p.MarcaId,
                    p.Marca.Nombre,
                    p.Precio,
                    p.PrecioDescuento,
                    p.Stock,
                    p.StockMinimoAlerta,
                    p.Rodado,
                    p.TalleCuadro,
                    p.Material,
                    p.Velocidades,
                    p.PesoGramos,
                    p.Destacado,
                    p.Imagenes
                        .OrderByDescending(i => i.EsPrincipal)
                        .ThenBy(i => i.OrdenVisualizacion)
                        .Select(i => new ImagenProductoDto(i.Id, i.ImagenUrl, i.PublicId, i.EsPrincipal, i.OrdenVisualizacion))
                        .ToList()))
                .ToListAsync();

            Response.Headers["X-Total-Count"] = totalItems.ToString();
            Response.Headers["X-Total-Pages"] = totalPaginas.ToString();
            Response.Headers["X-Current-Page"] = pageIndex.ToString();
            Response.Headers["X-Page-Size"] = pageSize.ToString();

            return Ok(new ResultadoPaginadoDto<ProductoDto>(
                itemsPaginados,
                totalItems,
                pageIndex,
                totalPaginas,
                pageSize));
        }

        // Si no se pide página, devuelve la colección completa (retrocompatibilidad)
        var productos = await queryOrdenada
            .Select(p => new ProductoDto(
                p.Id,
                p.SKU,
                p.Nombre,
                p.Slug,
                p.Descripcion,
                p.TipoProducto,
                p.CategoriaId,
                p.Categoria.Nombre,
                p.MarcaId,
                p.Marca.Nombre,
                p.Precio,
                p.PrecioDescuento,
                p.Stock,
                p.StockMinimoAlerta,
                p.Rodado,
                p.TalleCuadro,
                p.Material,
                p.Velocidades,
                p.PesoGramos,
                p.Destacado,
                p.Imagenes
                    .OrderByDescending(i => i.EsPrincipal)
                    .ThenBy(i => i.OrdenVisualizacion)
                    .Select(i => new ImagenProductoDto(i.Id, i.ImagenUrl, i.PublicId, i.EsPrincipal, i.OrdenVisualizacion))
                    .ToList()))
            .ToListAsync();

        return Ok(productos);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ProductoDto>> ObtenerPorId(int id)
    {
        var p = await _context.Productos
            .AsNoTracking()
            .Include(x => x.Categoria)
            .Include(x => x.Marca)
            .Include(x => x.Imagenes)
            .FirstOrDefaultAsync(x => x.Id == id && x.Activo);

        if (p == null)
            return NotFound(new { mensaje = "Producto no encontrado." });

        return Ok(new ProductoDto(
            p.Id,
            p.SKU,
            p.Nombre,
            p.Slug,
            p.Descripcion,
            p.TipoProducto,
            p.CategoriaId,
            p.Categoria.Nombre,
            p.MarcaId,
            p.Marca.Nombre,
            p.Precio,
            p.PrecioDescuento,
            p.Stock,
            p.StockMinimoAlerta,
            p.Rodado,
            p.TalleCuadro,
            p.Material,
            p.Velocidades,
            p.PesoGramos,
            p.Destacado,
            p.Imagenes
                .OrderByDescending(i => i.EsPrincipal)
                .ThenBy(i => i.OrdenVisualizacion)
                .Select(i => new ImagenProductoDto(i.Id, i.ImagenUrl, i.PublicId, i.EsPrincipal, i.OrdenVisualizacion))
                .ToList()));
    }

    // Bloqueado exclusivamente para el rol Administrador
    [Authorize(Roles = "Administrador")]
    [HttpPost]
    public async Task<ActionResult> CrearProducto([FromBody] CrearActualizarProductoDto dto)
    {
        var slugFinal = string.IsNullOrWhiteSpace(dto.Slug)
            ? $"{dto.Nombre.Trim().ToLowerInvariant().Replace(" ", "-")}-{dto.SKU.Trim().ToLowerInvariant()}"
            : dto.Slug.Trim().ToLowerInvariant();

        var producto = new Producto
        {
            CategoriaId = dto.CategoriaId,
            MarcaId = dto.MarcaId,
            SKU = dto.SKU.Trim(),
            Nombre = dto.Nombre.Trim(),
            Slug = slugFinal,
            Descripcion = dto.Descripcion,
            TipoProducto = dto.TipoProducto,
            Precio = dto.Precio,
            PrecioDescuento = dto.PrecioDescuento,
            Stock = dto.Stock,
            StockMinimoAlerta = dto.StockMinimoAlerta,
            Rodado = string.IsNullOrWhiteSpace(dto.Rodado) ? null : dto.Rodado.Trim(),
            TalleCuadro = string.IsNullOrWhiteSpace(dto.TalleCuadro) ? null : dto.TalleCuadro.Trim(),
            Material = string.IsNullOrWhiteSpace(dto.Material) ? null : dto.Material.Trim(),
            Velocidades = dto.Velocidades,
            PesoGramos = dto.PesoGramos,
            Destacado = dto.Destacado,
            FechaActualizacion = DateTime.UtcNow
        };

        if (!string.IsNullOrWhiteSpace(dto.ImagenUrl))
        {
            producto.Imagenes.Add(new ImagenProducto
            {
                ImagenUrl = dto.ImagenUrl.Trim(),
                PublicId = $"bicicleteria/manual/{producto.SKU}",
                EsPrincipal = true,
                OrdenVisualizacion = 0
            });
        }

        _context.Productos.Add(producto);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(ObtenerPorId), new { id = producto.Id }, new { producto.Id, producto.SKU, producto.Nombre });
    }

    [Authorize(Roles = "Administrador")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult> ActualizarProducto(int id, [FromBody] CrearActualizarProductoDto dto)
    {
        var producto = await _context.Productos
            .Include(p => p.Imagenes)
            .FirstOrDefaultAsync(p => p.Id == id);

        if (producto == null)
            return NotFound(new { mensaje = "Producto no encontrado." });

        producto.CategoriaId = dto.CategoriaId;
        producto.MarcaId = dto.MarcaId;
        producto.SKU = dto.SKU.Trim();
        producto.Nombre = dto.Nombre.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Slug))
        {
            producto.Slug = dto.Slug.Trim().ToLowerInvariant();
        }
        producto.Descripcion = dto.Descripcion;
        producto.TipoProducto = dto.TipoProducto;
        producto.Precio = dto.Precio;
        producto.PrecioDescuento = dto.PrecioDescuento;
        producto.Stock = dto.Stock;
        producto.StockMinimoAlerta = dto.StockMinimoAlerta;
        producto.Rodado = string.IsNullOrWhiteSpace(dto.Rodado) ? null : dto.Rodado.Trim();
        producto.TalleCuadro = string.IsNullOrWhiteSpace(dto.TalleCuadro) ? null : dto.TalleCuadro.Trim();
        producto.Material = string.IsNullOrWhiteSpace(dto.Material) ? null : dto.Material.Trim();
        producto.Velocidades = dto.Velocidades;
        producto.PesoGramos = dto.PesoGramos;
        producto.Destacado = dto.Destacado;
        producto.FechaActualizacion = DateTime.UtcNow;

        if (!string.IsNullOrWhiteSpace(dto.ImagenUrl))
        {
            var imgPrincipal = producto.Imagenes.FirstOrDefault(i => i.EsPrincipal) ?? producto.Imagenes.FirstOrDefault();
            if (imgPrincipal == null)
            {
                _context.ImagenesProducto.Add(new ImagenProducto
                {
                    ProductoId = producto.Id,
                    ImagenUrl = dto.ImagenUrl.Trim(),
                    PublicId = $"bicicleteria/manual/{producto.SKU}",
                    EsPrincipal = true,
                    OrdenVisualizacion = 0
                });
            }
            else if (imgPrincipal.ImagenUrl != dto.ImagenUrl.Trim())
            {
                imgPrincipal.ImagenUrl = dto.ImagenUrl.Trim();
                imgPrincipal.EsPrincipal = true;
            }
        }

        await _context.SaveChangesAsync();
        return Ok(new { mensaje = "Producto actualizado correctamente.", producto.Id, producto.SKU, producto.Nombre });
    }

    // Endpoint exclusivo de Administrador para actualizar o agregar stock
    [Authorize(Roles = "Administrador")]
    [HttpPatch("{id:int}/stock")]
    public async Task<ActionResult> ActualizarStock(int id, [FromBody] ActualizarStockDto dto)
    {
        if (dto.CantidadStock < 0)
            return BadRequest(new { mensaje = "El stock no puede ser negativo." });

        var producto = await _context.Productos.FindAsync(id);
        if (producto == null)
            return NotFound(new { mensaje = "Producto no encontrado." });

        producto.Stock = dto.CantidadStock;
        producto.FechaActualizacion = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return Ok(new
        {
            mensaje = "Stock actualizado correctamente.",
            producto.Id,
            producto.Nombre,
            StockActual = producto.Stock
        });
    }

    [Authorize(Roles = "Administrador")]
    [HttpDelete("{id:int}")]
    public async Task<ActionResult> EliminarProducto(int id)
    {
        var producto = await _context.Productos.FindAsync(id);
        if (producto == null)
            return NotFound(new { mensaje = "Producto no encontrado." });

        producto.Activo = false;
        producto.FechaActualizacion = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return Ok(new { mensaje = "Producto desactivado del catálogo." });
    }

    // Subida de imagen a Cloudinary + guardado de URL en SQL Server (tabla ImagenesProducto)
    [Authorize(Roles = "Administrador")]
    [HttpPost("{id:int}/imagenes")]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ImagenProductoDto>> SubirImagenProducto(
        int id,
        IFormFile archivo,
        [FromQuery] bool esPrincipal = false)
    {
        var producto = await _context.Productos
            .Include(p => p.Imagenes)
            .FirstOrDefaultAsync(p => p.Id == id);

        if (producto == null)
            return NotFound(new { mensaje = "Producto no encontrado." });

        try
        {
            var resultado = await _cloudinaryService.SubirImagenAsync(archivo, "bicicleteria/productos");

            if (esPrincipal)
            {
                foreach (var img in producto.Imagenes)
                    img.EsPrincipal = false;
            }

            var imagenProducto = new ImagenProducto
            {
                ProductoId = id,
                ImagenUrl = resultado.ImagenUrl,
                PublicId = resultado.PublicId,
                EsPrincipal = esPrincipal || !producto.Imagenes.Any(),
                OrdenVisualizacion = producto.Imagenes.Count
            };

            _context.ImagenesProducto.Add(imagenProducto);
            await _context.SaveChangesAsync();

            return Ok(new ImagenProductoDto(
                imagenProducto.Id,
                imagenProducto.ImagenUrl,
                imagenProducto.PublicId,
                imagenProducto.EsPrincipal,
                imagenProducto.OrdenVisualizacion));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { mensaje = ex.Message });
        }
    }

    // Eliminar imagen tanto en Cloudinary como en SQL Server
    [Authorize(Roles = "Administrador")]
    [HttpDelete("imagenes/{imagenId:int}")]
    public async Task<ActionResult> EliminarImagenProducto(int imagenId)
    {
        var imagen = await _context.ImagenesProducto.FindAsync(imagenId);
        if (imagen == null)
            return NotFound(new { mensaje = "Imagen no encontrada." });

        await _cloudinaryService.EliminarImagenAsync(imagen.PublicId);
        _context.ImagenesProducto.Remove(imagen);
        await _context.SaveChangesAsync();

        return Ok(new { mensaje = "Imagen eliminada de Cloudinary y de la base de datos." });
    }
}
