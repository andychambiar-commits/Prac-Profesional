import { Router } from "express";
import {
  listarMateriales,
  alertasStockBajo,
  crearMaterial,
  actualizarMaterial,
  recargarStockMaterial,
} from "../controllers/materiales.controller.js";
import { verificarToken, requerirRol } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/", listarMateriales);
router.get("/alertas", verificarToken, requerirRol("ADMIN_DISENADOR"), alertasStockBajo);
router.post("/", verificarToken, requerirRol("ADMIN_DISENADOR"), crearMaterial);
router.patch("/:id", verificarToken, requerirRol("ADMIN_DISENADOR"), actualizarMaterial);
router.patch("/:id/recargar", verificarToken, requerirRol("ADMIN_DISENADOR"), recargarStockMaterial);

export default router;