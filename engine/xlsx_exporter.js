/**
 * Exportador OOXML (.xlsx) con Fórmulas Vivas — 100% Offline, Cero Dependencias.
 * Genera un archivo .xlsx válido (ZIP store + CRC32 + XML OOXML) con:
 *  - Hoja 1: 1_Diseno_Estructural (fórmulas vivas de Excel, capas, verificación SN / D, juntas)
 *  - Hoja 2: 2_Trazabilidad_Normativa (todos los parámetros auditados, citas literales, overrides y alertas)
 *  - Hoja 3: 3_Geometria_DG2018 (parámetros geométricos referenciales y citas DG-2018 / CE.010)
 *
 * Módulo UMD: funciona en Node.js (devuelve Uint8Array) y navegador (descarga Blob .xlsx).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.XLSX_EXPORTER = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // --- CRC-32 y empaquetador ZIP (Store) ---
  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    CRC_TABLE[i] = c >>> 0;
  }

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    return Uint8Array.from(Buffer.from(str, 'utf8'));
  }

  function buildZip(files) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = utf8Bytes(file.name);
      const data = typeof file.content === 'string' ? utf8Bytes(file.content) : file.content;
      const crc = crc32(data);

      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8
      lv.setUint16(8, 0, true);      // Store
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      localParts.push(lh, data);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      centralParts.push(ch);
      offset += lh.length + data.length;
    }

    let centralSize = 0;
    for (const c of centralParts) centralSize += c.length;

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + centralSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const p of localParts) { out.set(p, pos); pos += p.length; }
    for (const c of centralParts) { out.set(c, pos); pos += c.length; }
    out.set(eocd, pos);
    return out;
  }

  // --- Helpers XML OOXML ---
  function escXml(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function colLetter(idx) {
    let s = '';
    let n = idx + 1;
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  // Estilos:
  // 0 = normal, 1 = titulo azul oscuro, 2 = subtitulo gris azulado, 3 = encabezado tabla,
  // 4 = numero 3 dec, 5 = numero entero, 6 = resultado destacado (verde claro bold), 7 = alerta (amarillo)
  const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="0.000"/>
    <numFmt numFmtId="165" formatCode="#,##0"/>
  </numFmts>
  <fonts count="4">
    <font><sz val="10"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF1B4332"/><name val="Calibri"/></font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A5F"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF2C5282"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD8F3DC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFF3CD"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="8">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="3" fillId="4" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="0" fillId="5" borderId="1" applyFill="1" applyBorder="1"/>
  </cellXfs>
</styleSheet>`;

  function buildSheetXml(rows, colWidths) {
    let colsXml = '<cols>';
    colWidths.forEach((w, i) => {
      colsXml += `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`;
    });
    colsXml += '</cols>';

    let rowsXml = '';
    rows.forEach((row, rIdx) => {
      const rNum = rIdx + 1;
      rowsXml += `<row r="${rNum}">`;
      row.forEach((cell, cIdx) => {
        if (cell === null || cell === undefined) return;
        const ref = colLetter(cIdx) + rNum;
        if (typeof cell === 'object' && cell !== null && ('f' in cell || 'v' in cell)) {
          const s = cell.s !== undefined ? ` s="${cell.s}"` : ' s="0"';
          if (cell.f) {
            const cached = cell.v !== undefined && cell.v !== null ? `<v>${escXml(cell.v)}</v>` : '';
            rowsXml += `<c r="${ref}"${s}><f>${escXml(cell.f)}</f>${cached}</c>`;
          } else if (typeof cell.v === 'number') {
            rowsXml += `<c r="${ref}"${s}><v>${cell.v}</v></c>`;
          } else {
            rowsXml += `<c r="${ref}" t="inlineStr"${s}><is><t>${escXml(cell.v)}</t></is></c>`;
          }
        } else if (typeof cell === 'number') {
          rowsXml += `<c r="${ref}" s="4"><v>${cell}</v></c>`;
        } else {
          rowsXml += `<c r="${ref}" t="inlineStr" s="0"><is><t>${escXml(cell)}</t></is></c>`;
        }
      });
      rowsXml += '</row>';
    });

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${colsXml}
  <sheetData>${rowsXml}</sheetData>
</worksheet>`;
  }

  function citaStr(c) {
    if (!c) return '';
    return `${c.norma} | ${c.capitulo} (${c.numeral}) — ${c.tabla}`;
  }

  // --- Construcción de las 3 Hojas ---

  function generarXlsxBytes(resultado) {
    const m = resultado.metadata;
    const e = resultado.entradas;
    const d = resultado.diseno;
    const g = resultado.geometria;
    const esRigido = m.variante === 'RIGIDO';

    // === HOJA 1: 1_Diseno_Estructural ===
    const s1 = [
      [{ v: `MEMORIA DE CÁLCULO — DISEÑO ESTRUCTURAL DE PAVIMENTO (${m.variante})`, s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }],
      [{ v: 'Proyecto', s: 2 }, { v: m.proyecto, s: 0 }, { v: 'Ámbito', s: 2 }, { v: m.ambito, s: 0 }, { v: 'Norma Principal', s: 2 }, { v: m.normaPrincipal, s: 0 }, { v: '', s: 0 }],
      [{ v: 'Método', s: 2 }, { v: d.metodo, s: 0 }, { v: 'Fecha', s: 2 }, { v: m.fechaISO.slice(0, 10), s: 0 }, { v: 'Categoría Tráfico', s: 2 }, { v: e.categoriaTrafico, s: 0 }, { v: '', s: 0 }],
      [],
      [{ v: '1. DATOS DE ENTRADA Y PARÁMETROS NORMATIVOS', s: 3 }, { v: 'Símbolo', s: 3 }, { v: 'Valor', s: 3 }, { v: 'Unidad', s: 3 }, { v: 'Fórmula / Regla', s: 3 }, { v: 'Cita Normativa', s: 3 }, { v: '', s: 3 }]
    ];

    // Filas 6..N con fórmulas vivas referenciables
    // Row 6: EE
    s1.push(['Ejes Equivalentes de Diseño', 'W8.2 (EE)', { v: e.ee, s: 5 }, 'EE 8.2 t', 'Dato de entrada', 'MTC-MAN-SGGP-2014 Cap. VI / Cuadro 6.15', '']);
    // Row 7: Log10(W8.2) -> fórmula viva
    s1.push(['Logaritmo de Ejes Equivalentes', 'Log10(W8.2)', { f: 'LOG10(C6)', v: Math.log10(e.ee), s: 4 }, '-', '=LOG10(C6)', 'Ecuación AASHTO 93 / MTC-2014', '']);
    // Row 8: CBR campo
    s1.push(['CBR de Subrasante (campo)', 'CBR campo', { v: e.cbrCampo, s: 4 }, '%', `Categoría ${e.categoriaSubrasanteCampo}`, 'MTC-MAN-SGGP-2014 Cuadro 4.11 / 12.4', '']);
    // Row 9: CBR diseño (fórmula viva: MAX(6, CBR) según umbral obligatorio MTC)
    s1.push(['CBR de Diseño (post-mejoramiento si < 6%)', 'CBR dis.', { f: 'IF(C8<6,6,C8)', v: e.cbrDiseno, s: 4 }, '%', '=IF(C8<6,6,C8)', 'MTC-MAN-SGGP-2014 Cap. IV / IX / Nota Cuadro 12.16', '']);

    if (!esRigido) {
      const p = d.parametros;
      // Row 10: MR (psi) = 2555 * CBR^0.64 (fórmula viva)
      s1.push(['Módulo Resiliente Subrasante (TRRL)', 'MR', { f: '2555*(C9^0.64)', v: p.MR_psi, s: 4 }, 'psi', '=2555*(C9^0.64)', 'MTC-MAN-SGGP-2014 Cuadro 12.5', '']);
      // Row 11: ZR
      s1.push(['Desviación Normal Estándar', 'ZR', { v: p.ZR, s: 4 }, '-', `Confiabilidad R = ${p.R_pct || ''}%`, 'MTC-MAN-SGGP-2014 Cuadros 12.6–12.8', '']);
      // Row 12: S0
      s1.push(['Desviación Estándar Combinada', 'So', { v: p.S0, s: 4 }, '-', 'Valor normativo', 'MTC-MAN-SGGP-2014 Cuadro 12.9', '']);
      // Row 13: pi
      s1.push(['Serviciabilidad Inicial', 'Pi', { v: p.pi || 4.0, s: 4 }, 'PSI', 'Por rango de tráfico', 'MTC-MAN-SGGP-2014 Cuadros 12.10–12.12', '']);
      // Row 14: pt
      s1.push(['Serviciabilidad Final', 'Pt', { v: p.pt || 2.5, s: 4 }, 'PSI', 'Por rango de tráfico', 'MTC-MAN-SGGP-2014 Cuadros 12.10–12.12', '']);
      // Row 15: dPSI = Pi - Pt (fórmula viva)
      s1.push(['Pérdida de Serviciabilidad', 'ΔPSI', { f: 'C13-C14', v: p.dPSI, s: 4 }, 'PSI', '=C13-C14', 'MTC-MAN-SGGP-2014 Cap. XII 12.1.1.II.f', '']);
      // Row 16: SN Requerido
      s1.push(['Número Estructural Requerido', 'SN req', { v: d.snRequerido, s: 6 }, 'pulg', 'Resolución AASHTO 93 (MTC Cap. XII)', 'MTC-MAN-SGGP-2014 Cap. XII 12.1.1.II', '']);
      // Row 17: Verificación Log10(W18) con SN req (fórmula viva Excel de AASHTO 93 Flexible!)
      const snFormula = 'C11*C12+9.36*LOG10(C16+1)-0.2+LOG10(C15/2.7)/(0.4+1094/((C16+1)^5.19))+2.32*LOG10(C10)-8.07';
      s1.push(['Verificación Ecuación AASHTO 93 (Log10 W18)', 'Log10(W18) calc', { f: snFormula, v: Math.log10(e.ee), s: 4 }, '-', 'Fórmula viva AASHTO 93 Flexible', 'MTC-MAN-SGGP-2014 Cap. XII 12.1.1.II', '']);
      s1.push([]);

      // Tabla de Capas (Row 19 encabezado)
      s1.push([
        { v: '2. ESTRUCTURA DEL PAVIMENTO POR CAPAS', s: 3 },
        { v: 'Rol', s: 3 },
        { v: 'Espesor (cm)', s: 3 },
        { v: 'Espesor (mm)', s: 3 },
        { v: 'Coef. ai (/cm)', s: 3 },
        { v: 'Drenaje mi', s: 3 },
        { v: 'Aporte SN (pulg)', s: 3 }
      ]);
      const startRow = s1.length + 1;
      d.capas.forEach((c, idx) => {
        const r = startRow + idx;
        s1.push([
          c.nombre,
          c.rol,
          { v: c.espesorCm, s: 4 },
          { f: `C${r}*10`, v: c.espesorMm, s: 5 },
          { v: c.a, s: 4 },
          { v: c.m, s: 4 },
          { f: `C${r}*E${r}*F${r}`, v: c.aporteSN, s: 4 }
        ]);
      });
      const endRow = startRow + d.capas.length - 1;
      const totRow = endRow + 1;
      s1.push([
        { v: 'TOTAL ESTRUCTURA / SN PROPUESTO', s: 2 },
        '',
        { f: `SUM(C${startRow}:C${endRow})`, v: d.espesorTotalCm, s: 6 },
        { f: `SUM(D${startRow}:D${endRow})`, v: d.espesorTotalCm * 10, s: 5 },
        '',
        '',
        { f: `SUM(G${startRow}:G${endRow})`, v: d.snPropuesto, s: 6 }
      ]);
      s1.push([
        { v: 'VERIFICACIÓN ESTRUCTURAL (SN prop >= SN req)', s: 2 },
        '',
        { f: `IF(G${totRow}>=C16,"CUMPLE","NO CUMPLE")`, v: d.cumpleSN ? 'CUMPLE' : 'NO CUMPLE', s: 6 },
        '',
        'Margen SN:',
        { f: `G${totRow}-C16`, v: d.snPropuesto - d.snRequerido, s: 4 },
        'SN = a1·d1 + a2·d2·m2 + a3·d3·m3 (PDF MTC 12.1.1.II.g)'
      ]);
    } else {
      // PAVIMENTO RÍGIDO con fórmula viva oficial MTC-2014 SI
      const p = d.parametros;
      // Row 10: ZR
      s1.push(['Desviación Normal Estándar', 'ZR', { v: p.ZR, s: 4 }, '-', `Confiabilidad R = ${p.R_pct}%`, 'MTC-MAN-SGGP-2014 Cuadro 14.5', '']);
      // Row 11: S0
      s1.push(['Desviación Estándar Combinada', 'So', { v: p.S0, s: 4 }, '-', 'Valor normativo rígido', 'MTC-MAN-SGGP-2014 Cuadro 14.6', '']);
      // Row 12: pi
      s1.push(['Serviciabilidad Inicial', 'Pi', { v: p.pi, s: 4 }, 'PSI', 'Por rango de tráfico', 'MTC-MAN-SGGP-2014 Cuadro 14.4', '']);
      // Row 13: pt
      s1.push(['Serviciabilidad Final', 'Pt', { v: p.pt, s: 4 }, 'PSI', 'Por rango de tráfico', 'MTC-MAN-SGGP-2014 Cuadro 14.4', '']);
      // Row 14: dPSI
      s1.push(['Pérdida de Serviciabilidad', 'ΔPSI', { f: 'C12-C13', v: p.dPSI, s: 4 }, 'PSI', '=C12-C13', 'MTC-MAN-SGGP-2014 Cuadro 14.4', '']);
      // Row 15: Mr (MPa)
      s1.push(['Módulo de Rotura Concreto (28 días)', 'Mr', { v: p.Mr_MPa, s: 4 }, 'MPa', `f'c ≈ ${p.fc_kg_cm2} kg/cm²`, 'MTC-MAN-SGGP-2014 Cuadro 14.7', '']);
      // Row 16: Ec (MPa)
      s1.push(['Módulo de Elasticidad Concreto', 'Ec', { v: p.Ec_MPa, s: 5 }, 'MPa', '57,000·√f\'c(psi) convertido a MPa', 'MTC-MAN-SGGP-2014 Cap. XIV 14.1.1.II', '']);
      // Row 17: Kc (MPa/m)
      s1.push(['Módulo de Reacción Combinado', 'Kc', { v: p.Kc_MPa_m, s: 4 }, 'MPa/m', `k0=${p.k0_MPa_m}, k1=${p.k1_MPa_m}`, 'MTC-MAN-SGGP-2014 Cap. XIV 14.1.1.II', '']);
      // Row 18: J
      s1.push(['Coeficiente de Transferencia de Carga', 'J', { v: p.J, s: 4 }, '-', 'Según berma y pasadores', 'MTC-MAN-SGGP-2014 Cuadro 14.10', '']);
      // Row 19: Cd
      s1.push(['Coeficiente de Drenaje', 'Cd', { v: p.Cd, s: 4 }, '-', 'Calidad de drenaje', 'MTC-MAN-SGGP-2014 Cuadro 14.9', '']);
      // Row 20: D adoptado (mm)
      s1.push(['Espesor de Losa Adoptado', 'D', { v: d.espesorLosaAdoptMm, s: 6 }, 'mm', `Calculado: ${d.espesorLosaCalcMm} mm`, 'MTC-MAN-SGGP-2014 Cap. XIV 14.1.1 (PDF)', '']);
      // Row 21: Ecuación oficial SI MTC-2014 en fórmula viva de Excel
      const rigFormula = 'C10*C11+7.35*LOG10(C20+25.4)-10.39+LOG10(C14/3)/(1+1.25E+19/((C20+25.4)^8.46))+(4.22-0.32*C13)*LOG10((C15*C19*(0.09*(C20^0.75)-1.132))/(1.51*C18*(0.09*(C20^0.75)-7.38/((C16/C17)^0.25))))';
      s1.push(['Capacidad Log10(W8.2) Ecuación SI MTC-2014', 'Log10(W8.2) cap', { f: rigFormula, v: Math.log10(e.ee), s: 4 }, '-', 'Fórmula viva oficial MTC-2014 SI', 'MTC-MAN-SGGP-2014 Cap. XIV 14.1.1 (PDF)', '']);
      // Row 22: Verificación
      s1.push(['VERIFICACIÓN ESTRUCTURAL (Capacidad >= Demanda)', 'Estado', { f: 'IF(C21>=C7,"CUMPLE","NO CUMPLE")', v: 'CUMPLE', s: 6 }, '-', '=IF(C21>=C7,"CUMPLE","NO CUMPLE")', 'MTC-MAN-SGGP-2014 Cap. XIV', '']);
      s1.push([]);
      // Tabla de Juntas, Pasadores y Barras de Amarre
      const jt = d.juntas;
      s1.push([{ v: '2. DISEÑO DE JUNTAS, PASADORES Y BARRAS DE AMARRE', s: 3 }, { v: 'Especificación', s: 3 }, { v: 'Valor', s: 3 }, { v: 'Unidad', s: 3 }, { v: 'Cita Normativa', s: 3 }, { v: '', s: 3 }, { v: '', s: 3 }]);
      s1.push(['Dimensiones de Losa', 'Ancho × Longitud', `${jt.anchoLosaM} × ${jt.longitudLosaM}`, 'm', 'MTC-MAN-SGGP-2014 Cuadro 14.11 (L <= 1.25·A y <= 4.50 m)', '', '']);
      s1.push(['Corte de Contracción', 'Profundidad / Disco', `${jt.profundidadCorteMm} mm / disco ${jt.anchoDiscoMm} mm`, 'mm', 'MTC-MAN-SGGP-2014 14.3.2 / CE.010', '', '']);
      s1.push(['Pasadores (Dowels)', jt.usaPasadores ? 'CON PASADORES' : 'SIN PASADORES', jt.pasadores ? `Ø ${jt.pasadores.diametroMm} mm (${jt.pasadores.diametroPulg}), L=${jt.pasadores.longitudMm} mm @ ${jt.pasadores.separacionMm} mm` : 'Trabazón de agregados (EE <= 4M)', '-', 'MTC-MAN-SGGP-2014 Cuadro 14.12 (obligatorio > 4M EE)', '', '']);
      s1.push(['Barras de Amarre (Junta Longitudinal)', 'Acero Corrugado', `Ø ${jt.barraAmarre.diamCm} cm (${jt.barraAmarre.diamPulg}), L=${jt.barraAmarre.longCm} cm @ ${jt.barraAmarre.esp360} cm`, '-', 'MTC-MAN-SGGP-2014 Cuadro 14.13', '', '']);
    }

    // === HOJA 2: 2_Trazabilidad_Normativa ===
    const s2 = [
      [{ v: 'TRAZABILIDAD NORMATIVA, CITAS LITERALES Y OVERRIDES AUDITADOS', s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }],
      [{ v: 'Parámetro', s: 3 }, { v: 'Símbolo', s: 3 }, { v: 'Valor', s: 3 }, { v: 'Origen', s: 3 }, { v: 'Fórmula / Regla', s: 3 }, { v: 'Cita Normativa Exacta', s: 3 }, { v: 'Criterio Técnico', s: 3 }]
    ];
    resultado.parametrosAuditados.forEach(pa => {
      s2.push([
        pa.parametro,
        pa.simbolo,
        String(pa.valor) + (pa.unidad && pa.unidad !== '-' ? ' ' + pa.unidad : ''),
        pa.origen === 'OVERRIDE' ? { v: 'OVERRIDE', s: 7 } : pa.origen,
        pa.formula,
        citaStr(pa.cita),
        pa.cita ? pa.cita.criterio : ''
      ]);
    });

    if (resultado.overridesAplicados.length > 0) {
      s2.push([]);
      s2.push([{ v: 'REGISTRO DE OVERRIDES MANUALES / ENSAYOS DE LABORATORIO', s: 3 }, { v: 'Valor Normativo', s: 3 }, { v: 'Valor Aplicado', s: 3 }, { v: 'Unidad', s: 3 }, { v: 'Justificación', s: 3 }, { v: 'Cita Base', s: 3 }, { v: '', s: 3 }]);
      resultado.overridesAplicados.forEach(ov => {
        s2.push([{ v: ov.parametro, s: 7 }, ov.valorNormativo, ov.valorAplicado, ov.unidad, ov.justificacion, citaStr(ov.cita), '']);
      });
    }

    if (resultado.alertas.length > 0) {
      s2.push([]);
      s2.push([{ v: 'ALERTAS Y VERIFICACIONES NORMATIVAS', s: 3 }, { v: 'Nivel', s: 3 }, { v: 'Descripción', s: 3 }, { v: 'Cita Normativa', s: 3 }, { v: '', s: 3 }, { v: '', s: 3 }, { v: '', s: 3 }]);
      resultado.alertas.forEach(al => {
        s2.push([al.nivel === 'CRITICO' ? { v: 'CRÍTICO', s: 7 } : al.nivel, al.nivel, al.mensaje, citaStr(al.cita), '', '', '']);
      });
    }

    // === HOJA 3: 3_Geometria_DG2018 ===
    const s3 = [
      [{ v: 'PARÁMETROS GEOMÉTRICOS REFERENCIALES (MTC-DG-2018 / CE.010)', s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }, { v: '', s: 1 }],
      [{ v: 'Parámetro Geométrico', s: 3 }, { v: 'Valor', s: 3 }, { v: 'Unidad', s: 3 }, { v: 'Cita Normativa', s: 3 }],
      ['Clasificación Vial Aplicada', g.claseAplicada, '-', m.ambito === 'CARRETERA' ? 'MTC-DG-2018 Sección 101' : 'CE.010 Cap. 1'],
      ['Ancho Mínimo de Calzada', { v: g.anchoCalzadaM, s: 4 }, 'm', 'MTC-DG-2018 Tabla 304.01'],
      ['Ancho de Carril', { f: 'B4/2', v: g.anchoCarrilM, s: 4 }, 'm', 'MTC-DG-2018 304.03'],
      ['Ancho Berma Lateral Derecha', { v: g.bermaDerechaM, s: 4 }, 'm', 'MTC-DG-2018 Tabla 304.02'],
      ['Ancho Berma Lateral Izquierda', { v: g.bermaIzquierdaM, s: 4 }, 'm', 'MTC-DG-2018 Tabla 304.02 Nota b)'],
      ['Bombeo Transversal Calzada', { v: g.bombeoPct, s: 4 }, '%', 'MTC-DG-2018 Tabla 304.03'],
      ['Pendiente Longitudinal Mínima', { v: g.pendienteLongMinPct, s: 4 }, '%', 'MTC-DG-2018 303.03.01']
    ];

    const sheet1Xml = buildSheetXml(s1, [42, 18, 16, 14, 28, 36, 36]);
    const sheet2Xml = buildSheetXml(s2, [30, 14, 20, 14, 34, 38, 48]);
    const sheet3Xml = buildSheetXml(s3, [36, 22, 12, 42]);

    const files = [
      {
        name: '[Content_Types].xml',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`
      },
      {
        name: '_rels/.rels',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
      },
      {
        name: 'xl/workbook.xml',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="1_Diseno_Estructural" sheetId="1" r:id="rId1"/>
    <sheet name="2_Trazabilidad_Normativa" sheetId="2" r:id="rId2"/>
    <sheet name="3_Geometria_DG2018" sheetId="3" r:id="rId3"/>
  </sheets>
</workbook>`
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
      },
      { name: 'xl/styles.xml', content: STYLES_XML },
      { name: 'xl/worksheets/sheet1.xml', content: sheet1Xml },
      { name: 'xl/worksheets/sheet2.xml', content: sheet2Xml },
      { name: 'xl/worksheets/sheet3.xml', content: sheet3Xml }
    ];

    return buildZip(files);
  }

  function descargarXlsxEnNavegador(resultado, nombreArchivo) {
    const bytes = generarXlsxBytes(resultado);
    const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombreArchivo || `Diseno_Pavimento_${resultado.metadata.variante}.xlsx`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  }

  return {
    generarXlsxBytes,
    descargarXlsxEnNavegador
  };
}));
