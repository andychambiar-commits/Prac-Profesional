import { Router } from "express";
import {
  obtenerPerfil,
  actualizarPerfil,
  listarUsuarios,
  cambiarRolUsuario,
} from "../controllers/usuarios.controller.js";
import { verificarToken, requerirRol } from "../middlewares/auth.middleware.js";

const router = Router();

// Rutas para cualquier usuario autenticado (CLIENTE o ADMIN_DISENADOR)
router.get("/perfil", verificarToken, obtenerPerfil);
router.patch("/perfil", verificarToken, actualizarPerfil);

// Rutas exclusivas de ADMIN_DISENADOR
router.get("/", verificarToken, requerirRol("ADMIN_DISENADOR"), listarUsuarios);
router.patch("/:id/rol", verificarToken, requerirRol("ADMIN_DISENADOR"), cambiarRolUsuario);

export default router;