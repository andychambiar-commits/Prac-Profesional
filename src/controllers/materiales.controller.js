import prisma from "../lib/prisma.js";

// GET /api/materiales (Público)
export const listarMateriales = async (req, res) => {
  try {
    const { tecnologia } = req.query;
    const where = {};

    if (tecnologia) {
      const tecUpper = String(tecnologia).toUpperCase();
      if (!["FDM", "RESINA"].includes(tecUpper)) {
        return res.status(400).json({ message: "Tecnología inválida. Usa FDM o RESINA." });
      }
      where.tecnologia = tecUpper;
    }

    const materiales = await prisma.material.findMany({
      where,
      orderBy: [{ tecnologia: "asc" }, { nombre: "asc" }],
    });

    return res.json(materiales);
  } catch (error) {
    console.error("Error en listarMateriales:", error);
    return res.status(500).json({ message: "Error al listar materiales." });
  }
};

// GET /api/materiales/alertas?umbral=200 (Solo ADMIN_DISENADOR)
export const alertasStockBajo = async (req, res) => {
  try {
    const umbral = req.query.umbral !== undefined ? Number(req.query.umbral) : 200;
    if (Number.isNaN(umbral) || umbral < 0) {
      return res.status(400).json({ message: "El umbral debe ser un número mayor o igual a 0." });
    }

    const materialesBajos = await prisma.material.findMany({
      where: { stockGramos: { lte: umbral } },
      orderBy: { stockGramos: "asc" },
    });

    return res.json({
      umbralGramos: umbral,
      totalAlertas: materialesBajos.length,
      materiales: materialesBajos,
    });
  } catch (error) {
    console.error("Error en alertasStockBajo:", error);
    return res.status(500).json({ message: "Error al consultar alertas de stock." });
  }
};

// POST /api/materiales (Solo ADMIN_DISENADOR)
export const crearMaterial = async (req, res) => {
  try {
    const { nombre, tecnologia, color, costoPorGramo, stockGramos } = req.body;

    if (!nombre || !tecnologia || !color || costoPorGramo === undefined) {
      return res.status(400).json({
        message: "Campos obligatorios: nombre, tecnologia, color y costoPorGramo.",
      });
    }

    const tecUpper = String(tecnologia).toUpperCase().trim();
    if (!["FDM", "RESINA"].includes(tecUpper)) {
      return res.status(400).json({ message: "Tecnología inválida. Usa FDM o RESINA." });
    }

    const material = await prisma.material.create({
      data: {
        nombre: nombre.trim(),
        tecnologia: tecUpper,
        color: color.trim(),
        costoPorGramo: Number(costoPorGramo),
        stockGramos: stockGramos !== undefined ? Number(stockGramos) : 0,
      },
    });

    return res.status(201).json({
      message: "Material registrado correctamente.",
      material,
    });
  } catch (error) {
    console.error("Error en crearMaterial:", error);
    return res.status(500).json({ message: "Error al crear material." });
  }
};

// PATCH /api/materiales/:id (Solo ADMIN_DISENADOR)
export const actualizarMaterial = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID de material inválido." });
    }

    const { nombre, tecnologia, color, costoPorGramo, stockGramos } = req.body;
    const data = {};

    if (nombre !== undefined) data.nombre = nombre.trim();
    if (color !== undefined) data.color = color.trim();
    if (tecnologia !== undefined) {
      const tecUpper = String(tecnologia).toUpperCase().trim();
      if (!["FDM", "RESINA"].includes(tecUpper)) {
        return res.status(400).json({ message: "Tecnología inválida. Usa FDM o RESINA." });
      }
      data.tecnologia = tecUpper;
    }
    if (costoPorGramo !== undefined) data.costoPorGramo = Number(costoPorGramo);
    if (stockGramos !== undefined) data.stockGramos = Number(stockGramos);

    const actualizado = await prisma.material.update({
      where: { id },
      data,
    });

    return res.json({
      message: "Material actualizado correctamente.",
      material: actualizado,
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Material no encontrado." });
    }
    console.error("Error en actualizarMaterial:", error);
    return res.status(500).json({ message: "Error al actualizar material." });
  }
};

// PATCH /api/materiales/:id/recargar (Solo ADMIN_DISENADOR — Suma gramos al inventario)
export const recargarStockMaterial = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const gramos = Number(req.body.gramos);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID de material inválido." });
    }
    if (Number.isNaN(gramos) || gramos <= 0) {
      return res.status(400).json({ message: "Debes indicar 'gramos' mayor a 0." });
    }

    const actualizado = await prisma.material.update({
      where: { id },
      data: { stockGramos: { increment: gramos } },
    });

    return res.json({
      message: `Se sumaron ${gramos}g al inventario.`,
      material: actualizado,
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Material no encontrado." });
    }
    console.error("Error en recargarStockMaterial:", error);
    return res.status(500).json({ message: "Error al recargar stock." });
  }
};