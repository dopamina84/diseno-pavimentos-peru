# Automatización de Diseño Estructural de Pavimentos (Perú)

Herramienta modular **100% offline y auditable** para el diseño estructural de las cuatro variantes de pavimentos (**Flexible, Semirrígido, Adoquinado y Rígido**) partiendo de los **Ejes Equivalentes ($EE$)**, con trazabilidad normativa estricta y **cero suposiciones**.

## Normativas Integradas y Auditadas
1. **MTC-MAN-SGGP-2014** — Manual de Carreteras: Suelos, Geología, Geotecnia y Pavimentos (R.D. N° 10-2014-MTC/14).
2. **CE.010 Pavimentos Urbanos** — Reglamento Nacional de Edificaciones (D.S. N° 010-2010-VIVIENDA).
3. **MTC-DG-2018** — Manual de Carreteras: Diseño Geométrico (R.D. N° 03-2018-MTC/14).

Todos los valores críticos afectados por OCR en los Markdown fueron verificados directamente contra las páginas de los PDFs oficiales (registro en `normativa_db/verificaciones_pdf_oficiales.json`).

## Estructura del Repositorio

```text
├── app/
│   ├── index.html                      # Aplicación web interactiva 100% offline (abrir con doble clic)
│   ├── styles.css                      # Diseño responsivo + formato de impresión Memoria de Cálculo PDF
│   └── app.js                          # Controlador UI, diagrama SVG de capas, overrides y exportadores
├── engine/
│   ├── normativa_data.js               # Catálogo normativo auditado con citas literales (UMD)
│   ├── pavement_engine.js              # Motor determinístico para las 4 variantes + DG-2018 (UMD)
│   └── xlsx_exporter.js                # Generador OOXML (.xlsx) con fórmulas vivas de Excel sin dependencias
├── normativa_db/
│   ├── mtc_sggp_2014.json              # Base normativa extraída por Auditor MTC-MAN-SGGP-2014
│   ├── ce_010_2010.json                # Base normativa extraída por Auditor CE.010
│   ├── mtc_dg_2018.json                # Base normativa extraída por Auditor MTC-DG-2018
│   ├── verificaciones_pdf_oficiales.json
│   └── REPORTE_VERIFICACION_PDF.md
├── graphify-out/
│   ├── graph.html                      # Grafo interactivo de conexiones entre las 3 normativas (Graphify)
│   ├── graph.json                      # Grafo GraphRAG
│   └── GRAPH_REPORT.md                 # Reporte de comunidades y nodos centrales
└── tests/
    └── pavement_engine.test.js         # Suite de pruebas automatizadas (Node.js)
```

## Uso Rápido

### 1. Abrir la Aplicación Interactiva (Sin servidor ni instalación)
Abre directamente `app/index.html` con doble clic en cualquier navegador (Chrome, Edge, Firefox):
- Selecciona el ámbito (**Carreteras MTC-2014** o **Urbano CE.010**) y la variante (**Flexible, Semirrígido, Adoquinado o Rígido**).
- Ingresa tus **Ejes Equivalentes ($EE$)**, **CBR de subrasante** y condiciones de vía/drenaje.
- Revisa el diagrama SVG de la estructura, alertas normativas (ej. mejoramiento si $CBR < 6\%$, pasadores obligatorios $> 4\text{M EE}$), geometría `DG-2018` y la tabla de trazabilidad con citas exactas.
- Haz clic en **Exportar Excel (.xlsx con fórmulas)** para descargar una hoja de cálculo de 3 pestañas con fórmulas vivas de Excel (`LOG10`, `2555*(CBR^0.64)`, `SN`, ecuación SI oficial MTC-2014 de losa rígida, `SUM`, `IF`), o en **Imprimir / Memoria PDF** para generar la Memoria de Cálculo formal.

### 2. Ejecutar Pruebas Automatizadas
Requiere Node.js >= 18:
```bash
node --test tests/pavement_engine.test.js
```
