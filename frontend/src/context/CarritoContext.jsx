import { createContext, useContext, useState, useEffect } from 'react';
import axiosClient from '../api/axiosClient';
import { useAuth } from './AuthContext';
import { obtenerImagenProducto } from '../utils/productVisuals';

const CarritoContext = createContext(null);

export function CarritoProvider({ children }) {
  const { usuario } = useAuth();
  const [items, setItems] = useState(() => {
    try {
      const local = localStorage.getItem('bicicleteria_carrito_local');
      return local ? JSON.parse(local) : [];
    } catch {
      return [];
    }
  });
  const [carritoAbierto, setCarritoAbierto] = useState(false);

  const abrirCarrito = () => setCarritoAbierto(true);
  const cerrarCarrito = () => setCarritoAbierto(false);
  const toggleCarrito = () => setCarritoAbierto((prev) => !prev);

  useEffect(() => {
    localStorage.setItem('bicicleteria_carrito_local', JSON.stringify(items));
  }, [items]);

  const agregarAlCarrito = async (producto, cantidad = 1) => {
    const stockMax = typeof producto.stock === 'number' && producto.stock > 0 ? producto.stock : 99;
    let nuevaCantidadTotal = Math.min(stockMax, Math.max(1, cantidad));

    setItems((prev) => {
      const existe = prev.find((i) => i.productoId === producto.id);
      if (existe) {
        const tope = existe.stockMax || stockMax;
        nuevaCantidadTotal = Math.min(tope, existe.cantidad + cantidad);
        return prev.map((i) =>
          i.productoId === producto.id
            ? { ...i, cantidad: nuevaCantidadTotal, stockMax: tope }
            : i
        );
      }
      const precioUnitario = producto.precioDescuento ?? producto.precio;
      const imagenPrincipal = obtenerImagenProducto(producto);

      return [
        ...prev,
        {
          productoId: producto.id,
          sku: producto.sku || '',
          nombreProducto: producto.nombre,
          marcaNombre: producto.marcaNombre,
          precioUnitario,
          cantidad: nuevaCantidadTotal,
          stockMax,
          imagenPrincipal
        }
      ];
    });

    if (usuario) {
      try {
        await axiosClient.post('/ordenes/carrito/items', {
          productoId: producto.id,
          cantidad: nuevaCantidadTotal
        });
      } catch (err) {
        console.warn('Sincronización con servidor pendiente:', err.message);
      }
    }
  };

  const quitarDelCarrito = async (productoId) => {
    setItems((prev) => prev.filter((i) => i.productoId !== productoId));
    if (usuario) {
      try {
        await axiosClient.delete(`/ordenes/carrito/items/${productoId}`);
      } catch {
        // Ignorar si ya no estaba en servidor
      }
    }
  };

  const cambiarCantidad = async (productoId, nuevaCantidad) => {
    if (nuevaCantidad <= 0) {
      await quitarDelCarrito(productoId);
      return;
    }

    let cantidadFinal = nuevaCantidad;
    setItems((prev) =>
      prev.map((i) => {
        if (i.productoId !== productoId) return i;
        const tope = i.stockMax || 99;
        cantidadFinal = Math.min(tope, nuevaCantidad);
        return { ...i, cantidad: cantidadFinal };
      })
    );

    if (usuario) {
      try {
        await axiosClient.post('/ordenes/carrito/items', {
          productoId,
          cantidad: cantidadFinal
        });
      } catch {
        // Ignorar
      }
    }
  };

  const vaciarCarrito = async () => {
    setItems([]);
    localStorage.removeItem('bicicleteria_carrito_local');
    if (usuario) {
      try {
        await axiosClient.delete('/ordenes/carrito');
      } catch {
        // Ignorar
      }
    }
  };

  const totalCarrito = items.reduce((acc, item) => acc + item.precioUnitario * item.cantidad, 0);
  const cantidadTotalItems = items.reduce((acc, item) => acc + item.cantidad, 0);

  return (
    <CarritoContext.Provider
      value={{
        items,
        totalCarrito,
        cantidadTotalItems,
        agregarAlCarrito,
        quitarDelCarrito,
        cambiarCantidad,
        vaciarCarrito,
        carritoAbierto,
        abrirCarrito,
        cerrarCarrito,
        toggleCarrito
      }}
    >
      {children}
    </CarritoContext.Provider>
  );
}

export const useCarrito = () => useContext(CarritoContext);
