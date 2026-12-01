/**
 * Catálogo Normativo Auditado — Diseño Estructural de Pavimentos (Perú)
 * Fuentes 100% verificadas:
 *  - MTC-MAN-SGGP-2014 (R.D. N° 10-2014-MTC/14)
 *  - CE.010 Pavimentos Urbanos (D.S. N° 010-2010-VIVIENDA)
 *  - MTC-DG-2018 (R.D. N° 03-2018-MTC/14)
 *  - Verificaciones directas en PDFs oficiales (verificaciones_pdf_oficiales.json)
 *
 * Módulo UMD: funciona en Node.js (require) y en navegador (window.NORMATIVA_DATA).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NORMATIVA_DATA = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CITAS = {
    SUBRASANTE_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. IV / Cap. XII',
      numeral: '4.4 / 12.1.1.II.b',
      tabla: 'Cuadro 4.11 y Cuadro 12.4',
      criterio: 'Clasificación de subrasante en 6 categorías (S0 a S5). Umbral mínimo CBR >= 6% en últimos 0.60 m; valores menores exigen estabilización o reemplazo.'
    },
    MR_TRRL_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XII',
      numeral: '12.1.1.II.b',
      tabla: 'Cuadro 12.5 (Correlación TRRL)',
      criterio: 'Ecuación MR (psi) = 2555 × CBR^0.64 adoptada por el manual para correlacionar CBR con Módulo Resiliente en diseño estructural.'
    },
    TRAFICO_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. VI / XII / XIV',
      numeral: '6.4 / 12.1 / 14.1',
      tabla: 'Cuadros 6.15, 12.1–12.3 y 14.1–14.3',
      criterio: 'Clasificación de tráfico en Ejes Equivalentes (EE de 8.2 t) en rangos Tp0 a Tp15 (>30M EE requiere Estudio Especial).'
    },
    CONFIABILIDAD_FLEX_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XII',
      numeral: '12.1.1.II.c',
      tabla: 'Cuadros 12.6, 12.7 y 12.8',
      criterio: 'Nivel de confiabilidad R (%) y desviación normal estándar ZR para pavimentos flexibles y semirrígidos (1 etapa 10/20 años o 2 etapas de 10 años).'
    },
    CONFIABILIDAD_RIG_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XIV',
      numeral: '14.1.1.II',
      tabla: 'Cuadro 14.5',
      criterio: 'Nivel de confiabilidad R (%) y ZR para pavimentos rígidos (una etapa 20 años). Nota MTC: Tp12–Tp14 utilizan R=90% (ZR=-1.282), distinto al 95% de flexibles.'
    },
    S0_FLEX_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XII',
      numeral: '12.1.1.II.d',
      tabla: 'Cuadro 12.9',
      criterio: 'Desviación estándar combinada So = 0.45 para pavimentos flexibles y semirrígidos.'
    },
    S0_RIG_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XIV',
      numeral: '14.1.1.II',
      tabla: 'Cuadro 14.6',
      criterio: 'Desviación estándar combinada So = 0.35 para pavimentos rígidos.'
    },
    SERVICIABILIDAD_FLEX_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XII',
      numeral: '12.1.1.II.f',
      tabla: 'Cuadros 12.10, 12.11 y 12.12',
      criterio: 'Índices de serviciabilidad inicial (Pi), final (Pt) y pérdida ΔPSI según rango de tráfico para pavimentos flexibles y semirrígidos.'
    },
    SERVICIABILIDAD_RIG_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XIV',
      numeral: '14.1.1.II',
      tabla: 'Cuadro 14.4',
      criterio: 'Índices de serviciabilidad inicial (Pi), final (Pt) y pérdida ΔPSI según rango de tráfico para pavimentos rígidos.'
    },
    ECUACION_FLEX_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XII',
      numeral: '12.1.1.II / 12.1.1.II.g',
      tabla: 'Ecuación AASHTO 93 y Ecuación SN (verificada en PDF)',
      criterio: 'Cálculo del Número Estructural requerido (SN) y conversión a espesores en cm mediante SN = a1·d1 + a2·d2·m2 + a3·d3·m3 con ai en /cm.'
    },
    COEF_AI_FLEX_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XII',
      numeral: '12.1.1.II.g',
      tabla: 'Cuadro 12.13 (verificado en PDF)',
      criterio: 'Coeficientes estructurales ai (/cm) de carpeta asfáltica, bases y subbases granulares. TSB y Lechada tienen aporte estructural nulo (*).'
    },
    COEF_AI_SEMI_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XIII',
      numeral: '13.1.1',
      tabla: 'Cuadro 13.1 (verificado en PDF)',
      criterio: 'Coeficientes estructurales ai (/cm) para pavimentos semirrígidos: CAC (0.170), BTA Marshall 1500 lb (0.115), BTC f\'c 7d=35 kg/cm² (0.070), BTCal f\'c 7d=12 kg/cm² (0.080).'
    },
    DRENAJE_MI_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XII',
      numeral: '12.1.1.II.g',
      tabla: 'Cuadros 12.14 y 12.15',
      criterio: 'Coeficiente de drenaje mi para capas granulares no tratadas según calidad del drenaje y % de tiempo expuesto a humedad cercana a saturación (catálogos asumen mi = 1.00).'
    },
    CATALOGO_SN_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XII',
      numeral: '12.1.1.II.g',
      tabla: 'Cuadro 12.16',
      criterio: 'Catálogo referencial de Números Estructurales (SN) requeridos para CAC + BG + SBG (20 años, 1 etapa) por tráfico Tp0–Tp14 y categoría de subrasante S2–S5.'
    },
    MINIMOS_FLEX_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XII',
      numeral: '12.2',
      tabla: 'Cuadro 12.17 (verificado en PDF)',
      criterio: 'Espesores mínimos constructivos recomendados de capa superficial y base granular según rango de tráfico. Mínimo absoluto CAC = 40 mm y granulares = 150 mm.'
    },
    ADOQUIN_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XIII',
      numeral: '13.4 y 13.4.1',
      tabla: 'Cuadro 13.6 y Cuadro 13-8 (verificados en PDF)',
      criterio: 'Pavimento semirrígido con adoquines de concreto (método ICPI / Rada et al. + AASHTO 93, hasta 15M EE). Adoquín 60/80/100 mm + cama arena 40 mm + base mínima BG 100 / BTA 90 / BTC 100 mm.'
    },
    ECUACION_RIG_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XIV',
      numeral: '14.1.1',
      tabla: 'Ecuación AASHTO 93 en SI (verificada en PDF)',
      criterio: 'Ecuación métrica oficial MTC-2014 para espesor de losa de concreto simple D (mm), con Mr y Ec en MPa y k en MPa/m.'
    },
    KC_RIG_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XIV',
      numeral: '14.1.1.II',
      tabla: 'Ecuación Módulo de Reacción Combinado Kc y Figura 14.1 (PCA)',
      criterio: 'Kc = [1 + (h/38)² · (K1/K0)^(2/3)]^0.5 · K0 (h en cm), incrementando el módulo k de subrasante por efecto de la subbase.'
    },
    MR_EC_RIG_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XIV',
      numeral: '14.1.1.II',
      tabla: 'Cuadro 14.7 y Ecuación ACI',
      criterio: 'Resistencia mínima a flexotracción Mr (40/42/45 kg/cm²) y f\'c equivalente (280/300/350 kg/cm²) según tráfico; Ec (psi) = 57,000·√f\'c(psi).'
    },
    J_RIG_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XIV',
      numeral: '14.1.1.II / 14.2',
      tabla: 'Cuadro 14.10 y Nota Fig. 14.9',
      criterio: 'Coeficiente de transferencia de carga J según tipo de berma y uso de pasadores. J = 4.0 (sin pasadores y berma granular/asfáltica) solo aplica hasta 1\'000,000 EE.'
    },
    CD_RIG_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XIV',
      numeral: '14.1.1.II',
      tabla: 'Cuadro 14.9',
      criterio: 'Coeficiente de drenaje Cd para pavimentos rígidos según calidad del drenaje y % de tiempo en saturación (catálogos asumen Cd = 1.00).'
    },
    JUNTAS_RIG_MTC: {
      norma: 'MTC-MAN-SGGP-2014',
      capitulo: 'Cap. XIV',
      numeral: '14.3.1–14.3.4',
      tabla: 'Cuadros 14.11, 14.12 y 14.13',
      criterio: 'Longitud de losa <= 1.25×ancho y <= 4.50 m; corte de contracción = D/3; pasadores obligatorios para EE > 4\'000,000 (Cuadro 14.12); barras de amarre en junta longitudinal (Cuadro 14.13).'
    },
    CE010_TABLA30: {
      norma: 'CE.010 Pavimentos Urbanos (D.S. N° 010-2010)',
      capitulo: 'Cap. 4',
      numeral: '4.2',
      tabla: 'Tabla 30 (verificada en PDF)',
      criterio: 'Espesores mínimos de rodadura, CBR mínimo de base/subbase, compactación de subrasante (>=250/300 mm) y resistencias mínimas por tipo de vía urbana.'
    },
    CE010_ADOQUIN: {
      norma: 'CE.010 Pavimentos Urbanos (D.S. N° 010-2010)',
      capitulo: 'Cap. 3 y Anexo F',
      numeral: '3.4.6 / Anexo F',
      tabla: 'Tablas 19–22, Tabla 30 y Ecuación EALs ajustados (verificadas en PDF)',
      criterio: 'Adoquines de concreto NTP 399.611: f\'c >= 38 MPa vehicular, cama arena 25–40 mm, confinamiento lateral obligatorio, EALs ajustados = FR × EALs.'
    },
    CE010_RIGIDO: {
      norma: 'CE.010 Pavimentos Urbanos (D.S. N° 010-2010)',
      capitulo: 'Cap. 4 y Anexo D',
      numeral: '4.2 / Anexo D',
      tabla: 'Tabla 30 y criterios de juntas urbanas',
      criterio: 'Losa urbana mínima >=150 mm (locales/colectoras/arteriales) y >=200 mm (expresas), MR >= 3.4 MPa (34 kg/cm²), subbase CBR >= 30%, juntas a D/4 (D/3 sobre estabilizada), espaciamiento 3.0–4.6 m.'
    },
    DG2018_CALZADA: {
      norma: 'MTC-DG-2018',
      capitulo: 'Cap. III',
      numeral: '304.03',
      tabla: 'Tabla 304.01 (verificada en PDF)',
      criterio: 'Ancho mínimo de calzada en tangente según clasificación por demanda, orografía y velocidad de diseño. Tercera Clase pavimentada debe cumplir condiciones de Segunda Clase (101.05).'
    },
    DG2018_BERMAS: {
      norma: 'MTC-DG-2018',
      capitulo: 'Cap. III',
      numeral: '304.04',
      tabla: 'Tabla 304.02 (verificada en PDF)',
      criterio: 'Ancho mínimo de bermas laterales derecha e izquierda (1.50 m Autopista 1ra; 1.20 m Autopista 2da). Si se pavimenta exige s.a.c. >= 0.50 m; si berma < 2.60 m requiere ensanches (Tabla 304.12).'
    },
    DG2018_BOMBEO: {
      norma: 'MTC-DG-2018',
      capitulo: 'Cap. III',
      numeral: '304.05',
      tabla: 'Tabla 304.03',
      criterio: 'Bombeo transversal de la calzada según tipo de superficie de rodadura y precipitación anual (<500 vs >500 mm/año).'
    }
  };

  // Categorías de Subrasante (MTC Cuadro 4.11 / 12.4)
  const SUBRASANTE_MTC = [
    { codigo: 'S0', nombre: 'Inadecuada', cbrMin: 0, cbrMax: 3, requiereEstabilizacion: true, cbrDisenoMin: 6 },
    { codigo: 'S1', nombre: 'Insuficiente', cbrMin: 3, cbrMax: 6, requiereEstabilizacion: true, cbrDisenoMin: 6 },
    { codigo: 'S2', nombre: 'Regular', cbrMin: 6, cbrMax: 10, requiereEstabilizacion: false, cbrDisenoMin: null },
    { codigo: 'S3', nombre: 'Buena', cbrMin: 10, cbrMax: 20, requiereEstabilizacion: false, cbrDisenoMin: null },
    { codigo: 'S4', nombre: 'Muy Buena', cbrMin: 20, cbrMax: 30, requiereEstabilizacion: false, cbrDisenoMin: null },
    { codigo: 'S5', nombre: 'Excelente', cbrMin: 30, cbrMax: Infinity, requiereEstabilizacion: false, cbrDisenoMin: null }
  ];

  // Clasificación de Tráfico MTC (Cuadros 6.15, 12.6, 12.7, 12.10–12.12, 14.4, 14.5, 12.17)
  const TRAFICO_MTC = [
    { id: 'Tp0', grupo: 'Bajo Volumen', eeMin: 0, eeMax: 150000, R_flex_1e: 65, ZR_flex_1e: -0.385, R_flex_2e: 81, ZR_flex_2e: -0.878, R_rig: 65, ZR_rig: -0.385, pi_flex: 3.8, pt_flex: 2.0, pi_rig: 4.1, pt_rig: 2.0, min_cac_mm: 50, min_bg_mm: 150 },
    { id: 'Tp1', grupo: 'Bajo Volumen', eeMin: 150000, eeMax: 300000, R_flex_1e: 70, ZR_flex_1e: -0.524, R_flex_2e: 84, ZR_flex_2e: -0.994, R_rig: 70, ZR_rig: -0.524, pi_flex: 3.8, pt_flex: 2.0, pi_rig: 4.1, pt_rig: 2.0, min_cac_mm: 50, min_bg_mm: 150 },
    { id: 'Tp2', grupo: 'Bajo Volumen', eeMin: 300000, eeMax: 500000, R_flex_1e: 75, ZR_flex_1e: -0.674, R_flex_2e: 87, ZR_flex_2e: -1.126, R_rig: 75, ZR_rig: -0.674, pi_flex: 3.8, pt_flex: 2.0, pi_rig: 4.1, pt_rig: 2.0, min_cac_mm: 50, min_bg_mm: 150 },
    { id: 'Tp3', grupo: 'Bajo Volumen', eeMin: 500000, eeMax: 750000, R_flex_1e: 80, ZR_flex_1e: -0.842, R_flex_2e: 89, ZR_flex_2e: -1.227, R_rig: 80, ZR_rig: -0.842, pi_flex: 3.8, pt_flex: 2.0, pi_rig: 4.1, pt_rig: 2.0, min_cac_mm: 70, min_bg_mm: 150 },
    { id: 'Tp4', grupo: 'Bajo Volumen', eeMin: 750000, eeMax: 1000000, R_flex_1e: 80, ZR_flex_1e: -0.842, R_flex_2e: 89, ZR_flex_2e: -1.227, R_rig: 80, ZR_rig: -0.842, pi_flex: 3.8, pt_flex: 2.0, pi_rig: 4.1, pt_rig: 2.0, min_cac_mm: 80, min_bg_mm: 200 },
    { id: 'Tp5', grupo: 'Resto de Caminos', eeMin: 1000000, eeMax: 1500000, R_flex_1e: 85, ZR_flex_1e: -1.036, R_flex_2e: 92, ZR_flex_2e: -1.405, R_rig: 85, ZR_rig: -1.036, pi_flex: 4.0, pt_flex: 2.5, pi_rig: 4.3, pt_rig: 2.5, min_cac_mm: 80, min_bg_mm: 200 },
    { id: 'Tp6', grupo: 'Resto de Caminos', eeMin: 1500000, eeMax: 3000000, R_flex_1e: 85, ZR_flex_1e: -1.036, R_flex_2e: 92, ZR_flex_2e: -1.405, R_rig: 85, ZR_rig: -1.036, pi_flex: 4.0, pt_flex: 2.5, pi_rig: 4.3, pt_rig: 2.5, min_cac_mm: 90, min_bg_mm: 200 },
    { id: 'Tp7', grupo: 'Resto de Caminos', eeMin: 3000000, eeMax: 5000000, R_flex_1e: 85, ZR_flex_1e: -1.036, R_flex_2e: 92, ZR_flex_2e: -1.405, R_rig: 85, ZR_rig: -1.036, pi_flex: 4.0, pt_flex: 2.5, pi_rig: 4.3, pt_rig: 2.5, min_cac_mm: 90, min_bg_mm: 200 },
    { id: 'Tp8', grupo: 'Resto de Caminos', eeMin: 5000000, eeMax: 7500000, R_flex_1e: 90, ZR_flex_1e: -1.282, R_flex_2e: 95, ZR_flex_2e: -1.645, R_rig: 90, ZR_rig: -1.282, pi_flex: 4.0, pt_flex: 2.5, pi_rig: 4.3, pt_rig: 2.5, min_cac_mm: 100, min_bg_mm: 250 },
    { id: 'Tp9', grupo: 'Resto de Caminos', eeMin: 7500000, eeMax: 10000000, R_flex_1e: 90, ZR_flex_1e: -1.282, R_flex_2e: 95, ZR_flex_2e: -1.645, R_rig: 90, ZR_rig: -1.282, pi_flex: 4.0, pt_flex: 2.5, pi_rig: 4.3, pt_rig: 2.5, min_cac_mm: 110, min_bg_mm: 250 },
    { id: 'Tp10', grupo: 'Resto de Caminos', eeMin: 10000000, eeMax: 12500000, R_flex_1e: 90, ZR_flex_1e: -1.282, R_flex_2e: 95, ZR_flex_2e: -1.645, R_rig: 90, ZR_rig: -1.282, pi_flex: 4.0, pt_flex: 2.5, pi_rig: 4.3, pt_rig: 2.5, min_cac_mm: 120, min_bg_mm: 250 },
    { id: 'Tp11', grupo: 'Resto de Caminos', eeMin: 12500000, eeMax: 15000000, R_flex_1e: 90, ZR_flex_1e: -1.282, R_flex_2e: 95, ZR_flex_2e: -1.645, R_rig: 90, ZR_rig: -1.282, pi_flex: 4.0, pt_flex: 2.5, pi_rig: 4.3, pt_rig: 2.5, min_cac_mm: 130, min_bg_mm: 250 },
    { id: 'Tp12', grupo: 'Resto de Caminos', eeMin: 15000000, eeMax: 20000000, R_flex_1e: 95, ZR_flex_1e: -1.645, R_flex_2e: 97, ZR_flex_2e: -1.881, R_rig: 90, ZR_rig: -1.282, pi_flex: 4.2, pt_flex: 3.0, pi_rig: 4.5, pt_rig: 3.0, min_cac_mm: 140, min_bg_mm: 250 },
    { id: 'Tp13', grupo: 'Resto de Caminos', eeMin: 20000000, eeMax: 25000000, R_flex_1e: 95, ZR_flex_1e: -1.645, R_flex_2e: 97, ZR_flex_2e: -1.881, R_rig: 90, ZR_rig: -1.282, pi_flex: 4.2, pt_flex: 3.0, pi_rig: 4.5, pt_rig: 3.0, min_cac_mm: 150, min_bg_mm: 300 },
    { id: 'Tp14', grupo: 'Resto de Caminos', eeMin: 25000000, eeMax: 30000000, R_flex_1e: 95, ZR_flex_1e: -1.645, R_flex_2e: 97, ZR_flex_2e: -1.881, R_rig: 90, ZR_rig: -1.282, pi_flex: 4.2, pt_flex: 3.0, pi_rig: 4.5, pt_rig: 3.0, min_cac_mm: 150, min_bg_mm: 300 },
    { id: 'Tp15', grupo: 'Estudio Especial (>30M EE)', eeMin: 30000000, eeMax: Infinity, R_flex_1e: 95, ZR_flex_1e: -1.645, R_flex_2e: 97, ZR_flex_2e: -1.881, R_rig: 95, ZR_rig: -1.645, pi_flex: 4.2, pt_flex: 3.0, pi_rig: 4.5, pt_rig: 3.0, min_cac_mm: 150, min_bg_mm: 300 }
  ];

  // Catálogo SN Requeridos MTC Cuadro 12.16 (CAC + BG + SBG, 20 años, 1 etapa)
  const CATALOGO_SN_12_16 = {
    Tp0:  { S2: 2.136, S3: 1.871, S4: 1.557, S5: 1.392 },
    Tp1:  { S2: 2.470, S3: 2.165, S4: 1.809, S5: 1.625 },
    Tp2:  { S2: 2.702, S3: 2.367, S4: 1.979, S5: 1.780 },
    Tp3:  { S2: 2.956, S3: 2.593, S4: 2.173, S5: 1.959 },
    Tp4:  { S2: 3.107, S3: 2.725, S4: 2.283, S5: 2.059 },
    Tp5:  { S2: 3.434, S3: 3.012, S4: 2.521, S5: 2.274 },
    Tp6:  { S2: 3.866, S3: 3.395, S4: 2.841, S5: 2.561 },
    Tp7:  { S2: 4.206, S3: 3.707, S4: 3.105, S5: 2.797 },
    Tp8:  { S2: 4.630, S3: 4.103, S4: 3.449, S5: 3.107 },
    Tp9:  { S2: 4.837, S3: 4.300, S4: 3.624, S5: 3.267 },
    Tp10: { S2: 5.092, S3: 4.552, S4: 3.869, S5: 3.501 },
    Tp11: { S2: 5.226, S3: 4.679, S4: 3.985, S5: 3.609 },
    Tp12: { S2: 5.341, S3: 4.883, S4: 4.173, S5: 3.786 },
    Tp13: { S2: 5.907, S3: 5.323, S4: 4.580, S5: 4.172 },
    Tp14: { S2: 6.052, S3: 5.460, S4: 4.708, S5: 4.293 }
  };

  // Coeficientes estructurales ai (/cm) — Cuadros 12.13 y 13.1 (verificados en PDF)
  const MATERIALES = {
    rodadura_flexible: {
      CAC: { nombre: 'Carpeta Asfáltica en Caliente (Módulo 2,965 MPa / 430,000 psi)', a: 0.170, maxEE: Infinity, minCm: 4.0, nota: 'Valor máximo; exige control riguroso y Marshall > 1000 kg-f (Cuadro 12.13).' },
      CAF: { nombre: 'Carpeta Asfáltica en Frío (mezcla con emulsión)', a: 0.125, maxEE: 1000000, minCm: 5.0, nota: 'Recomendada solo para Tráfico <= 1\'000,000 EE (Cuadro 12.13).' },
      MICRO: { nombre: 'Micropavimento (25 mm)', a: 0.130, maxEE: 1000000, minCm: 2.5, nota: 'Recomendado solo para Tráfico <= 1\'000,000 EE (Cuadro 12.13).' },
      TSB: { nombre: 'Tratamiento Superficial Bicapa (TSB)', a: 0.0, maxEE: 500000, minCm: 2.5, nota: 'Sin aporte estructural (*); <= 500,000 EE y pendiente <= 8% (Cuadro 12.13).' },
      LECHADA: { nombre: 'Lechada Asfáltica (Slurry Seal 12 mm)', a: 0.0, maxEE: 500000, minCm: 1.2, nota: 'Sin aporte estructural (*); <= 500,000 EE y pendiente <= 8% (Cuadro 12.13).' }
    },
    base_flexible: {
      BG_CBR80: { nombre: 'Base Granular CBR >= 80%', a: 0.052, minCm: 15.0, esGranular: true, nota: 'Para tráfico <= 10\'000,000 EE (Cuadro 10.2 / 12.13).' },
      BG_CBR100: { nombre: 'Base Granular CBR >= 100%', a: 0.054, minCm: 15.0, esGranular: true, nota: 'Obligatoria para tráfico > 10\'000,000 EE o vías arteriales/expresas urbanas.' }
    },
    base_semirrigida: {
      BTA: { nombre: 'Base Granular Tratada con Asfalto (Marshall = 1500 lb)', a: 0.115, minCm: 10.0, esGranular: false, nota: 'Cuadro 13.1 (a2a = 0.115/cm). Recomendada para todo tráfico.' },
      BTC: { nombre: 'Base Granular Tratada con Cemento (f\'c 7d = 35 kg/cm²)', a: 0.070, minCm: 15.0, esGranular: false, nota: 'Cuadro 13.1 (a2b = 0.070/cm). Recomendada para todo tráfico.' },
      BTCAL: { nombre: 'Base Granular Tratada con Cal (f\'c 7d = 12 kg/cm²)', a: 0.080, minCm: 15.0, esGranular: false, nota: 'Cuadro 13.1 (a2c = 0.080/cm). Recomendada para todo tráfico.' }
    },
    subbase: {
      SBG_CBR40: { nombre: 'Subbase Granular CBR >= 40%', a: 0.047, minCm: 15.0, esGranular: true, nota: 'Cuadro 10.1 / 12.13 (a3 = 0.047/cm). Mínimo constructivo 150 mm.' },
      SBG_CBR60: { nombre: 'Subbase Granular CBR >= 60%', a: 0.050, minCm: 15.0, esGranular: true, nota: 'Exigida en pavimento rígido para tráfico > 15\'000,000 EE (Cap. XIV).' },
      NINGUNA: { nombre: 'Sin Subbase (solo si subrasante S4/S5 o espesor mínimo cubierto)', a: 0.0, minCm: 0.0, esGranular: true, nota: 'Evaluar drenaje y protección de subrasante.' }
    },
    base_adoquin: {
      BG_CBR80: { nombre: 'Base Granular CBR >= 80%', a: 0.052, minCm: 10.0, esGranular: true, nota: 'Mínimo constructivo 100 mm bajo adoquín (MTC 13.4.1 / CE.010).' },
      BTA: { nombre: 'Base Tratada con Asfalto', a: 0.115, minCm: 9.0, esGranular: false, nota: 'Mínimo constructivo 90 mm bajo adoquín (MTC 13.4.1).' },
      BTC: { nombre: 'Base Tratada con Cemento', a: 0.070, minCm: 10.0, esGranular: false, nota: 'Mínimo constructivo 100 mm bajo adoquín (MTC 13.4.1).' }
    }
  };

  // Coeficientes de drenaje mi (Cuadro 12.15) — valor central del rango normativo
  const DRENAJE_MI = {
    Excelente:        { '<1%': 1.375, '1%-5%': 1.325, '5%-25%': 1.25, '>25%': 1.20 },
    Bueno:            { '<1%': 1.30,  '1%-5%': 1.20,  '5%-25%': 1.075, '>25%': 1.00 },
    Regular:          { '<1%': 1.20,  '1%-5%': 1.10,  '5%-25%': 0.90, '>25%': 0.80 },
    Insuficiente:     { '<1%': 1.10,  '1%-5%': 0.925, '5%-25%': 0.70, '>25%': 0.60 },
    'Muy Insuficiente': { '<1%': 1.00, '1%-5%': 0.85, '5%-25%': 0.575, '>25%': 0.40 }
  };

  // Coeficientes de drenaje Cd para Pavimento Rígido (Cuadro 14.9)
  const DRENAJE_CD = {
    Excelente:        { '<1%': 1.225, '1%-5%': 1.175, '5%-25%': 1.125, '>25%': 1.10 },
    Bueno:            { '<1%': 1.175, '1%-5%': 1.125, '5%-25%': 1.05,  '>25%': 1.00 },
    Regular:          { '<1%': 1.125, '1%-5%': 1.05,  '5%-25%': 0.95,  '>25%': 0.90 },
    Insuficiente:     { '<1%': 1.05,  '1%-5%': 0.95,  '5%-25%': 0.85,  '>25%': 0.80 },
    'Muy Insuficiente': { '<1%': 0.95, '1%-5%': 0.85, '5%-25%': 0.75,  '>25%': 0.70 }
  };

  // Correlación CBR (%) -> k0 (MPa/m) basada en PCA 1971 / Figura 14.1 MTC-2014
  // Puntos de control estándar PCA (2%->20, 3%->27, 5%->36, 6%->40, 10%->54, 15%->63, 20%->70, 30%->82, 50%->110, 80%->145 MPa/m)
  const CORRELACION_CBR_K_PCA = [
    [2, 20], [3, 27], [4, 32], [5, 36], [6, 40], [8, 47], [10, 54],
    [15, 63], [20, 70], [30, 82], [40, 96], [50, 110], [80, 145], [100, 165]
  ];

  // Pasadores (Dowels) — Cuadro 14.12
  const PASADORES_CUADRO_14_12 = [
    { dMin: 150, dMax: 200, diametroMm: 25, diametroPulg: '1"', longitudMm: 410, separacionMm: 300 },
    { dMin: 200, dMax: 300, diametroMm: 32, diametroPulg: '1 1/4"', longitudMm: 460, separacionMm: 300 },
    { dMin: 300, dMax: 430, diametroMm: 38, diametroPulg: '1 1/2"', longitudMm: 510, separacionMm: 380 }
  ];

  // Barras de amarre — Cuadro 14.13
  const BARRAS_AMARRE_CUADRO_14_13 = [
    { dMm: 150, diamCm: 1.27, diamPulg: '1/2"', longCm: 66, esp300: 76, esp360: 76 },
    { dMm: 160, diamCm: 1.27, diamPulg: '1/2"', longCm: 69, esp300: 76, esp360: 76 },
    { dMm: 170, diamCm: 1.27, diamPulg: '1/2"', longCm: 70, esp300: 76, esp360: 76 },
    { dMm: 180, diamCm: 1.27, diamPulg: '1/2"', longCm: 71, esp300: 76, esp360: 76 },
    { dMm: 190, diamCm: 1.27, diamPulg: '1/2"', longCm: 74, esp300: 76, esp360: 76 },
    { dMm: 200, diamCm: 1.27, diamPulg: '1/2"', longCm: 76, esp300: 76, esp360: 76 },
    { dMm: 210, diamCm: 1.27, diamPulg: '1/2"', longCm: 78, esp300: 76, esp360: 76 },
    { dMm: 220, diamCm: 1.27, diamPulg: '1/2"', longCm: 79, esp300: 76, esp360: 76 },
    { dMm: 230, diamCm: 1.59, diamPulg: '5/8"', longCm: 76, esp300: 91, esp360: 91 },
    { dMm: 240, diamCm: 1.59, diamPulg: '5/8"', longCm: 79, esp300: 91, esp360: 91 },
    { dMm: 250, diamCm: 1.59, diamPulg: '5/8"', longCm: 81, esp300: 91, esp360: 91 },
    { dMm: 260, diamCm: 1.59, diamPulg: '5/8"', longCm: 82, esp300: 91, esp360: 91 },
    { dMm: 270, diamCm: 1.59, diamPulg: '5/8"', longCm: 84, esp300: 91, esp360: 91 },
    { dMm: 280, diamCm: 1.59, diamPulg: '5/8"', longCm: 86, esp300: 91, esp360: 91 },
    { dMm: 290, diamCm: 1.59, diamPulg: '5/8"', longCm: 89, esp300: 91, esp360: 91 },
    { dMm: 300, diamCm: 1.59, diamPulg: '5/8"', longCm: 91, esp300: 91, esp360: 91 }
  ];

  // CE.010 Vías Urbanas (Tabla 30 y Anexo F Tabla F2)
  const VIAS_URBANAS_CE010 = {
    LOCAL: {
      nombre: 'Vía Local',
      subrasanteCompMm: 250,
      minFlexMm: 50,
      minRigMm: 150,
      minAdoquinMm: 60,
      adoquinPermitido: true,
      cbrBaseMin: 80,
      FR_adoquin: 1.0,
      R_sugerido: 75,
      ZR_sugerido: -0.674,
      calicataM2: 1800
    },
    COLECTORA: {
      nombre: 'Vía Colectora',
      subrasanteCompMm: 250,
      minFlexMm: 60,
      minRigMm: 150,
      minAdoquinMm: 80,
      adoquinPermitido: true,
      cbrBaseMin: 80,
      FR_adoquin: 1.5,
      R_sugerido: 85,
      ZR_sugerido: -1.036,
      calicataM2: 1500
    },
    ARTERIAL: {
      nombre: 'Vía Arterial',
      subrasanteCompMm: 300,
      minFlexMm: 70,
      minRigMm: 150,
      minAdoquinMm: null,
      adoquinPermitido: false,
      cbrBaseMin: 100,
      FR_adoquin: 2.0,
      R_sugerido: 90,
      ZR_sugerido: -1.282,
      calicataM2: 1200
    },
    EXPRESA: {
      nombre: 'Vía Expresa',
      subrasanteCompMm: 300,
      minFlexMm: 80,
      minRigMm: 200,
      minAdoquinMm: null,
      adoquinPermitido: false,
      cbrBaseMin: 100,
      FR_adoquin: 2.5,
      R_sugerido: 95,
      ZR_sugerido: -1.645,
      calicataM2: 1000
    }
  };

  // MTC-DG-2018 Clasificación, Calzada (Tabla 304.01), Bermas (Tabla 304.02) y Bombeo (Tabla 304.03)
  const DG2018_CLASES = {
    AUTOPISTA_1: {
      nombre: 'Autopista de Primera Clase (IMDA > 6,000)',
      calzadaPorOro: { 1: 7.20, 2: 7.20, 3: 7.20, 4: 7.20 },
      bermaDerPorOro: { 1: 3.00, 2: 3.00, 3: 3.00, 4: 3.00 },
      bermaIzq: 1.50
    },
    AUTOPISTA_2: {
      nombre: 'Autopista de Segunda Clase (4,001 – 6,000)',
      calzadaPorOro: { 1: 7.20, 2: 7.20, 3: 7.20, 4: 7.20 },
      bermaDerPorOro: { 1: 3.00, 2: 3.00, 3: 2.60, 4: 2.60 },
      bermaIzq: 1.20
    },
    CARRETERA_1: {
      nombre: 'Carretera de Primera Clase (2,001 – 4,000)',
      calzadaPorOro: { 1: 7.20, 2: 7.20, 3: 7.20, 4: 7.20 },
      bermaDerPorOro: { 1: 3.00, 2: 3.00, 3: 2.60, 4: 2.60 },
      bermaIzq: 0
    },
    CARRETERA_2: {
      nombre: 'Carretera de Segunda Clase (400 – 2,000)',
      calzadaPorOro: { 1: 7.20, 2: 7.20, 3: 6.60, 4: 6.60 },
      bermaDerPorOro: { 1: 2.00, 2: 2.00, 3: 1.20, 4: 1.20 },
      bermaIzq: 0
    },
    CARRETERA_3: {
      nombre: 'Carretera de Tercera Clase (< 400)',
      calzadaPorOro: { 1: 6.60, 2: 6.60, 3: 6.00, 4: 6.00 },
      bermaDerPorOro: { 1: 1.20, 2: 0.90, 3: 0.90, 4: 0.50 },
      bermaIzq: 0,
      notaPavimentada: 'Numeral 101.05 DG-2018: Si una Carretera de Tercera Clase se pavimenta, deberá cumplir las condiciones geométricas de Segunda Clase.'
    }
  };

  const DG2018_BOMBEO = {
    PAVIMENTO_SUPERIOR: { baja: 2.0, alta: 2.5, textoBaja: '2.0%', textoAlta: '2.5%' },
    TRATAMIENTO_SUPERFICIAL: { baja: 2.5, alta: 2.75, textoBaja: '2.5%', textoAlta: '2.5% – 3.0%' },
    AFIRMADO: { baja: 3.25, alta: 3.5, textoBaja: '3.0% – 3.5%', textoAlta: '3.0% – 4.0%' }
  };

  return {
    CITAS,
    SUBRASANTE_MTC,
    TRAFICO_MTC,
    CATALOGO_SN_12_16,
    MATERIALES,
    DRENAJE_MI,
    DRENAJE_CD,
    CORRELACION_CBR_K_PCA,
    PASADORES_CUADRO_14_12,
    BARRAS_AMARRE_CUADRO_14_13,
    VIAS_URBANAS_CE010,
    DG2018_CLASES,
    DG2018_BOMBEO
  };
}));
