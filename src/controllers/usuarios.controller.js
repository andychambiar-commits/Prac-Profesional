import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";

const CAMPOS_PUBLICOS = {
  id: true,
  nombre: true,
  email: true,
  rol: true,
  telefono: true,
  createdAt: true,
};

// GET /api/usuarios/perfil (Cliente o Admin-Diseñador)
export const obtenerPerfil = async (req, res) => {
  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id: req.usuario.id },
      select: CAMPOS_PUBLICOS,
    });

    if (!usuario) {
      return res.status(404).json({ message: "Usuario no encontrado." });
    }

    return res.json(usuario);
  } catch (error) {
    console.error("Error en obtenerPerfil:", error);
    return res.status(500).json({ message: "Error al obtener perfil." });
  }
};

// PATCH /api/usuarios/perfil (Cliente o Admin-Diseñador)
export const actualizarPerfil = async (req, res) => {
  try {
    const { nombre, telefono, password } = req.body;
    const data = {};

    if (nombre) data.nombre = nombre.trim();
    if (telefono !== undefined) data.telefono = telefono?.trim() || null;
    if (password) {
      if (password.length < 6) {
        return res.status(400).json({
          message: "La nueva contraseña debe tener al menos 6 caracteres.",
        });
      }
      data.passwordHash = await bcrypt.hash(password, 10);
    }

    const actualizado = await prisma.usuario.update({
      where: { id: req.usuario.id },
      data,
      select: CAMPOS_PUBLICOS,
    });

    return res.json({
      message: "Perfil actualizado correctamente.",
      usuario: actualizado,
    });
  } catch (error) {
    console.error("Error en actualizarPerfil:", error);
    return res.status(500).json({ message: "Error al actualizar perfil." });
  }
};

// GET /api/usuarios (Solo ADMIN_DISENADOR)
export const listarUsuarios = async (_req, res) => {
  try {
    const usuarios = await prisma.usuario.findMany({
      select: CAMPOS_PUBLICOS,
      orderBy: { createdAt: "desc" },
    });

    return res.json(usuarios);
  } catch (error) {
    console.error("Error en listarUsuarios:", error);
    return res.status(500).json({ message: "Error al listar usuarios." });
  }
};

// PATCH /api/usuarios/:id/rol (Solo ADMIN_DISENADOR)
export const cambiarRolUsuario = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { rol } = req.body;

    if (Number.isNaN(id)) {
      return res.status(400).json({ message: "ID de usuario inválido." });
    }

    if (!["CLIENTE", "ADMIN_DISENADOR"].includes(rol)) {
      return res.status(400).json({
        message: "Rol inválido. Usa CLIENTE o ADMIN_DISENADOR.",
      });
    }

    const actualizado = await prisma.usuario.update({
      where: { id },
      data: { rol },
      select: CAMPOS_PUBLICOS,
    });

    return res.json({
      message: "Rol actualizado correctamente.",
      usuario: actualizado,
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Usuario no encontrado." });
    }
    console.error("Error en cambiarRolUsuario:", error);
    return res.status(500).json({ message: "Error al cambiar rol." });
  }
};