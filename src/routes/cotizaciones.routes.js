import { Router } from "express";
import {
  cotizarImpresion,
  solicitarDiseno,
  listarMisCotizaciones,
  listarTodasCotizaciones,
  presupuestarCotizacion,
  responderCotizacion,
} from "../controllers/cotizaciones.controller.js";
import { verificarToken, requerirRol } from "../middlewares/auth.middleware.js";
import { subirArchivoCotizacion } from "../middlewares/upload.middleware.js";

const router = Router();

// Rutas de Cliente (y Admin-Diseñador)
router.post("/impresion", verificarToken, subirArchivoCotizacion, cotizarImpresion);
router.post("/diseno", verificarToken, subirArchivoCotizacion, solicitarDiseno);
router.get("/mias", verificarToken, listarMisCotizaciones);
router.patch("/:id/responder", verificarToken, responderCotizacion);

// Rutas de Admin-Diseñador
router.get("/", verificarToken, requerirRol("ADMIN_DISENADOR"), listarTodasCotizaciones);
router.patch("/:id/presupuestar", verificarToken, requerirRol("ADMIN_DISENADOR"), presupuestarCotizacion);

export default router;