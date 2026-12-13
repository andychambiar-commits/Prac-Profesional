import prisma from "../lib/prisma.js";

// POST /api/pagos/:pedidoId/comprobante (Cliente — Sube comprobante de pago)
export const subirComprobante = async (req, res) => {
  try {
    const pedidoId = Number(req.params.pedidoId);
    if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
      return res.status(400).json({ message: "ID de pedido inválido." });
    }

    const pedido = await prisma.pedido.findUnique({
      where: { id: pedidoId },
      include: { pago: true },
    });

    if (!pedido || !pedido.pago) {
      return res.status(404).json({ message: "Pedido o registro de pago no encontrado." });
    }

    if (pedido.usuarioId !== req.usuario.id && req.usuario.rol !== "ADMIN_DISENADOR") {
      return res.status(403).json({ message: "No puedes subir comprobantes para el pedido de otro usuario." });
    }

    const rutaComprobante = req.file
      ? `uploads/comprobantes/${req.file.filename}`
      : req.body.comprobanteUrl?.trim();

    if (!rutaComprobante) {
      return res.status(400).json({
        message: "Debes adjuntar el archivo 'comprobante' o enviar 'comprobanteUrl'.",
      });
    }

    const pagoActualizado = await prisma.pago.update({
      where: { pedidoId },
      data: { comprobanteUrl: rutaComprobante },
    });

    return res.json({
      message: "Comprobante registrado. Queda pendiente de verificación por el estudio.",
      pago: pagoActualizado,
    });
  } catch (error) {
    console.error("Error en subirComprobante:", error);
    return res.status(500).json({ message: "Error al registrar el comprobante." });
  }
};

// POST /api/pagos/confirmar (Solo ADMIN_DISENADOR — Verifica pago y dispara descargas / órdenes EN_COLA)
export const confirmarPago = async (req, res) => {
  try {
    const { pedidoId, aprobar = true } = req.body;
    const id = Number(pedidoId);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Debes enviar un pedidoId válido." });
    }

    const resultado = await prisma.$transaction(async (tx) => {
      const pedido = await tx.pedido.findUnique({
        where: { id },
        include: {
          pago: true,
          cotizacion: true,
          detalles: { include: { producto: true } },
        },
      });

      if (!pedido || !pedido.pago) {
        throw { status: 404, message: "Pedido o registro de pago no encontrado." };
      }

      if (pedido.estadoPago === "PAGADO") {
        throw { status: 409, message: "Este pedido ya fue verificado y pagado anteriormente." };
      }

      // Si el Admin rechaza el comprobante
      if (aprobar === false) {
        const pedidoFallido = await tx.pedido.update({
          where: { id },
          data: { estadoPago: "FALLIDO" },
          include: { pago: true },
        });
        return { pedido: pedidoFallido, ordenesCreadas: [], descargasHabilitadas: false };
      }

      // 1. Marcar PAGO como VERIFICADO
      await tx.pago.update({
        where: { pedidoId: id },
        data: {
          estado: "VERIFICADO",
          fechaPago: new Date(),
        },
      });

      // 2. Detectar qué requiere impresión física vs descarga digital
      const tieneDigitales = pedido.detalles.some((d) => d.producto.tipo === "DIGITAL");
      const ordenesParaCrear = [];

      // Orden de impresión si proviene de una cotización aprobada
      if (pedido.cotizacion) {
        ordenesParaCrear.push({
          pedidoId: id,
          materialId: pedido.cotizacion.materialId || null,
          estado: "EN_COLA",
        });
      }

      // Órdenes de impresión por cada producto FISICO del carrito
      for (const detalle of pedido.detalles) {
        if (detalle.producto.tipo === "FISICO") {
          ordenesParaCrear.push({
            pedidoId: id,
            estado: "EN_COLA",
          });
        }
      }

      const ordenesCreadas = [];
      for (const dataOrden of ordenesParaCrear) {
        const nuevaOrden = await tx.ordenImpresion.create({ data: dataOrden });
        ordenesCreadas.push(nuevaOrden);
      }

      // Si solo había archivos digitales, el pedido pasa directo a ENTREGADO; si hay impresión, pasa a EN_PRODUCCION
      const nuevoEstadoGeneral = ordenesCreadas.length > 0 ? "EN_PRODUCCION" : "ENTREGADO";

      const pedidoActualizado = await tx.pedido.update({
        where: { id },
        data: {
          estadoPago: "PAGADO",
          estadoGeneral: nuevoEstadoGeneral,
        },
        include: {
          pago: true,
          detalles: { include: { producto: { select: { id: true, titulo: true, tipo: true } } } },
          ordenesImpresion: true,
        },
      });

      return {
        pedido: pedidoActualizado,
        ordenesCreadas,
        descargasHabilitadas: tieneDigitales,
      };
    });

    return res.json({
      message:
        aprobar === false
          ? "Pago marcado como FALLIDO."
          : "Pago verificado correctamente. Descargas y/o órdenes de impresión habilitadas.",
      ...resultado,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error("Error en confirmarPago:", error);
    return res.status(500).json({ message: "Error al confirmar el pago." });
  }
};