// Ejemplo de cómo deben quedar las 4 rutas de cliente:
router.post("/impresion", verificarToken, requerirRol("CLIENTE"), subirArchivoCotizacion, /* tu controlador */);
router.post("/diseno", verificarToken, requerirRol("CLIENTE"), subirArchivoCotizacion, /* tu controlador */);
router.get("/mias", verificarToken, requerirRol("CLIENTE"), /* tu controlador */);
router.patch("/:id/responder", verificarToken, requerirRol("CLIENTE"), /* tu controlador */);