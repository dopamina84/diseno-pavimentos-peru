/**
 * Motor de Cálculo Determinístico — Diseño Estructural de Pavimentos (Perú)
 * Soporta 4 variantes: FLEXIBLE, SEMIRRIGIDO, ADOQUINADO y RIGIDO.
 * Ámbito dual: CARRETERA (MTC-MAN-SGGP-2014 + MTC-DG-2018) y URBANO (CE.010 + respaldo MTC).
 *
 * Módulo UMD: compatible con Node.js (require) y navegador (window.PAVEMENT_ENGINE).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./normativa_data.js'));
  } else {
    root.PAVEMENT_ENGINE = factory(root.NORMATIVA_DATA);
  }
}(typeof self !== 'undefined' ? self : this, function (ND) {
  'use strict';

  const round = (v, dec = 3) => Math.round(v * Math.pow(10, dec)) / Math.pow(10, dec);
  const ceilStep = (v, step) => Math.ceil((v - 1e-9) / step) * step;

  // --- Funciones auxiliares de clasificación ---

  function clasificarSubrasante(cbrPct) {
    for (const cat of ND.SUBRASANTE_MTC) {
      if (cbrPct >= cat.cbrMin && cbrPct < cat.cbrMax) return cat;
    }
    return ND.SUBRASANTE_MTC[ND.SUBRASANTE_MTC.length - 1];
  }

  function clasificarTraficoMTC(ee) {
    for (const t of ND.TRAFICO_MTC) {
      if (ee <= t.eeMax) return t;
    }
    return ND.TRAFICO_MTC[ND.TRAFICO_MTC.length - 1];
  }

  function calcularMR_TRRL(cbrPct) {
    // Cuadro 12.5 MTC-MAN-SGGP-2014: MR (psi) = 2555 * CBR^0.64
    return 2555 * Math.pow(cbrPct, 0.64);
  }

  function interpolarK0DesdeCBR(cbrPct) {
    const pts = ND.CORRELACION_CBR_K_PCA;
    if (cbrPct <= pts[0][0]) return pts[0][1];
    if (cbrPct >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      if (cbrPct >= x0 && cbrPct <= x1) {
        const t = (cbrPct - x0) / (x1 - x0);
        return y0 + t * (y1 - y0);
      }
    }
    return 54;
  }

  function calcularKcCombinado(k0_MPa_m, k1_MPa_m, h_cm) {
    // Cap. XIV 14.1.1.II MTC-MAN-SGGP-2014: Kc = [1 + (h/38)^2 * (K1/K0)^(2/3)]^0.5 * K0
    if (!h_cm || h_cm <= 0) return k0_MPa_m;
    return Math.sqrt(1 + Math.pow(h_cm / 38, 2) * Math.pow(k1_MPa_m / k0_MPa_m, 2 / 3)) * k0_MPa_m;
  }

  // --- Ecuaciones de diseño (solvers determinísticos por bisección) ---

  function log10W18Flexible(SN, ZR, S0, dPSI, MR_psi) {
    return (
      ZR * S0 +
      9.36 * Math.log10(SN + 1) -
      0.20 +
      Math.log10(dPSI / (4.2 - 1.5)) / (0.40 + 1094 / Math.pow(SN + 1, 5.19)) +
      2.32 * Math.log10(MR_psi) -
      8.07
    );
  }

  function resolverSNFlexible(W18, ZR, S0, dPSI, MR_psi) {
    const target = Math.log10(Math.max(W18, 1));
    let lo = 0.05;
    let hi = 14.0;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (log10W18Flexible(mid, ZR, S0, dPSI, MR_psi) < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function log10W82RigidoMTC_SI(D_mm, ZR, S0, dPSI, Pt, Mr_MPa, Cd, J, Ec_MPa, k_MPa_m) {
    // Ecuación oficial MTC-MAN-SGGP-2014 Cap. XIV 14.1.1 (verificada en PDF)
    const t1 = ZR * S0;
    const t2 = 7.35 * Math.log10(D_mm + 25.4) - 10.39;
    const t3 = Math.log10(dPSI / (4.5 - 1.5)) / (1 + 1.25e19 / Math.pow(D_mm + 25.4, 8.46));
    const d075 = 0.09 * Math.pow(D_mm, 0.75);
    const num = Mr_MPa * Cd * (d075 - 1.132);
    const den = 1.51 * J * (d075 - 7.38 / Math.pow(Ec_MPa / k_MPa_m, 0.25));
    if (num <= 0 || den <= 0) return -999;
    const t4 = (4.22 - 0.32 * Pt) * Math.log10(num / den);
    return t1 + t2 + t3 + t4;
  }

  function resolverEspesorRigidoMTC(W18, ZR, S0, dPSI, Pt, Mr_MPa, Cd, J, Ec_MPa, k_MPa_m) {
    const target = Math.log10(Math.max(W18, 1));
    let lo = 80;
    let hi = 600;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (log10W82RigidoMTC_SI(mid, ZR, S0, dPSI, Pt, Mr_MPa, Cd, J, Ec_MPa, k_MPa_m) < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // --- Soporte Geométrico DG-2018 ---

  function calcularGeometriaDG2018(claseCarretera, orografia, precipitacionMm, variante) {
    const claseKey = claseCarretera && ND.DG2018_CLASES[claseCarretera] ? claseCarretera : 'CARRETERA_2';
    const oro = Math.min(4, Math.max(1, Number(orografia) || 2));
    const clase = ND.DG2018_CLASES[claseKey];
    const esTerceraPavimentada = claseKey === 'CARRETERA_3';
    const claseAplicada = esTerceraPavimentada ? ND.DG2018_CLASES.CARRETERA_2 : clase;

    const anchoCalzada = claseAplicada.calzadaPorOro[oro];
    const anchoCarril = round(anchoCalzada / 2, 2);
    const bermaDer = claseAplicada.bermaDerPorOro[oro];
    const bermaIzq = claseAplicada.bermaIzq;

    const altaLluvia = (Number(precipitacionMm) || 0) > 500;
    const bombeoObj = ND.DG2018_BOMBEO.PAVIMENTO_SUPERIOR;
    const bombeoPct = altaLluvia ? bombeoObj.alta : bombeoObj.baja;

    const alertas = [];
    if (esTerceraPavimentada) {
      alertas.push({
        nivel: 'INFO',
        mensaje: 'Carretera de Tercera Clase pavimentada: según Numeral 101.05 de MTC-DG-2018 se aplican las condiciones geométricas de Segunda Clase.',
        cita: ND.CITAS.DG2018_CALZADA
      });
    }
    if (bermaDer < 2.60) {
      alertas.push({
        nivel: 'ADVERTENCIA',
        mensaje: `Ancho de berma (${bermaDer.toFixed(2)} m < 2.60 m): prever ensanches de plataforma para estacionamiento de emergencia (Tabla 304.12 DG-2018).`,
        cita: ND.CITAS.DG2018_BERMAS
      });
    }
    alertas.push({
      nivel: 'INFO',
      mensaje: 'Si la berma se pavimenta, incluir sobreancho de compactación (s.a.c.) mínimo de 0.50 m sin pavimentar (Numeral 304.04.01 DG-2018).',
      cita: ND.CITAS.DG2018_BERMAS
    });

    return {
      claseSeleccionada: clase.nombre,
      claseAplicada: claseAplicada.nombre,
      orografia: oro,
      anchoCalzadaM: anchoCalzada,
      anchoCarrilM: anchoCarril,
      bermaDerechaM: bermaDer,
      bermaIzquierdaM: bermaIzq,
      bombeoPct,
      pendienteBermaMinPct: 4.0,
      pendienteLongMinPct: 0.5,
      alertas,
      citas: [ND.CITAS.DG2018_CALZADA, ND.CITAS.DG2018_BERMAS, ND.CITAS.DG2018_BOMBEO]
    };
  }

  // --- Helper para aplicar Overrides Auditados ---

  function resolverParametro(overrides, overridesLog, clave, valorNormativo, unidad, cita) {
    if (overrides && overrides[clave] !== undefined && overrides[clave] !== null && overrides[clave] !== '') {
      const num = Number(overrides[clave]);
      if (!Number.isNaN(num) && Math.abs(num - valorNormativo) > 1e-9) {
        overridesLog.push({
          parametro: clave,
          valorNormativo,
          valorAplicado: num,
          unidad,
          justificacion: (overrides._justificaciones && overrides._justificaciones[clave]) || 'Valor ingresado manualmente por el proyectista / ensayo de laboratorio.',
          cita
        });
        return { valor: num, origen: 'OVERRIDE' };
      }
    }
    return { valor: valorNormativo, origen: 'NORMATIVO' };
  }

  // --- Función Principal de Diseño ---

  function calcularDiseno(rawInputs) {
    const inputs = Object.assign({
      proyecto: 'Proyecto Vial',
      ambito: 'CARRETERA',          // 'CARRETERA' | 'URBANO'
      variante: 'FLEXIBLE',         // 'FLEXIBLE' | 'SEMIRRIGIDO' | 'ADOQUINADO' | 'RIGIDO'
      ee: 2500000,                  // Ejes equivalentes acumulados (8.2 t)
      cbrSubrasante: 8.0,           // %
      etapas: 1,                    // 1 (20 años) | 2 (10+10 años, solo flexible/semirrígido)
      viaUrbana: 'COLECTORA',       // 'LOCAL' | 'COLECTORA' | 'ARTERIAL' | 'EXPRESA'
      claseCarretera: 'CARRETERA_2',// 'AUTOPISTA_1' | 'AUTOPISTA_2' | 'CARRETERA_1' | 'CARRETERA_2' | 'CARRETERA_3'
      orografia: 2,                 // 1 | 2 | 3 | 4
      precipitacionMm: 600,         // mm/año
      calidadDrenaje: 'Bueno',      // 'Excelente' | 'Bueno' | 'Regular' | 'Insuficiente' | 'Muy Insuficiente'
      tiempoSaturacion: '5%-25%',   // '<1%' | '1%-5%' | '5%-25%' | '>25%'
      usarDrenajeCatalogo: true,    // true -> mi=1.00 / Cd=1.00 como catálogos MTC; false -> tabla Cuadro 12.15/14.9
      // Materiales por variante
      tipoRodadura: 'CAC',          // 'CAC' | 'CAF' | 'MICRO' | 'TSB' | 'LECHADA'
      tipoBaseFlex: 'BG_CBR80',     // 'BG_CBR80' | 'BG_CBR100'
      tipoBaseSemi: 'BTC',          // 'BTA' | 'BTC' | 'BTCAL'
      tipoBaseAdoq: 'BG_CBR80',     // 'BG_CBR80' | 'BTA' | 'BTC'
      tipoSubbase: 'SBG_CBR40',     // 'SBG_CBR40' | 'SBG_CBR60' | 'NINGUNA'
      // Rígido específicos
      tipoBermaRigido: 'GRANULAR_ASFALTICA', // 'GRANULAR_ASFALTICA' | 'CONCRETO'
      conPasadores: null,           // null = automático (>4M EE obligatorio) | true | false
      espesorSubbaseRigCm: 15,      // cm (>=15 cm)
      anchoCarrilM: null,           // null = automático desde DG-2018 o 3.30 m urbano
      altitudMsnm: 1500,            // > 3000 msnm recomienda losas cuadradas
      overrides: {}
    }, rawInputs || {});

    const ee = Number(inputs.ee);
    const cbrCampo = Number(inputs.cbrSubrasante);
    if (!Number.isFinite(ee) || ee <= 0) throw new Error('Los Ejes Equivalentes (EE) deben ser mayores a 0.');
    if (!Number.isFinite(cbrCampo) || cbrCampo <= 0 || cbrCampo > 100) throw new Error('El CBR de subrasante debe estar entre 0.1% y 100%.');

    const alertas = [];
    const overridesLog = [];
    const parametrosAuditados = [];

    // 1. Clasificación de Subrasante y Regla CBR < 6%
    const subrasanteCampo = clasificarSubrasante(cbrCampo);
    let cbrDiseno = cbrCampo;
    let subrasanteDiseno = subrasanteCampo;

    if (cbrCampo < 6.0) {
      cbrDiseno = 6.0;
      subrasanteDiseno = clasificarSubrasante(6.0); // S2 Regular
      alertas.push({
        nivel: 'CRITICO',
        mensaje: `Subrasante ${subrasanteCampo.codigo} (${subrasanteCampo.nombre}, CBR = ${cbrCampo}% < 6%): MTC-MAN-SGGP-2014 (Cap. IV / IX / Nota Cuadro 12.16) exige estabilización o reemplazo en los últimos 0.60 m hasta alcanzar al menos CBR >= 6% (Categoría S2 Regular). El diseño estructural se calcula sobre la subrasante mejorada (CBR = 6%).`,
        cita: ND.CITAS.SUBRASANTE_MTC
      });
    }

    parametrosAuditados.push({
      parametro: 'Categoría de Subrasante (campo)',
      simbolo: 'Subrasante',
      valor: `${subrasanteCampo.codigo} — ${subrasanteCampo.nombre} (CBR ${cbrCampo}%)`,
      unidad: '%',
      origen: 'NORMATIVO',
      formula: 'Clasificación directa por CBR',
      cita: ND.CITAS.SUBRASANTE_MTC
    });

    // 2. Clasificación de Tráfico (MTC) y Vía Urbana (CE.010)
    const trafico = clasificarTraficoMTC(ee);
    const viaUrbanaObj = ND.VIAS_URBANAS_CE010[inputs.viaUrbana] || ND.VIAS_URBANAS_CE010.COLECTORA;

    if (ee > 30000000) {
      alertas.push({
        nivel: 'CRITICO',
        mensaje: `Tráfico ${trafico.id} (${ee.toLocaleString('en-US')} EE > 30,000,000 EE): excede el tope de los catálogos MTC-MAN-SGGP-2014 y requiere Estudio Especial de Pavimentos (Cap. II / Cuadro 6.15).`,
        cita: ND.CITAS.TRAFICO_MTC
      });
    }

    parametrosAuditados.push({
      parametro: 'Categoría de Tráfico MTC',
      simbolo: 'Tp',
      valor: `${trafico.id} (${trafico.grupo})`,
      unidad: 'EE 8.2 t',
      origen: 'NORMATIVO',
      formula: `EE = ${ee.toLocaleString('en-US')}`,
      cita: ND.CITAS.TRAFICO_MTC
    });

    // 3. Geometría Referencial (DG-2018 o Urbano CE.010)
    const geometria = inputs.ambito === 'CARRETERA'
      ? calcularGeometriaDG2018(inputs.claseCarretera, inputs.orografia, inputs.precipitacionMm, inputs.variante)
      : {
          claseSeleccionada: viaUrbanaObj.nombre + ' (CE.010)',
          claseAplicada: viaUrbanaObj.nombre,
          orografia: null,
          anchoCalzadaM: 6.60,
          anchoCarrilM: 3.30,
          bermaDerechaM: 0,
          bermaIzquierdaM: 0,
          bombeoPct: (Number(inputs.precipitacionMm) || 0) > 500 ? 2.5 : 2.0,
          pendienteBermaMinPct: null,
          pendienteLongMinPct: 0.5,
          subrasanteCompMm: viaUrbanaObj.subrasanteCompMm,
          calicataM2: viaUrbanaObj.calicataM2,
          alertas: [{
            nivel: 'INFO',
            mensaje: `Vía urbana (${viaUrbanaObj.nombre}): espesor mínimo de subrasante compactada >= ${viaUrbanaObj.subrasanteCompMm} mm (95% PM granulares / PE finos); 1 calicata cada ${viaUrbanaObj.calicataM2} m² (mín. 3, prof. >= 1.50 m).`,
            cita: ND.CITAS.CE010_TABLA30
          }],
          citas: [ND.CITAS.CE010_TABLA30, ND.CITAS.DG2018_BOMBEO]
        };

    // 4. Despacho por Variante Estructural
    let resultadoVariante;
    if (inputs.variante === 'FLEXIBLE') {
      resultadoVariante = disenarFlexible(inputs, ee, cbrDiseno, subrasanteDiseno, trafico, viaUrbanaObj, alertas, overridesLog, parametrosAuditados);
    } else if (inputs.variante === 'SEMIRRIGIDO') {
      resultadoVariante = disenarSemirrigido(inputs, ee, cbrDiseno, subrasanteDiseno, trafico, viaUrbanaObj, alertas, overridesLog, parametrosAuditados);
    } else if (inputs.variante === 'ADOQUINADO') {
      resultadoVariante = disenarAdoquinado(inputs, ee, cbrDiseno, subrasanteDiseno, trafico, viaUrbanaObj, alertas, overridesLog, parametrosAuditados);
    } else if (inputs.variante === 'RIGIDO') {
      resultadoVariante = disenarRigido(inputs, ee, cbrDiseno, subrasanteDiseno, trafico, viaUrbanaObj, geometria, alertas, overridesLog, parametrosAuditados);
    } else {
      throw new Error(`Variante de pavimento no reconocida: ${inputs.variante}`);
    }

    return {
      metadata: {
        proyecto: inputs.proyecto,
        ambito: inputs.ambito,
        variante: inputs.variante,
        fechaISO: new Date().toISOString(),
        normaPrincipal: inputs.ambito === 'CARRETERA' ? 'MTC-MAN-SGGP-2014' : 'CE.010 Pavimentos Urbanos (con respaldo MTC-MAN-SGGP-2014)',
        normaGeometrica: 'MTC-DG-2018'
      },
      entradas: {
        ee,
        cbrCampo,
        cbrDiseno,
        categoriaSubrasanteCampo: subrasanteCampo.codigo,
        categoriaSubrasanteDiseno: subrasanteDiseno.codigo,
        categoriaTrafico: trafico.id,
        etapas: inputs.etapas,
        viaUrbana: inputs.ambito === 'URBANO' ? viaUrbanaObj.nombre : null,
        calidadDrenaje: inputs.calidadDrenaje,
        tiempoSaturacion: inputs.tiempoSaturacion
      },
      diseno: resultadoVariante,
      geometria,
      alertas: alertas.concat(geometria.alertas || []),
      overridesAplicados: overridesLog,
      parametrosAuditados
    };
  }

  // --- VARIANTE 1: PAVIMENTO FLEXIBLE ---

  function disenarFlexible(inputs, ee, cbrDiseno, subrasanteDiseno, trafico, viaUrbanaObj, alertas, overridesLog, parametrosAuditados) {
    const ov = inputs.overrides || {};
    const mrNorm = round(calcularMR_TRRL(cbrDiseno), 1);
    const mrRes = resolverParametro(ov, overridesLog, 'MR_psi', mrNorm, 'psi', ND.CITAS.MR_TRRL_MTC);

    const dosEtapas = Number(inputs.etapas) === 2 && inputs.ambito === 'CARRETERA';
    const R_norm = inputs.ambito === 'URBANO' ? viaUrbanaObj.R_sugerido : (dosEtapas ? trafico.R_flex_2e : trafico.R_flex_1e);
    const ZR_norm = inputs.ambito === 'URBANO' ? viaUrbanaObj.ZR_sugerido : (dosEtapas ? trafico.ZR_flex_2e : trafico.ZR_flex_1e);
    const zrRes = resolverParametro(ov, overridesLog, 'ZR', ZR_norm, '-', ND.CITAS.CONFIABILIDAD_FLEX_MTC);

    const s0Res = resolverParametro(ov, overridesLog, 'S0', 0.45, '-', ND.CITAS.S0_FLEX_MTC);
    const piRes = resolverParametro(ov, overridesLog, 'pi', trafico.pi_flex, 'PSI', ND.CITAS.SERVICIABILIDAD_FLEX_MTC);
    const ptRes = resolverParametro(ov, overridesLog, 'pt', trafico.pt_flex, 'PSI', ND.CITAS.SERVICIABILIDAD_FLEX_MTC);
    const dPSI = round(piRes.valor - ptRes.valor, 2);

    const miTabla = (ND.DRENAJE_MI[inputs.calidadDrenaje] && ND.DRENAJE_MI[inputs.calidadDrenaje][inputs.tiempoSaturacion]) || 1.0;
    const miNorm = inputs.usarDrenajeCatalogo ? 1.0 : miTabla;
    const m2Res = resolverParametro(ov, overridesLog, 'm2', miNorm, '-', ND.CITAS.DRENAJE_MI_MTC);
    const m3Res = resolverParametro(ov, overridesLog, 'm3', miNorm, '-', ND.CITAS.DRENAJE_MI_MTC);

    // Ecuación SN requerido
    const snReq = round(resolverSNFlexible(ee, zrRes.valor, s0Res.valor, dPSI, mrRes.valor), 3);

    // Referencia catálogo Cuadro 12.16
    const snCatalogo = (ND.CATALOGO_SN_12_16[trafico.id] && ND.CATALOGO_SN_12_16[trafico.id][subrasanteDiseno.codigo]) || null;

    // Selección y validación de materiales
    const matRod = ND.MATERIALES.rodadura_flexible[inputs.tipoRodadura] || ND.MATERIALES.rodadura_flexible.CAC;
    if (ee > matRod.maxEE) {
      alertas.push({
        nivel: 'CRITICO',
        mensaje: `${matRod.nombre} solo se recomienda hasta ${matRod.maxEE.toLocaleString('en-US')} EE (Cuadro 12.13). Para ${ee.toLocaleString('en-US')} EE debe utilizarse Carpeta Asfáltica en Caliente (CAC).`,
        cita: ND.CITAS.COEF_AI_FLEX_MTC
      });
    }

    let baseKey = inputs.tipoBaseFlex || 'BG_CBR80';
    if ((ee > 10000000 || (inputs.ambito === 'URBANO' && viaUrbanaObj.cbrBaseMin >= 100)) && baseKey === 'BG_CBR80') {
      alertas.push({
        nivel: 'ADVERTENCIA',
        mensaje: 'Para tráfico > 10\'000,000 EE (Cuadro 10.2 MTC) o vías arteriales/expresas urbanas (CE.010), la Base Granular debe tener CBR >= 100%.',
        cita: inputs.ambito === 'URBANO' ? ND.CITAS.CE010_TABLA30 : ND.CITAS.COEF_AI_FLEX_MTC
      });
    }
    const matBase = ND.MATERIALES.base_flexible[baseKey] || ND.MATERIALES.base_flexible.BG_CBR80;
    const matSub = ND.MATERIALES.subbase[inputs.tipoSubbase] || ND.MATERIALES.subbase.SBG_CBR40;

    const a1Res = resolverParametro(ov, overridesLog, 'a1', matRod.a, '/cm', ND.CITAS.COEF_AI_FLEX_MTC);
    const a2Res = resolverParametro(ov, overridesLog, 'a2', matBase.a, '/cm', ND.CITAS.COEF_AI_FLEX_MTC);
    const a3Res = resolverParametro(ov, overridesLog, 'a3', matSub.a, '/cm', ND.CITAS.COEF_AI_FLEX_MTC);

    // Espesores mínimos constructivos (cm)
    const minRodMm = inputs.ambito === 'URBANO'
      ? Math.max(viaUrbanaObj.minFlexMm, matRod.minCm * 10)
      : (inputs.tipoRodadura === 'CAC' ? trafico.min_cac_mm : matRod.minCm * 10);
    const minBaseMm = inputs.ambito === 'URBANO' ? 150 : trafico.min_bg_mm;
    const minSubMm = matSub.a > 0 ? 150 : 0;

    // Dimensionamiento automático óptimo por capas (en cm, redondeado a 0.5 cm en rodadura y 5 cm en granulares)
    let d1 = ceilStep(minRodMm / 10, 0.5);
    let d2 = ceilStep(minBaseMm / 10, 5.0);
    let d3 = minSubMm > 0 ? ceilStep(minSubMm / 10, 5.0) : 0;

    const calcSNProp = (c1, c2, c3) => a1Res.valor * c1 + a2Res.valor * c2 * m2Res.valor + a3Res.valor * c3 * m3Res.valor;

    // Ajuste iterativo si el mínimo constructivo no alcanza SN_req
    let guard = 0;
    while (calcSNProp(d1, d2, d3) < snReq && guard < 100) {
      guard++;
      const deficit = snReq - calcSNProp(d1, d2, d3);
      if (matSub.a > 0 && d3 < 30) {
        d3 = ceilStep(d3 + Math.min(5, Math.max(2.5, deficit / (a3Res.valor * m3Res.valor))), 2.5);
      } else if (d2 < 30) {
        d2 = ceilStep(d2 + 2.5, 2.5);
      } else if (a1Res.valor > 0 && d1 < 20) {
        d1 = ceilStep(d1 + 1.0, 0.5);
      } else if (matSub.a > 0) {
        d3 = ceilStep(d3 + 5.0, 5.0);
      } else {
        d2 = ceilStep(d2 + 5.0, 5.0);
      }
    }

    const snProp = round(calcSNProp(d1, d2, d3), 3);
    const cumpleSN = snProp >= snReq;

    const capas = [
      { nombre: matRod.nombre, rol: 'Capa Superficial', espesorCm: d1, espesorMm: d1 * 10, a: a1Res.valor, m: 1.0, aporteSN: round(a1Res.valor * d1, 3), color: '#2b303a' },
      { nombre: matBase.nombre, rol: 'Base Granular', espesorCm: d2, espesorMm: d2 * 10, a: a2Res.valor, m: m2Res.valor, aporteSN: round(a2Res.valor * d2 * m2Res.valor, 3), color: '#8d6e63' }
    ];
    if (d3 > 0) {
      capas.push({ nombre: matSub.nombre, rol: 'Subbase Granular', espesorCm: d3, espesorMm: d3 * 10, a: a3Res.valor, m: m3Res.valor, aporteSN: round(a3Res.valor * d3 * m3Res.valor, 3), color: '#c8a97e' });
    }

    parametrosAuditados.push(
      { parametro: 'Módulo Resiliente Subrasante', simbolo: 'MR', valor: mrRes.valor, unidad: 'psi', origen: mrRes.origen, formula: `2555 × (${cbrDiseno})^0.64`, cita: ND.CITAS.MR_TRRL_MTC },
      { parametro: 'Confiabilidad / Desv. Normal', simbolo: 'R / ZR', valor: `${R_norm}% / ${zrRes.valor}`, unidad: '-', origen: zrRes.origen, formula: dosEtapas ? '2 etapas (10+10 años)' : '1 etapa', cita: ND.CITAS.CONFIABILIDAD_FLEX_MTC },
      { parametro: 'Desviación Estándar Combinada', simbolo: 'So', valor: s0Res.valor, unidad: '-', origen: s0Res.origen, formula: 'Valor normativo flexible', cita: ND.CITAS.S0_FLEX_MTC },
      { parametro: 'Pérdida de Serviciabilidad', simbolo: 'ΔPSI', valor: `${dPSI} (Pi=${piRes.valor}, Pt=${ptRes.valor})`, unidad: 'PSI', origen: piRes.origen === 'OVERRIDE' || ptRes.origen === 'OVERRIDE' ? 'OVERRIDE' : 'NORMATIVO', formula: 'Pi - Pt', cita: ND.CITAS.SERVICIABILIDAD_FLEX_MTC },
      { parametro: 'Coeficientes de Drenaje', simbolo: 'm2 / m3', valor: `${m2Res.valor} / ${m3Res.valor}`, unidad: '-', origen: m2Res.origen, formula: inputs.usarDrenajeCatalogo ? 'Asumido 1.00 (catálogos MTC)' : `Cuadro 12.15 (${inputs.calidadDrenaje}, ${inputs.tiempoSaturacion})`, cita: ND.CITAS.DRENAJE_MI_MTC },
      { parametro: 'Número Estructural Requerido', simbolo: 'SN req', valor: snReq, unidad: 'pulg', origen: 'CALCULADO', formula: 'Ecuación AASHTO 93 (MTC Cap. XII)', cita: ND.CITAS.ECUACION_FLEX_MTC },
      { parametro: 'Número Estructural Propuesto', simbolo: 'SN prop', valor: snProp, unidad: 'pulg', origen: 'CALCULADO', formula: 'a1·d1 + a2·d2·m2 + a3·d3·m3', cita: ND.CITAS.ECUACION_FLEX_MTC }
    );

    if (snCatalogo !== null) {
      parametrosAuditados.push({
        parametro: 'SN Referencial Catálogo MTC',
        simbolo: 'SN cat',
        valor: snCatalogo,
        unidad: 'pulg',
        origen: 'NORMATIVO',
        formula: `Cuadro 12.16 (${trafico.id}, ${subrasanteDiseno.codigo})`,
        cita: ND.CITAS.CATALOGO_SN_12_16
      });
    }

    return {
      metodo: 'AASHTO 93 — Adaptación MTC-MAN-SGGP-2014 (Cap. XII)',
      snRequerido: snReq,
      snPropuesto: snProp,
      snCatalogoMTC: snCatalogo,
      cumpleSN,
      espesorTotalCm: round(d1 + d2 + d3, 1),
      parametros: { MR_psi: mrRes.valor, R_pct: R_norm, ZR: zrRes.valor, S0: s0Res.valor, pi: piRes.valor, pt: ptRes.valor, dPSI, m2: m2Res.valor, m3: m3Res.valor, a1: a1Res.valor, a2: a2Res.valor, a3: a3Res.valor },
      capas,
      verificacionesMinimos: [
        { capa: 'Capa Superficial', requeridoMm: minRodMm, adoptadoMm: d1 * 10, cumple: d1 * 10 >= minRodMm, cita: inputs.ambito === 'URBANO' ? ND.CITAS.CE010_TABLA30 : ND.CITAS.MINIMOS_FLEX_MTC },
        { capa: 'Base Granular', requeridoMm: minBaseMm, adoptadoMm: d2 * 10, cumple: d2 * 10 >= minBaseMm, cita: ND.CITAS.MINIMOS_FLEX_MTC },
        { capa: 'Subbase Granular', requeridoMm: minSubMm, adoptadoMm: d3 * 10, cumple: d3 * 10 >= minSubMm, cita: ND.CITAS.MINIMOS_FLEX_MTC }
      ]
    };
  }

  // --- VARIANTE 2: PAVIMENTO SEMIRRÍGIDO ---

  function disenarSemirrigido(inputs, ee, cbrDiseno, subrasanteDiseno, trafico, viaUrbanaObj, alertas, overridesLog, parametrosAuditados) {
    const ov = inputs.overrides || {};
    const mrNorm = round(calcularMR_TRRL(cbrDiseno), 1);
    const mrRes = resolverParametro(ov, overridesLog, 'MR_psi', mrNorm, 'psi', ND.CITAS.MR_TRRL_MTC);

    const dosEtapas = Number(inputs.etapas) === 2 && inputs.ambito === 'CARRETERA';
    const R_norm = inputs.ambito === 'URBANO' ? viaUrbanaObj.R_sugerido : (dosEtapas ? trafico.R_flex_2e : trafico.R_flex_1e);
    const ZR_norm = inputs.ambito === 'URBANO' ? viaUrbanaObj.ZR_sugerido : (dosEtapas ? trafico.ZR_flex_2e : trafico.ZR_flex_1e);
    const zrRes = resolverParametro(ov, overridesLog, 'ZR', ZR_norm, '-', ND.CITAS.CONFIABILIDAD_FLEX_MTC);
    const s0Res = resolverParametro(ov, overridesLog, 'S0', 0.45, '-', ND.CITAS.S0_FLEX_MTC);
    const piRes = resolverParametro(ov, overridesLog, 'pi', trafico.pi_flex, 'PSI', ND.CITAS.SERVICIABILIDAD_FLEX_MTC);
    const ptRes = resolverParametro(ov, overridesLog, 'pt', trafico.pt_flex, 'PSI', ND.CITAS.SERVICIABILIDAD_FLEX_MTC);
    const dPSI = round(piRes.valor - ptRes.valor, 2);

    const miTabla = (ND.DRENAJE_MI[inputs.calidadDrenaje] && ND.DRENAJE_MI[inputs.calidadDrenaje][inputs.tiempoSaturacion]) || 1.0;
    const miNorm = inputs.usarDrenajeCatalogo ? 1.0 : miTabla;
    const m3Res = resolverParametro(ov, overridesLog, 'm3', miNorm, '-', ND.CITAS.DRENAJE_MI_MTC);

    const snReq = round(resolverSNFlexible(ee, zrRes.valor, s0Res.valor, dPSI, mrRes.valor), 3);

    const matRod = ND.MATERIALES.rodadura_flexible.CAC;
    const matBase = ND.MATERIALES.base_semirrigida[inputs.tipoBaseSemi] || ND.MATERIALES.base_semirrigida.BTC;
    const matSub = ND.MATERIALES.subbase[inputs.tipoSubbase] || ND.MATERIALES.subbase.SBG_CBR40;

    const a1Res = resolverParametro(ov, overridesLog, 'a1', matRod.a, '/cm', ND.CITAS.COEF_AI_SEMI_MTC);
    const a2Res = resolverParametro(ov, overridesLog, 'a2', matBase.a, '/cm', ND.CITAS.COEF_AI_SEMI_MTC);
    const a3Res = resolverParametro(ov, overridesLog, 'a3', matSub.a, '/cm', ND.CITAS.COEF_AI_FLEX_MTC);

    // En bases tratadas (BTA/BTC/BTCal) m2 = 1.0 (no aplica coeficiente de drenaje de granulares no tratadas)
    const minRodMm = inputs.ambito === 'URBANO' ? viaUrbanaObj.minFlexMm : Math.max(50, Math.min(trafico.min_cac_mm, 120));
    const minBaseMm = matBase.minCm * 10;
    const minSubMm = matSub.a > 0 ? 150 : 0;

    let d1 = ceilStep(minRodMm / 10, 0.5);
    let d2 = ceilStep(minBaseMm / 10, 5.0);
    let d3 = minSubMm > 0 ? ceilStep(minSubMm / 10, 5.0) : 0;

    const calcSN = (c1, c2, c3) => a1Res.valor * c1 + a2Res.valor * c2 * 1.0 + a3Res.valor * c3 * m3Res.valor;
    let guard = 0;
    while (calcSN(d1, d2, d3) < snReq && guard < 100) {
      guard++;
      if (d2 < 25) d2 = ceilStep(d2 + 2.5, 2.5);
      else if (matSub.a > 0 && d3 < 30) d3 = ceilStep(d3 + 5.0, 5.0);
      else if (d1 < 18) d1 = ceilStep(d1 + 1.0, 0.5);
      else d2 = ceilStep(d2 + 2.5, 2.5);
    }

    const snProp = round(calcSN(d1, d2, d3), 3);

    const capas = [
      { nombre: matRod.nombre, rol: 'Capa Superficial', espesorCm: d1, espesorMm: d1 * 10, a: a1Res.valor, m: 1.0, aporteSN: round(a1Res.valor * d1, 3), color: '#2b303a' },
      { nombre: matBase.nombre, rol: 'Base Estabilizada / Tratada', espesorCm: d2, espesorMm: d2 * 10, a: a2Res.valor, m: 1.0, aporteSN: round(a2Res.valor * d2, 3), color: '#607d8b' }
    ];
    if (d3 > 0) {
      capas.push({ nombre: matSub.nombre, rol: 'Subbase Granular', espesorCm: d3, espesorMm: d3 * 10, a: a3Res.valor, m: m3Res.valor, aporteSN: round(a3Res.valor * d3 * m3Res.valor, 3), color: '#c8a97e' });
    }

    parametrosAuditados.push(
      { parametro: 'Módulo Resiliente Subrasante', simbolo: 'MR', valor: mrRes.valor, unidad: 'psi', origen: mrRes.origen, formula: `2555 × (${cbrDiseno})^0.64`, cita: ND.CITAS.MR_TRRL_MTC },
      { parametro: 'Confiabilidad / Desv. Normal', simbolo: 'R / ZR', valor: `${R_norm}% / ${zrRes.valor}`, unidad: '-', origen: zrRes.origen, formula: dosEtapas ? '2 etapas' : '1 etapa', cita: ND.CITAS.CONFIABILIDAD_FLEX_MTC },
      { parametro: 'Coeficiente Base Tratada', simbolo: 'a2', valor: a2Res.valor, unidad: '/cm', origen: a2Res.origen, formula: matBase.nota, cita: ND.CITAS.COEF_AI_SEMI_MTC },
      { parametro: 'Número Estructural Requerido', simbolo: 'SN req', valor: snReq, unidad: 'pulg', origen: 'CALCULADO', formula: 'Ecuación AASHTO 93 (MTC Cap. XIII)', cita: ND.CITAS.ECUACION_FLEX_MTC },
      { parametro: 'Número Estructural Propuesto', simbolo: 'SN prop', valor: snProp, unidad: 'pulg', origen: 'CALCULADO', formula: 'a1·d1 + a2·d2 + a3·d3·m3', cita: ND.CITAS.COEF_AI_SEMI_MTC }
    );

    return {
      metodo: 'AASHTO 93 Semirrígido — MTC-MAN-SGGP-2014 (Cap. XIII, Cuadro 13.1)',
      snRequerido: snReq,
      snPropuesto: snProp,
      snCatalogoMTC: null,
      cumpleSN: snProp >= snReq,
      espesorTotalCm: round(d1 + d2 + d3, 1),
      parametros: { MR_psi: mrRes.valor, R_pct: R_norm, ZR: zrRes.valor, S0: s0Res.valor, pi: piRes.valor, pt: ptRes.valor, dPSI, m2: 1.0, m3: m3Res.valor, a1: a1Res.valor, a2: a2Res.valor, a3: a3Res.valor },
      capas,
      verificacionesMinimos: [
        { capa: 'Carpeta Asfáltica', requeridoMm: minRodMm, adoptadoMm: d1 * 10, cumple: d1 * 10 >= minRodMm, cita: ND.CITAS.COEF_AI_SEMI_MTC },
        { capa: 'Base Tratada', requeridoMm: minBaseMm, adoptadoMm: d2 * 10, cumple: d2 * 10 >= minBaseMm, cita: ND.CITAS.COEF_AI_SEMI_MTC },
        { capa: 'Subbase Granular', requeridoMm: minSubMm, adoptadoMm: d3 * 10, cumple: d3 * 10 >= minSubMm, cita: ND.CITAS.MINIMOS_FLEX_MTC }
      ]
    };
  }

  // --- VARIANTE 3: PAVIMENTO ADOQUINADO (INTERTRABADO) ---

  function disenarAdoquinado(inputs, ee, cbrDiseno, subrasanteDiseno, trafico, viaUrbanaObj, alertas, overridesLog, parametrosAuditados) {
    const ov = inputs.overrides || {};
    let eeDiseno = ee;
    let frAplicado = 1.0;

    if (inputs.ambito === 'URBANO') {
      if (!viaUrbanaObj.adoquinPermitido) {
        alertas.push({
          nivel: 'CRITICO',
          mensaje: `CE.010 Tabla 30 marca el pavimento de adoquines como NO RECOMENDABLE (NR**) para ${viaUrbanaObj.nombre}. Evalúe pavimento flexible o rígido.`,
          cita: ND.CITAS.CE010_TABLA30
        });
      }
      frAplicado = viaUrbanaObj.FR_adoquin;
      eeDiseno = Math.round(ee * frAplicado); // Ecuación Anexo F CE.010 verificada en PDF: EALs ajustados = FR x EALs
    } else if (ee > 15000000) {
      alertas.push({
        nivel: 'CRITICO',
        mensaje: `MTC-MAN-SGGP-2014 (Numeral 13.4 / Cuadro 13-8) limita el pavimento con adoquines de concreto a un máximo de 15'000,000 EE (20 años).`,
        cita: ND.CITAS.ADOQUIN_MTC
      });
    }

    // Espesor de adoquín y cama de arena (Cuadro 13-8 MTC / Tabla 30 CE.010)
    let adoqMm = 80;
    let tipoAdoquinNTP = 'Tipo II (vehicular ligero/medio, f\'c >= 38 MPa)';
    if (ee <= 150000) {
      adoqMm = 60;
      tipoAdoquinNTP = 'Tipo II (60 mm, f\'c prom >= 41 MPa / mín 37 MPa, Tabla 22 CE.010)';
    } else if (ee <= 7500000) {
      adoqMm = 80;
      tipoAdoquinNTP = 'Tipo II/III (80 mm, f\'c >= 38 MPa vehicular Tabla 30 CE.010)';
    } else {
      adoqMm = 100;
      tipoAdoquinNTP = 'Tipo III (100 mm, tráfico pesado hasta 15M EE, Cuadro 13-8 MTC)';
    }
    if (inputs.ambito === 'URBANO' && viaUrbanaObj.minAdoquinMm) {
      adoqMm = Math.max(adoqMm, viaUrbanaObj.minAdoquinMm);
    }
    const camaArenaMm = 40; // Cuadro 13-8 MTC = 40 mm; CE.010 Tabla 30 = 25 a 40 mm

    // Cálculo estructural ICPI / Rada et al. (1990) + AASHTO 93 (referido en MTC 13.4.1 y CE.010 Anexo F)
    const mrNorm = round(calcularMR_TRRL(cbrDiseno), 1);
    const mrRes = resolverParametro(ov, overridesLog, 'MR_psi', mrNorm, 'psi', ND.CITAS.MR_TRRL_MTC);
    const ZR_norm = inputs.ambito === 'URBANO' ? viaUrbanaObj.ZR_sugerido : trafico.ZR_flex_1e;
    const zrRes = resolverParametro(ov, overridesLog, 'ZR', ZR_norm, '-', ND.CITAS.CONFIABILIDAD_FLEX_MTC);
    const s0Res = resolverParametro(ov, overridesLog, 'S0', 0.45, '-', ND.CITAS.S0_FLEX_MTC);
    const piRes = resolverParametro(ov, overridesLog, 'pi', trafico.pi_flex, 'PSI', ND.CITAS.SERVICIABILIDAD_FLEX_MTC);
    const ptRes = resolverParametro(ov, overridesLog, 'pt', trafico.pt_flex, 'PSI', ND.CITAS.SERVICIABILIDAD_FLEX_MTC);
    const dPSI = round(piRes.valor - ptRes.valor, 2);

    const miTabla = (ND.DRENAJE_MI[inputs.calidadDrenaje] && ND.DRENAJE_MI[inputs.calidadDrenaje][inputs.tiempoSaturacion]) || 1.0;
    const miNorm = inputs.usarDrenajeCatalogo ? 1.0 : miTabla;
    const m2Res = resolverParametro(ov, overridesLog, 'm2', miNorm, '-', ND.CITAS.DRENAJE_MI_MTC);
    const m3Res = resolverParametro(ov, overridesLog, 'm3', miNorm, '-', ND.CITAS.DRENAJE_MI_MTC);

    const snReq = round(resolverSNFlexible(eeDiseno, zrRes.valor, s0Res.valor, dPSI, mrRes.valor), 3);

    // En ICPI / Rada et al. (1990), el conjunto adoquín + cama de arena trabaja con módulo equivalente E ≈ 3100 MPa (450,000 psi) -> a1_eq ≈ 0.173 /cm (0.44 /pulg).
    // Nota transparente: MTC 13.4 remite a ICPI / Rada et al. sin listar a1 en tabla; se permite override manual.
    const a1Res = resolverParametro(ov, overridesLog, 'a1', 0.173, '/cm', ND.CITAS.ADOQUIN_MTC);
    const matBase = ND.MATERIALES.base_adoquin[inputs.tipoBaseAdoq] || ND.MATERIALES.base_adoquin.BG_CBR80;
    const matSub = ND.MATERIALES.subbase[inputs.tipoSubbase] || ND.MATERIALES.subbase.SBG_CBR40;
    const a2Res = resolverParametro(ov, overridesLog, 'a2', matBase.a, '/cm', ND.CITAS.ADOQUIN_MTC);
    const a3Res = resolverParametro(ov, overridesLog, 'a3', matSub.a, '/cm', ND.CITAS.COEF_AI_FLEX_MTC);

    const d1EqCm = (adoqMm + camaArenaMm) / 10; // ej. 8 + 4 = 12 cm
    let minBaseMm = matBase.minCm * 10;
    if (inputs.ambito === 'URBANO' && matBase.esGranular && ee >= 500000) minBaseMm = Math.max(minBaseMm, 150);
    const minSubMm = matSub.a > 0 ? 150 : 0;

    let d2 = ceilStep(minBaseMm / 10, 5.0);
    let d3 = minSubMm > 0 ? ceilStep(minSubMm / 10, 5.0) : 0;
    const m2Efectivo = matBase.esGranular ? m2Res.valor : 1.0;

    const calcSN = (c2, c3) => a1Res.valor * d1EqCm + a2Res.valor * c2 * m2Efectivo + a3Res.valor * c3 * m3Res.valor;
    let guard = 0;
    while (calcSN(d2, d3) < snReq && guard < 100) {
      guard++;
      if (d2 < 25) d2 = ceilStep(d2 + 2.5, 2.5);
      else if (matSub.a > 0 && d3 < 35) d3 = ceilStep(d3 + 5.0, 5.0);
      else d2 = ceilStep(d2 + 2.5, 2.5);
    }

    const snProp = round(calcSN(d2, d3), 3);

    const capas = [
      { nombre: `Adoquines de Concreto (${tipoAdoquinNTP}) — Patrón Espina de Pescado`, rol: 'Capa de Rodadura', espesorCm: adoqMm / 10, espesorMm: adoqMm, a: a1Res.valor, m: 1.0, aporteSN: round(a1Res.valor * (adoqMm / 10), 3), color: '#b85d43' },
      { nombre: 'Cama de Arena Fina (NTP 400.011) + Arena de Sello', rol: 'Capa de Apoyo', espesorCm: camaArenaMm / 10, espesorMm: camaArenaMm, a: a1Res.valor, m: 1.0, aporteSN: round(a1Res.valor * (camaArenaMm / 10), 3), color: '#e6c98a' },
      { nombre: matBase.nombre, rol: 'Base', espesorCm: d2, espesorMm: d2 * 10, a: a2Res.valor, m: m2Efectivo, aporteSN: round(a2Res.valor * d2 * m2Efectivo, 3), color: '#8d6e63' }
    ];
    if (d3 > 0) {
      capas.push({ nombre: matSub.nombre, rol: 'Subbase Granular', espesorCm: d3, espesorMm: d3 * 10, a: a3Res.valor, m: m3Res.valor, aporteSN: round(a3Res.valor * d3 * m3Res.valor, 3), color: '#c8a97e' });
    }

    alertas.push({
      nivel: 'INFO',
      mensaje: 'Adoquinado: obligatorio confinamiento lateral (sardinel sumergido o peraltado de concreto), colocación en patrón "espina de pescado" (45° o 90°) y arena de sello seca vibrada (MTC 13.4 / CE.010 Cap. 3.4.6).',
      cita: inputs.ambito === 'URBANO' ? ND.CITAS.CE010_ADOQUIN : ND.CITAS.ADOQUIN_MTC
    });

    parametrosAuditados.push(
      { parametro: 'EALs Ajustados de Diseño', simbolo: 'EAL aj.', valor: eeDiseno.toLocaleString('en-US'), unidad: 'EE', origen: 'CALCULADO', formula: inputs.ambito === 'URBANO' ? `FR (${frAplicado}) × EALs (CE.010 Anexo F)` : 'EE directo (MTC 13.4)', cita: inputs.ambito === 'URBANO' ? ND.CITAS.CE010_ADOQUIN : ND.CITAS.ADOQUIN_MTC },
      { parametro: 'Coeficiente Eq. Adoquín + Arena', simbolo: 'a1 eq', valor: a1Res.valor, unidad: '/cm', origen: a1Res.origen, formula: 'ICPI / Rada et al. (1990) + AASHTO 93 (referido en MTC 13.4.1 y CE.010 Anexo F)', cita: ND.CITAS.ADOQUIN_MTC },
      { parametro: 'Número Estructural Requerido', simbolo: 'SN req', valor: snReq, unidad: 'pulg', origen: 'CALCULADO', formula: 'AASHTO 93 / ICPI', cita: ND.CITAS.ADOQUIN_MTC },
      { parametro: 'Número Estructural Propuesto', simbolo: 'SN prop', valor: snProp, unidad: 'pulg', origen: 'CALCULADO', formula: 'a1·(d_adoq+d_arena) + a2·d2·m2 + a3·d3·m3', cita: ND.CITAS.ADOQUIN_MTC }
    );

    return {
      metodo: 'ICPI / Rada et al. (1990) + AASHTO 93 — MTC-MAN-SGGP-2014 (13.4) / CE.010 (Anexo F)',
      snRequerido: snReq,
      snPropuesto: snProp,
      cumpleSN: snProp >= snReq,
      espesorTotalCm: round(d1EqCm + d2 + d3, 1),
      confinamiento: 'Sardinel de confinamiento lateral obligatorio (concreto f\'c >= 175 kg/cm²), patrón espina de pescado, cama de arena 40 mm y arena de sello NTP 400.011.',
      parametros: { eeDiseno, frAplicado, MR_psi: mrRes.valor, ZR: zrRes.valor, S0: s0Res.valor, dPSI, a1: a1Res.valor, a2: a2Res.valor, a3: a3Res.valor, m2: m2Efectivo, m3: m3Res.valor },
      capas,
      verificacionesMinimos: [
        { capa: 'Adoquín de Concreto', requeridoMm: adoqMm, adoptadoMm: adoqMm, cumple: true, cita: inputs.ambito === 'URBANO' ? ND.CITAS.CE010_TABLA30 : ND.CITAS.ADOQUIN_MTC },
        { capa: 'Cama de Arena', requeridoMm: 40, adoptadoMm: camaArenaMm, cumple: camaArenaMm >= 25 && camaArenaMm <= 40, cita: ND.CITAS.ADOQUIN_MTC },
        { capa: 'Base', requeridoMm: minBaseMm, adoptadoMm: d2 * 10, cumple: d2 * 10 >= minBaseMm, cita: ND.CITAS.ADOQUIN_MTC }
      ]
    };
  }

  // --- VARIANTE 4: PAVIMENTO RÍGIDO (CONCRETO SIMPLE CON JUNTAS) ---

  function disenarRigido(inputs, ee, cbrDiseno, subrasanteDiseno, trafico, viaUrbanaObj, geometria, alertas, overridesLog, parametrosAuditados) {
    const ov = inputs.overrides || {};

    // Confiabilidad y S0 propios de MTC Cap. XIV (ojo: Tp12-Tp14 usan R=90%, ZR=-1.282!)
    const R_norm = inputs.ambito === 'URBANO' ? viaUrbanaObj.R_sugerido : trafico.R_rig;
    const ZR_norm = inputs.ambito === 'URBANO' ? viaUrbanaObj.ZR_sugerido : trafico.ZR_rig;
    const zrRes = resolverParametro(ov, overridesLog, 'ZR', ZR_norm, '-', ND.CITAS.CONFIABILIDAD_RIG_MTC);
    const s0Res = resolverParametro(ov, overridesLog, 'S0', 0.35, '-', ND.CITAS.S0_RIG_MTC);

    const piRes = resolverParametro(ov, overridesLog, 'pi', trafico.pi_rig, 'PSI', ND.CITAS.SERVICIABILIDAD_RIG_MTC);
    const ptRes = resolverParametro(ov, overridesLog, 'pt', trafico.pt_rig, 'PSI', ND.CITAS.SERVICIABILIDAD_RIG_MTC);
    const dPSI = round(piRes.valor - ptRes.valor, 2);

    // Subbase granular (mínimo 15 cm; CBR >= 40% si <= 15M EE, CBR >= 60% si > 15M EE)
    const cbrSubbaseReq = ee > 15000000 ? 60 : (inputs.ambito === 'URBANO' ? 30 : 40);
    const hSubbaseCm = Math.max(15, Number(inputs.espesorSubbaseRigCm) || 15);

    // Módulo de reacción k0 (subrasante) y combinado Kc (Cap. XIV 14.1.1.II)
    const k0 = round(interpolarK0DesdeCBR(cbrDiseno), 1);
    const k1 = round(interpolarK0DesdeCBR(cbrSubbaseReq), 1);
    const kcNorm = round(calcularKcCombinado(k0, k1, hSubbaseCm), 1);
    const kRes = resolverParametro(ov, overridesLog, 'k_MPa_m', kcNorm, 'MPa/m', ND.CITAS.KC_RIG_MTC);

    // Resistencia del concreto Mr y f'c (Cuadro 14.7 MTC / Tabla 30 CE.010)
    let mrKgCm2 = 40;
    let fcKgCm2 = 280;
    if (ee > 15000000) { mrKgCm2 = 45; fcKgCm2 = 350; }
    else if (ee > 5000000) { mrKgCm2 = 42; fcKgCm2 = 300; }
    else if (inputs.ambito === 'URBANO' && ee <= 500000) { mrKgCm2 = 38; fcKgCm2 = 280; } // >= 34 kg/cm2 CE.010

    const mrMPaNorm = round(mrKgCm2 * 0.0980665, 2);
    const mrRes = resolverParametro(ov, overridesLog, 'Mr_MPa', mrMPaNorm, 'MPa', ND.CITAS.MR_EC_RIG_MTC);

    // Ec (ACI): E(psi) = 57,000 * sqrt(f'c_psi) -> convertir a MPa
    const fcPsi = fcKgCm2 * 14.2233;
    const ecPsi = 57000 * Math.sqrt(fcPsi);
    const ecMPaNorm = round(ecPsi * 0.00689476, 0);
    const ecRes = resolverParametro(ov, overridesLog, 'Ec_MPa', ecMPaNorm, 'MPa', ND.CITAS.MR_EC_RIG_MTC);

    // Pasadores obligatorios para EE > 4'000,000 (MTC Cap. XIV 14.3.3)
    const pasadoresObligatorios = ee > 4000000;
    const usaPasadores = inputs.conPasadores === null || inputs.conPasadores === undefined
      ? pasadoresObligatorios
      : Boolean(inputs.conPasadores);

    if (pasadoresObligatorios && !usaPasadores) {
      alertas.push({
        nivel: 'CRITICO',
        mensaje: 'Para EE > 4\'000,000 el uso de pasadores (dowels) en juntas transversales es OBLIGATORIO según MTC-MAN-SGGP-2014 (Numeral 14.3.3).',
        cita: ND.CITAS.JUNTAS_RIG_MTC
      });
    }

    // Coeficiente de transferencia de carga J (Cuadro 14.10)
    const bermaConcreto = inputs.tipoBermaRigido === 'CONCRETO';
    let jNorm = 3.2;
    if (bermaConcreto) jNorm = usaPasadores ? 2.8 : 3.8;
    else jNorm = usaPasadores ? 3.2 : 4.0;

    if (!bermaConcreto && !usaPasadores && ee > 1000000) {
      alertas.push({
        nivel: 'ADVERTENCIA',
        mensaje: 'Nota Fig. 14.9 MTC-2014: Pavimento rígido sin pasadores y con berma granular/asfáltica (J = 4.0) aplica solo hasta 1\'000,000 EE. Considere pasadores o berma de concreto.',
        cita: ND.CITAS.J_RIG_MTC
      });
    }
    const jRes = resolverParametro(ov, overridesLog, 'J', jNorm, '-', ND.CITAS.J_RIG_MTC);

    // Coeficiente de drenaje Cd (Cuadro 14.9)
    const cdTabla = (ND.DRENAJE_CD[inputs.calidadDrenaje] && ND.DRENAJE_CD[inputs.calidadDrenaje][inputs.tiempoSaturacion]) || 1.0;
    const cdNorm = inputs.usarDrenajeCatalogo ? 1.0 : cdTabla;
    const cdRes = resolverParametro(ov, overridesLog, 'Cd', cdNorm, '-', ND.CITAS.CD_RIG_MTC);

    // Ecuación Oficial SI MTC-MAN-SGGP-2014 (Cap. XIV 14.1.1, verificada en PDF)
    const dCalcMm = round(
      resolverEspesorRigidoMTC(ee, zrRes.valor, s0Res.valor, dPSI, ptRes.valor, mrRes.valor, cdRes.valor, jRes.valor, ecRes.valor, kRes.valor),
      1
    );

    const dMinNormMm = inputs.ambito === 'URBANO' ? viaUrbanaObj.minRigMm : 150;
    const dAdoptMm = Math.max(dMinNormMm, ceilStep(dCalcMm, 10));
    const dAdoptCm = dAdoptMm / 10;

    // Diseño de Juntas (Cuadro 14.11), Pasadores (Cuadro 14.12) y Barras de Amarre (Cuadro 14.13)
    const anchoLosaM = Number(inputs.anchoCarrilM) || geometria.anchoCarrilM || 3.30;
    const altitudAlta = (Number(inputs.altitudMsnm) || 0) > 3000;
    let longitudLosaM = round(Math.min(4.50, altitudAlta ? anchoLosaM : 1.25 * anchoLosaM), 2);
    if (altitudAlta) {
      alertas.push({
        nivel: 'INFO',
        mensaje: `Altitud > 3,000 msnm (${inputs.altitudMsnm} m): MTC Cap. XIV 14.3.1 recomienda losas cuadradas o cortas (L = ${longitudLosaM} m) para mitigar alabeo térmico.`,
        cita: ND.CITAS.JUNTAS_RIG_MTC
      });
    }

    const profundidadCorteMm = round(dAdoptMm / (inputs.ambito === 'URBANO' ? 4 : 3), 0);

    // Pasadores (Cuadro 14.12)
    let pasadores = null;
    if (usaPasadores) {
      pasadores = ND.PASADORES_CUADRO_14_12.find(p => dAdoptMm >= p.dMin && dAdoptMm <= p.dMax) || ND.PASADORES_CUADRO_14_12[ND.PASADORES_CUADRO_14_12.length - 1];
    }

    // Barras de amarre (Cuadro 14.13)
    const dClamp = Math.min(300, Math.max(150, dAdoptMm));
    const barraAmarre = ND.BARRAS_AMARRE_CUADRO_14_13.find(b => b.dMm >= dClamp) || ND.BARRAS_AMARRE_CUADRO_14_13[ND.BARRAS_AMARRE_CUADRO_14_13.length - 1];

    const capas = [
      { nombre: `Losa de Concreto Hidráulico (Mr = ${mrRes.valor} MPa / f'c ≈ ${fcKgCm2} kg/cm²)`, rol: 'Losa de Concreto', espesorCm: dAdoptCm, espesorMm: dAdoptMm, a: null, m: cdRes.valor, aporteSN: null, color: '#cfd8dc' },
      { nombre: `Subbase Granular (CBR >= ${cbrSubbaseReq}%)`, rol: 'Subbase', espesorCm: hSubbaseCm, espesorMm: hSubbaseCm * 10, a: null, m: 1.0, aporteSN: null, color: '#c8a97e' }
    ];

    parametrosAuditados.push(
      { parametro: 'Confiabilidad / Desv. Normal (Rígido)', simbolo: 'R / ZR', valor: `${R_norm}% / ${zrRes.valor}`, unidad: '-', origen: zrRes.origen, formula: 'Cuadro 14.5 MTC (Tp12-Tp14: 90%)', cita: ND.CITAS.CONFIABILIDAD_RIG_MTC },
      { parametro: 'Desviación Estándar Combinada', simbolo: 'So', valor: s0Res.valor, unidad: '-', origen: s0Res.origen, formula: 'Cuadro 14.6 MTC', cita: ND.CITAS.S0_RIG_MTC },
      { parametro: 'Pérdida de Serviciabilidad', simbolo: 'ΔPSI', valor: `${dPSI} (Pi=${piRes.valor}, Pt=${ptRes.valor})`, unidad: 'PSI', origen: piRes.origen === 'OVERRIDE' || ptRes.origen === 'OVERRIDE' ? 'OVERRIDE' : 'NORMATIVO', formula: 'Pi - Pt (Cuadro 14.4)', cita: ND.CITAS.SERVICIABILIDAD_RIG_MTC },
      { parametro: 'Módulo de Reacción Combinado', simbolo: 'Kc', valor: kRes.valor, unidad: 'MPa/m', origen: kRes.origen, formula: `[1 + (${hSubbaseCm}/38)²·(${k1}/${k0})^(2/3)]^0.5 · ${k0}`, cita: ND.CITAS.KC_RIG_MTC },
      { parametro: 'Módulo de Rotura Concreto (28d)', simbolo: 'Mr', valor: mrRes.valor, unidad: 'MPa', origen: mrRes.origen, formula: `Cuadro 14.7 (${mrKgCm2} kg/cm²)`, cita: ND.CITAS.MR_EC_RIG_MTC },
      { parametro: 'Módulo de Elasticidad Concreto', simbolo: 'Ec', valor: ecRes.valor, unidad: 'MPa', origen: ecRes.origen, formula: `57,000·√f'c(psi) (f'c=${fcKgCm2} kg/cm²)`, cita: ND.CITAS.MR_EC_RIG_MTC },
      { parametro: 'Coeficiente Transferencia de Carga', simbolo: 'J', valor: jRes.valor, unidad: '-', origen: jRes.origen, formula: `${bermaConcreto ? 'Berma concreto' : 'Berma granular/asfáltica'}, ${usaPasadores ? 'con pasadores' : 'sin pasadores'}`, cita: ND.CITAS.J_RIG_MTC },
      { parametro: 'Coeficiente de Drenaje Rígido', simbolo: 'Cd', valor: cdRes.valor, unidad: '-', origen: cdRes.origen, formula: inputs.usarDrenajeCatalogo ? 'Asumido 1.00 (catálogos MTC)' : `Cuadro 14.9 (${inputs.calidadDrenaje}, ${inputs.tiempoSaturacion})`, cita: ND.CITAS.CD_RIG_MTC },
      { parametro: 'Espesor de Losa Calculado / Adoptado', simbolo: 'D', valor: `${dCalcMm} mm → ${dAdoptMm} mm`, unidad: 'mm', origen: 'CALCULADO', formula: 'Ecuación AASHTO 93 SI (MTC Cap. XIV 14.1.1)', cita: ND.CITAS.ECUACION_RIG_MTC }
    );

    return {
      metodo: 'AASHTO 93 en Unidades SI — MTC-MAN-SGGP-2014 (Cap. XIV, 14.1.1)',
      espesorLosaCalcMm: dCalcMm,
      espesorLosaAdoptMm: dAdoptMm,
      espesorTotalCm: round(dAdoptCm + hSubbaseCm, 1),
      parametros: { R_pct: R_norm, ZR: zrRes.valor, S0: s0Res.valor, pi: piRes.valor, pt: ptRes.valor, dPSI, k0_MPa_m: k0, k1_MPa_m: k1, Kc_MPa_m: kRes.valor, Mr_MPa: mrRes.valor, fc_kg_cm2: fcKgCm2, Ec_MPa: ecRes.valor, J: jRes.valor, Cd: cdRes.valor },
      capas,
      juntas: {
        anchoLosaM,
        longitudLosaM,
        relacionLargoAncho: round(longitudLosaM / anchoLosaM, 2),
        profundidadCorteMm,
        anchoDiscoMm: 3,
        usaPasadores,
        pasadoresObligatorios,
        pasadores,
        barraAmarre,
        cita: ND.CITAS.JUNTAS_RIG_MTC
      },
      verificacionesMinimos: [
        { capa: 'Losa de Concreto', requeridoMm: dMinNormMm, adoptadoMm: dAdoptMm, cumple: dAdoptMm >= dMinNormMm, cita: inputs.ambito === 'URBANO' ? ND.CITAS.CE010_RIGIDO : ND.CITAS.ECUACION_RIG_MTC },
        { capa: `Subbase Granular (CBR >= ${cbrSubbaseReq}%)`, requeridoMm: 150, adoptadoMm: hSubbaseCm * 10, cumple: hSubbaseCm * 10 >= 150, cita: ND.CITAS.KC_RIG_MTC }
      ]
    };
  }

  return {
    calcularDiseno,
    clasificarSubrasante,
    clasificarTraficoMTC,
    calcularMR_TRRL,
    interpolarK0DesdeCBR,
    calcularKcCombinado,
    log10W18Flexible,
    resolverSNFlexible,
    log10W82RigidoMTC_SI,
    resolverEspesorRigidoMTC,
    calcularGeometriaDG2018
  };
}));
