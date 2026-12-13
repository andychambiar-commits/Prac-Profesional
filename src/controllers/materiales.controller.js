import prisma from "../lib/prisma.js";

// GET /api/materiales (Público: para llenar el selector del cotizador)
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