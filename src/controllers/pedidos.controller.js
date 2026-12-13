import path from "path";
import fs from "fs";
import prisma from "../lib/prisma.js";

// POST /api/pedidos (Cliente — Confirma carrito híbrido)
export const crearPedido = async (req, res) => {
  try {
    const {
      items = [], // [{ productoId, cantidad, colorElegido, acabado }]
      cotizacionId,
      tipoEntrega,
      direccionEnvio,
      metodoPago = "QR",
    } = req.body;

    if ((!Array.isArray(items) || items.length === 0) && !cotizacionId) {
      return res.status(400).json({
        message: "El pedido debe incluir al menos un producto en 'items' o una 'cotizacionId'.",
      });
    }

    const entregaUpper = String(tipoEntrega || "").toUpperCase();
    if (!["DESCARGA", "RETIRO", "ENVIO"].includes(entregaUpper)) {
      return res.status(400).json({
        message: "tipoEntrega inválido. Usa DESCARGA, RETIRO o ENVIO.",
      });
    }

    if (entregaUpper === "ENVIO" && (!direccionEnvio || !direccionEnvio.trim())) {
      return res.status(400).json({
        message: "Debes proporcionar direccionEnvio cuando tipoEntrega es ENVIO.",
      });
    }

    const metodoUpper = String(metodoPago).toUpperCase();
    if (!["QR", "TARJETA", "TRANSFERENCIA"].includes(metodoUpper)) {
      return res.status(400).json({
        message: "metodoPago inválido. Usa QR, TARJETA o TRANSFERENCIA.",
      });
    }

    const resultado = await prisma.$transaction(async (tx) => {
      let totalCalculado = 0;
      let tieneComponentesFisicos = false;
      const detallesParaCrear = [];

      // 1. Validar cotización si viene incluida
      let cotizacionValidada = null;
      if (cotizacionId) {
        cotizacionValidada = await tx.cotizacion.findUnique({
          where: { id: Number(cotizacionId) },
          include: { pedido: true },
        });

        if (!cotizacionValidada) {
          throw { status: 404, message: "Cotización no encontrada." };
        }
        if (cotizacionValidada.usuarioId !== req.usuario.id) {
          throw { status: 403, message: "No puedes crear un pedido con la cotización de otro usuario." };
        }
        if (cotizacionValidada.estado !== "APROBADO") {
          throw {
            status: 400,
            message: `La cotización debe estar en estado APROBADO (actual: ${cotizacionValidada.estado}).`,
          };
        }
        if (cotizacionValidada.pedido) {
          throw { status: 409, message: "Esta cotización ya fue convertida en un pedido." };
        }

        totalCalculado += Number(cotizacionValidada.precioFinal || 0);
        tieneComponentesFisicos = true;
      }

      // 2. Validar productos del carrito
      for (const item of items) {
        const prodId = Number(item.productoId);
        const cantidad = item.cantidad !== undefined ? Number(item.cantidad) : 1;

        if (!Number.isInteger(prodId) || !Number.isInteger(cantidad) || cantidad <= 0) {
          throw { status: 400, message: "Cada item requiere productoId y cantidad enteros mayores a 0." };
        }

        const producto = await tx.producto.findUnique({ where: { id: prodId } });
        if (!producto || !producto.activo) {
          throw { status: 404, message: `Producto con ID ${prodId} no encontrado o inactivo.` };
        }

        const acabadoUpper = item.acabado ? String(item.acabado).toUpperCase() : "CRUDO";
        if (!["CRUDO", "LIJADO", "PINTADO"].includes(acabadoUpper)) {
          throw { status: 400, message: "acabado inválido. Usa CRUDO, LIJADO o PINTADO." };
        }

        // Si el producto es físico y tiene stock cargado, descontamos stock; si es bajo demanda (0) igual pasa a cola de impresión
        if (producto.tipo === "FISICO") {
          tieneComponentesFisicos = true;
          if (producto.stockFisico > 0) {
            if (producto.stockFisico < cantidad) {
              throw {
                status: 400,
                message: `Stock insuficiente para '${producto.titulo}' (disponible: ${producto.stockFisico}).`,
              };
            }
            await tx.producto.update({
              where: { id: producto.id },
              data: { stockFisico: { decrement: cantidad } },
            });
          }
        }

        const precioUnit = Number(producto.precioBase);
        totalCalculado += precioUnit * cantidad;

        detallesParaCrear.push({
          productoId: producto.id,
          cantidad: producto.tipo === "DIGITAL" ? 1 : cantidad,
          precioUnitario: precioUnit,
          colorElegido: producto.tipo === "FISICO" ? item.colorElegido?.trim() || "Estándar" : null,
          acabado: producto.tipo === "FISICO" ? acabadoUpper : null,
        });
      }

      if (tieneComponentesFisicos && entregaUpper === "DESCARGA") {
        throw {
          status: 400,
          message: "El pedido contiene artículos físicos o impresiones; elige RETIRO o ENVIO.",
        };
      }

      totalCalculado = Number(totalCalculado.toFixed(2));

      // 3. Crear Pedido, Detalles y registro de Pago PENDIENTE
      const pedido = await tx.pedido.create({
        data: {
          usuarioId: req.usuario.id,
          cotizacionId: cotizacionValidada ? cotizacionValidada.id : null,
          total: totalCalculado,
          estadoPago: "PENDIENTE",
          estadoGeneral: "RECIBIDO",
          tipoEntrega: entregaUpper,
          direccionEnvio: entregaUpper === "ENVIO" ? direccionEnvio.trim() : null,
          detalles: {
            create: detallesParaCrear,
          },
          pago: {
            create: {
              metodo: metodoUpper,
              monto: totalCalculado,
              estado: "PENDIENTE",
            },
          },
        },
        include: {
          detalles: { include: { producto: { select: { id: true, titulo: true, tipo: true } } } },
          cotizacion: true,
          pago: true,
        },
      });

      return pedido;
    });

    return res.status(201).json({
      message: "Pedido registrado correctamente. Sube tu comprobante o confirma el pago para procesarlo.",
      pedido: resultado,
      instruccionesPago: {
        metodo: resultado.pago.metodo,
        montoBs: resultado.total,
        referencia: `FORGE3D-PED-${resultado.id}`,
      },
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error("Error en crearPedido:", error);
    return res.status(500).json({ message: "Error al crear el pedido." });
  }
};

// GET /api/pedidos/mios (Cliente — Mis pedidos y tracking)
export const listarMisPedidos = async (req, res) => {
  try {
    const pedidos = await prisma.pedido.findMany({
      where: { usuarioId: req.usuario.id },
      include: {
        detalles: {
          include: {
            producto: { select: { id: true, titulo: true, tipo: true, imagenUrl: true } },
          },
        },
        cotizacion: { select: { id: true, tipo: true, descripcion: true, precioFinal: true } },
        pago: true,
        ordenesImpresion: {
          include: {
            impresora: { select: { id: true, nombre: true, modelo: true } },
            material: { select: { id: true, nombre: true, color: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json(pedidos);
  } catch (error) {
    console.error("Error en listarMisPedidos:", error);
    return res.status(500).json({ message: "Error al obtener tus pedidos." });
  }
};

// GET /api/pedidos/biblioteca (Cliente — Modelos digitales comprados y pagados)
export const listarBibliotecaDigital = async (req, res) => {
  try {
    const detallesDigitales = await prisma.detallePedido.findMany({
      where: {
        pedido: {
          usuarioId: req.usuario.id,
          estadoPago: "PAGADO",
        },
        producto: {
          tipo: "DIGITAL",
        },
      },
      include: {
        producto: {
          select: { id: true, titulo: true, descripcion: true, categoria: true, imagenUrl: true },
        },
        pedido: {
          select: { id: true, createdAt: true },
        },
      },
      orderBy: { id: "desc" },
    });

    const biblioteca = detallesDigitales.map((d) => ({
      pedidoId: d.pedido.id,
      fechaCompra: d.pedido.createdAt,
      producto: d.producto,
      endpointDescarga: `/api/pedidos/${d.pedido.id}/descargar/${d.producto.id}`,
    }));

    return res.json(biblioteca);
  } catch (error) {
    console.error("Error en listarBibliotecaDigital:", error);
    return res.status(500).json({ message: "Error al obtener biblioteca digital." });
  }
};

// GET /api/pedidos/:pedidoId/descargar/:productoId (Cliente — Descarga segura de .STL)
export const descargarArchivoDigital = async (req, res) => {
  try {
    const pedidoId = Number(req.params.pedidoId);
    const productoId = Number(req.params.productoId);

    if (!Number.isInteger(pedidoId) || !Number.isInteger(productoId)) {
      return res.status(400).json({ message: "Parámetros de descarga inválidos." });
    }

    const pedido = await prisma.pedido.findUnique({
      where: { id: pedidoId },
      include: {
        detalles: {
          where: { productoId },
          include: { producto: true },
        },
      },
    });

    if (!pedido) {
      return res.status(404).json({ message: "Pedido no encontrado." });
    }

    if (pedido.usuarioId !== req.usuario.id && req.usuario.rol !== "ADMIN_DISENADOR") {
      return res.status(403).json({ message: "No tienes permiso para descargar este archivo." });
    }

    if (pedido.estadoPago !== "PAGADO") {
      return res.status(403).json({
        message: "La descarga solo se habilita cuando el pago del pedido ha sido verificado.",
      });
    }

    const detalle = pedido.detalles[0];
    if (!detalle || detalle.producto.tipo !== "DIGITAL" || !detalle.producto.urlArchivoStl) {
      return res.status(404).json({ message: "Este pedido no incluye un archivo digital descargable para ese producto." });
    }

    const ruta = detalle.producto.urlArchivoStl;

    // Si es una URL externa (ej. Cloudinary/S3), devolverla en JSON
    if (ruta.startsWith("http://") || ruta.startsWith("https://")) {
      return res.json({ urlDescarga: ruta, titulo: detalle.producto.titulo });
    }

    const rutaAbsoluta = path.resolve(ruta);
    const directorioPermitido = path.resolve("uploads", "modelos");

    if (!rutaAbsoluta.startsWith(directorioPermitido) || !fs.existsSync(rutaAbsoluta)) {
      return res.status(404).json({
        message: "El archivo físico no existe todavía en el servidor local (verifica uploads/modelos).",
        rutaRegistrada: ruta,
      });
    }

    return res.download(rutaAbsoluta, path.basename(rutaAbsoluta));
  } catch (error) {
    console.error("Error en descargarArchivoDigital:", error);
    return res.status(500).json({ message: "Error al descargar el archivo digital." });
  }
};

// GET /api/pedidos (Solo ADMIN_DISENADOR — Todos los pedidos)
export const listarTodosPedidos = async (req, res) => {
  try {
    const { estadoPago, estadoGeneral } = req.query;
    const where = {};

    if (estadoPago) where.estadoPago = String(estadoPago).toUpperCase();
    if (estadoGeneral) where.estadoGeneral = String(estadoGeneral).toUpperCase();

    const pedidos = await prisma.pedido.findMany({
      where,
      include: {
        usuario: { select: { id: true, nombre: true, email: true, telefono: true } },
        detalles: { include: { producto: { select: { id: true, titulo: true, tipo: true } } } },
        cotizacion: true,
        pago: true,
        ordenesImpresion: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json(pedidos);
  } catch (error) {
    console.error("Error en listarTodosPedidos:", error);
    return res.status(500).json({ message: "Error al listar los pedidos." });
  }
};

// GET /api/pedidos/:id (Dueño o ADMIN_DISENADOR — Detalle y tracking completo)
export const obtenerPedidoPorId = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID de pedido inválido." });
    }

    const pedido = await prisma.pedido.findUnique({
      where: { id },
      include: {
        usuario: { select: { id: true, nombre: true, email: true, telefono: true } },
        detalles: {
          include: {
            producto: { select: { id: true, titulo: true, tipo: true, imagenUrl: true } },
          },
        },
        cotizacion: { include: { material: true } },
        pago: true,
        ordenesImpresion: {
          include: {
            impresora: { select: { id: true, nombre: true, modelo: true, estado: true } },
            material: { select: { id: true, nombre: true, color: true } },
          },
        },
      },
    });

    if (!pedido) {
      return res.status(404).json({ message: "Pedido no encontrado." });
    }

    if (pedido.usuarioId !== req.usuario.id && req.usuario.rol !== "ADMIN_DISENADOR") {
      return res.status(403).json({ message: "No tienes permisos para ver este pedido." });
    }

    return res.json(pedido);
  } catch (error) {
    console.error("Error en obtenerPedidoPorId:", error);
    return res.status(500).json({ message: "Error al obtener el detalle del pedido." });
  }
};

// PATCH /api/pedidos/:id/estado (Solo ADMIN_DISENADOR — Actualizar estado de envío o entrega)
export const actualizarEstadoPedido = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { estadoGeneral } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID de pedido inválido." });
    }

    const estadoUpper = String(estadoGeneral || "").toUpperCase();
    if (!["RECIBIDO", "EN_PRODUCCION", "LISTO", "ENTREGADO"].includes(estadoUpper)) {
      return res.status(400).json({
        message: "estadoGeneral inválido. Usa RECIBIDO, EN_PRODUCCION, LISTO o ENTREGADO.",
      });
    }

    const actualizado = await prisma.pedido.update({
      where: { id },
      data: { estadoGeneral: estadoUpper },
    });

    return res.json({
      message: `Estado del pedido actualizado a ${estadoUpper}.`,
      pedido: actualizado,
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Pedido no encontrado." });
    }
    console.error("Error en actualizarEstadoPedido:", error);
    return res.status(500).json({ message: "Error al actualizar estado del pedido." });
  }
};