import { Router } from "express";
import { subirComprobante, confirmarPago } from "../controllers/pagos.controller.js";
import { verificarToken, requerirRol } from "../middlewares/auth.middleware.js";
import { subirComprobantePago } from "../middlewares/upload.middleware.js";

const router = Router();

router.post(
  "/:pedidoId/comprobante",
  verificarToken,
  requerirRol("CLIENTE"),
  subirComprobantePago,
  subirComprobante
);
router.post("/confirmar", verificarToken, requerirRol("ADMIN_DISENADOR"), confirmarPago);

export default router;