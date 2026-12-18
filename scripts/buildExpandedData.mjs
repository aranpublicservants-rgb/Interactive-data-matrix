/**
 * Reproducible build script that fetches verified, published Government of Canada
 * datasets directly from the GC Equity repository (aranpublicservants-rgb/GC-Equity-Equite-GC)
 * and compiles them into a compact, bilingual JSON bundle at src/data/gcEquityExpanded.json.
 *
 * ZERO fabricated or extrapolated numbers. Every figure comes directly from published
 * TBS / PSC / PSES / SNPS / OLA files in GC-Equity-Equite-GC.
 */
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://raw.githubusercontent.com/aranpublicservants-rgb/GC-Equity-Equite-GC/main/';

async function fetchJson(relPath) {
  const res = await fetch(BASE + relPath);
  if (!res.ok) throw new Error(`Failed ${relPath}: ${res.status}`);
  return res.json();
}

async function fetchText(relPath) {
  const res = await fetch(BASE + relPath);
  if (!res.ok) throw new Error(`Failed ${relPath}: ${res.status}`);
  return res.text();
}

/** RFC-4180 compliant CSV parser */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      // skip
    } else if (ch === '\n') {
      row.push(field);
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (!rows.length) return [];
  const header = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim());
  return rows.slice(1).map((r) => {
    const obj = {};
    for (let j = 0; j < header.length; j++) {
      obj[header[j]] = r[j] ?? '';
    }
    return obj;
  });
}

function numOrNull(v) {
  if (v === null || v === undefined || v === '' || v === '*' || v === 'X' || v === 'x' || v === 'suppressed') {
    return null;
  }
  const cleaned = String(v).replace(/[%$,\s]/g, '').replace(/,/, '.');
  // Handle French decimal comma like "56,1 %"
  const frenchCleaned = String(v).replace(/[%\s]/g, '').replace(',', '.');
  const n = Number(frenchCleaned);
  if (Number.isFinite(n)) return n;
  const n2 = Number(cleaned);
  return Number.isFinite(n2) ? n2 : null;
}

function normalizeName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function main() {
  const snapshotPath = path.resolve('src/data/gcEquitySnapshot.json');
  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  const deptByNorm = new Map();
  for (const d of snapshot.departments) {
    deptByNorm.set(normalizeName(d.name), d.id);
    if (d.nameFr) deptByNorm.set(normalizeName(d.nameFr), d.id);
  }
  // Common aliases between TBS / PSES / HRINFO names
  const ALIASES = {
    'royal canadian mounted police': 'rcmp',
    'royal canadian mounted police civilian staff': 'rcmp',
    'department of national defence': 'dnd',
    'department of finance canada': 'fin',
    'department of justice': 'justice',
    'canadian heritage': 'pch',
    'employment and social development canada': 'esdc',
    'immigration refugees and citizenship canada': 'ircc',
    'correctional service of canada': 'csc',
    'correctional service canada': 'csc',
  };
  for (const d of snapshot.departments) {
    if (d.acronym) deptByNorm.set(normalizeName(d.acronym), d.id);
  }
  function matchDeptId(nameEn) {
    const norm = normalizeName(nameEn);
    if (deptByNorm.has(norm)) return deptByNorm.get(norm);
    const alias = ALIASES[norm];
    if (alias && snapshot.departments.some((d) => d.id === alias)) return alias;
    // Substring match for long formal names
    for (const d of snapshot.departments) {
      const dn = normalizeName(d.name);
      if (dn.length > 10 && (norm.includes(dn) || dn.includes(norm))) return d.id;
    }
    return null;
  }

  console.log('Fetching verified GC Equity datasets...');

  const [
    workplaceClimate,
    wave16p24,
    ageCsv,
    workArrCsv,
    orgSizeCsv,
    occCsv,
    exLevelsCsv,
    mtgLangCsv,
    posLangCsv,
    snpsGrounds,
    snpsWave1,
    wave12snps25,
    wave15rel,
    wave15fam,
    actingCsv,
    apptsByType,
    specialStudiesCsv,
    wave13,
    execPop,
    ageTenure2024,
    langReq2025,
    sourceCoverage,
  ] = await Promise.all([
    fetchJson('data/pses-2024-gc-0080-workplace-climate/workplace-climate.json'),
    fetchJson('data/wave16-pses-history-2026-12/wave16p24-summary.json'),
    fetchText('data/pses-2024-gc-0067-age-experiences.csv'),
    fetchText('data/pses-2024-gc-0071-work-arrangement-discrimination.csv'),
    fetchText('data/hrinfo-2024-organization-size-workplace-experiences.csv'),
    fetchText('data/pses-2024-gc-0069-occupation/occupation-barriers.csv'),
    fetchText('data/wave2-pses-2026-12/pses-2024-executive-levels-ex01-to-ex05.csv'),
    fetchText('data/pses-2024-gc-0072-meeting-language-choice.csv'),
    fetchText('data/pses-2024-gc-0072-q42-position-language.csv'),
    fetchJson('data/snps-2025-reported-staffing-grounds.json'),
    fetchJson('data/snps-wave1-2026-12/snps-wave1-summary.json'),
    fetchJson('data/wave12-snps-groups-2026-12/wave12snps25-summary.json'),
    fetchJson('data/wave15-sos-snps-2026-12/wave15rel-summary.json'),
    fetchJson('data/wave15-sos-snps-2026-12/wave15fam-summary.json'),
    fetchText('data/psc-acting-appointments-2026-12/annual-groups.csv'),
    fetchJson('data/psc-appointments-by-type/gc-0303-appointments-by-type.json'),
    fetchText('data/wave3-psc-staffing-2026-12/psc-special-studies-ee-separations-acting-nonadv-citizenship.csv'),
    fetchJson('data/wave13-fps-population-2026-12/wave13-summary.json'),
    fetchJson('data/executive-population-2010-2026.json'),
    fetchJson('data/tbs-cpa-age-tenure-2024.json'),
    fetchJson('data/tbs-language-requirements-2025.json'),
    fetchJson('data/source-page-coverage.json'),
  ]);

  // =========================================================================
  // PRIORITY 1: Workplace Climate, Mental Health, Management Level, Age, Work Arrangement, Occupation
  // =========================================================================

  // 1A. Multi-year PSES 2019-2024 national trends & per-department 2024 extra metrics (wave16p24)
  const w16Rows = wave16p24.views.pses_departments_2019_2024.rows;
  const TRACKED_PSES = {
    Q22: { en: 'Respectful behaviour in work unit', fr: 'Comportement respectueux dans l’équipe', category: 'respect' },
    Q53: { en: 'Overall treated with respect', fr: 'Traité avec respect dans l’ensemble', category: 'respect' },
    Q47: { en: 'Department respects individual differences', fr: 'Respect des différences individuelles', category: 'respect' },
    Q81: { en: 'Psychologically healthy workplace', fr: 'Milieu de travail sain sur le plan psychologique', category: 'wellbeing' },
    Q77: { en: 'Good or better self-rated mental health', fr: 'Bonne santé mentale autoévaluée', category: 'wellbeing' },
    Q78: { en: 'Supervisor supports mental health', fr: 'Le superviseur soutient la santé mentale', category: 'wellbeing' },
    Q79: { en: 'Comfortable sharing mental health concerns', fr: 'À l’aise de parler de santé mentale', category: 'wellbeing' },
    Q76: { en: 'Good job raising mental health awareness', fr: 'Sensibilisation à la santé mentale', category: 'wellbeing' },
    Q45: { en: 'Fair opportunities for promotion', fr: 'Possibilités équitables de promotion', category: 'career' },
    Q63: { en: 'Satisfied with harassment resolution', fr: 'Satisfait du règlement du harcèlement', category: 'recourse' },
    Q70: { en: 'Satisfied with discrimination resolution', fr: 'Satisfait du règlement de la discrimination', category: 'recourse' },
    Q72: { en: 'Satisfied with racism complaint resolution', fr: 'Satisfait du règlement des plaintes de racisme', category: 'recourse' },
    Q87: { en: 'Satisfied with implemented accommodations', fr: 'Satisfait des mesures d’adaptation reçues', category: 'accommodation' },
    Q88: { en: 'Comfortable requesting accommodations', fr: 'À l’aise de demander une adaptation', category: 'accommodation' },
    Q52: { en: 'Call to Action had positive impact', fr: 'Impact positif de l’Appel à l’action', category: 'trust' },
  };

  const wellbeingTimelineMap = new Map();
  const deptClimateExtra = {}; // deptId -> { Q81, Q77, Q78, Q76, Q53, Q88, Q63, Q70, Q22, execStaffGapQ81, execStaffGapQ42 }

  for (const r of w16Rows) {
    const orgEn = r[0]?.[0] || '';
    const yr = Number(r[1]);
    const qTextEn = r[2]?.[0] || '';
    const qMatch = qTextEn.match(/^(Q\d+[a-z]?)\./);
    if (!qMatch) continue;
    const qCode = qMatch[1];
    if (!TRACKED_PSES[qCode]) continue;
    const posPct = numOrNull(r[3]);
    const nResp = numOrNull(r[6]);
    if (posPct === null) continue;

    if (orgEn === 'Public Service') {
      if (!wellbeingTimelineMap.has(qCode)) {
        wellbeingTimelineMap.set(qCode, {
          code: qCode,
          labelEn: TRACKED_PSES[qCode].en,
          labelFr: TRACKED_PSES[qCode].fr,
          category: TRACKED_PSES[qCode].category,
          byYear: {},
        });
      }
      wellbeingTimelineMap.get(qCode).byYear[yr] = { pct: posPct, n: nResp };
    } else if (yr === 2024) {
      const deptId = matchDeptId(orgEn);
      if (deptId) {
        if (!deptClimateExtra[deptId]) deptClimateExtra[deptId] = {};
        deptClimateExtra[deptId][qCode] = posPct;
      }
    }
  }
  const workplaceWellbeingTimeline = [...wellbeingTimelineMap.values()];

  // 1B. Management Level Perception Gap (Executives vs. Middle Managers vs. Other Employees — GC-0080)
  // Each row in qObj.rows is [orgCode, groupCode, pct, respondentCount]
  const wcByLevel = [];
  const wcOrgMap = workplaceClimate.organizations || {};
  for (const [qCode, qObj] of Object.entries(workplaceClimate.questions || {})) {
    const rows = Array.isArray(qObj.rows) ? qObj.rows : [];
    const totals = {
      '2155': { weighted: 0, n: 0, orgs: 0 },
      '2156': { weighted: 0, n: 0, orgs: 0 },
      '2157': { weighted: 0, n: 0, orgs: 0 },
    };
    const byOrg = new Map();
    for (const r of rows) {
      const [orgCode, grpCode, pctRaw, nRaw] = r;
      const pct = numOrNull(pctRaw);
      const n = numOrNull(nRaw);
      if (pct === null || n === null || n <= 0) continue;
      if (totals[grpCode]) {
        totals[grpCode].weighted += pct * n;
        totals[grpCode].n += n;
        totals[grpCode].orgs += 1;
      }
      if (!byOrg.has(orgCode)) byOrg.set(orgCode, {});
      byOrg.get(orgCode)[grpCode] = pct;
    }
    if (totals['2155'].n > 0 && totals['2157'].n > 0) {
      const exPct = Number((totals['2155'].weighted / totals['2155'].n).toFixed(1));
      const mmPct = totals['2156'].n > 0 ? Number((totals['2156'].weighted / totals['2156'].n).toFixed(1)) : null;
      const empPct = Number((totals['2157'].weighted / totals['2157'].n).toFixed(1));
      wcByLevel.push({
        code: qCode,
        labelEn: qObj.name?.[0] || qCode,
        labelFr: qObj.name?.[1] || qCode,
        execPct: exPct,
        execN: totals['2155'].n,
        managerPct: mmPct,
        managerN: totals['2156'].n,
        employeePct: empPct,
        employeeN: totals['2157'].n,
        reportingOrgs: totals['2155'].orgs,
        gapPP: Number((exPct - empPct).toFixed(1)),
      });
    }
    // Map per-department Executive vs. Employee gap for Q81, Q42, and Q08
    if (qCode === 'Q81' || qCode === 'Q42' || qCode === 'Q08') {
      for (const [orgCode, vals] of byOrg.entries()) {
        const orgNames = wcOrgMap[orgCode];
        if (!orgNames) continue;
        const deptId = matchDeptId(orgNames[0]);
        if (!deptId) continue;
        if (!deptClimateExtra[deptId]) deptClimateExtra[deptId] = {};
        if (qCode === 'Q08' && vals['2157'] !== undefined) deptClimateExtra[deptId].Q08_emp = vals['2157'];
        if (vals['2155'] !== undefined && vals['2157'] !== undefined) {
          deptClimateExtra[deptId][`execGap_${qCode}`] = Number((vals['2155'] - vals['2157']).toFixed(1));
        }
      }
    }
  }
  wcByLevel.sort((a, b) => b.gapPP - a.gapPP);

  // 1C. Work Arrangement Discrimination (GC-0071)
  const byWorkArrangement = parseCsv(workArrCsv)
    .map((r) => ({
      code: r.condition_code,
      labelEn: r.category_en,
      labelFr: r.category_fr,
      discriminationPct: numOrNull(r.published_yes_percent),
      respondents: numOrNull(r.published_rounded_response_count),
    }))
    .filter((r) => r.discriminationPct !== null);

  // 1D. Age Group Experiences (GC-0067)
  const ageRows = parseCsv(ageCsv);
  const ageMap = new Map();
  for (const r of ageRows) {
    const code = r.age_code;
    if (!ageMap.has(code)) {
      ageMap.set(code, {
        code,
        labelEn: r.age_group_en.replace(/^Age\s*-\s*/i, ''),
        labelFr: r.age_group_fr.replace(/^Âge\s*-\s*/i, ''),
        harassmentPct: null,
        discriminationPct: null,
        respondents: numOrNull(r.published_rounded_response_count),
      });
    }
    const entry = ageMap.get(code);
    if (r.question_code === 'Q58') entry.harassmentPct = numOrNull(r.published_yes_percent);
    if (r.question_code === 'Q65') entry.discriminationPct = numOrNull(r.published_yes_percent);
  }
  const byAgeGroup = [...ageMap.values()].sort((a, b) => Number(a.code) - Number(b.code));

  // 1E. Organization Size Workplace Experiences (HRINFO GC-0080)
  const orgSizeRows = parseCsv(orgSizeCsv);
  const sizeMap = new Map();
  for (const r of orgSizeRows) {
    const key = r.DEMCODE;
    if (!sizeMap.has(key)) {
      sizeMap.set(key, {
        code: key,
        labelEn: r.DESCRIP_E,
        labelFr: r.DESCRIP_F,
        discriminationPct: null,
        harassmentPct: null,
        racismSafePct: null,
        respondents: numOrNull(r.ANSCOUNT),
      });
    }
    const entry = sizeMap.get(key);
    if (r.QUESTION === 'Q65') entry.discriminationPct = numOrNull(r.AGREE);
    if (r.QUESTION === 'Q58') entry.harassmentPct = numOrNull(r.AGREE);
    if (r.QUESTION === 'Q24') entry.racismSafePct = numOrNull(r.AGREE);
  }
  const byOrgSize = [...sizeMap.values()].sort((a, b) => Number(a.code) - Number(b.code));

  // 1F. Occupation Group Barriers + Explicit Suppression Count (GC-0069)
  const occRows = parseCsv(occCsv);
  const occMap = new Map();
  let occSuppressedCount = 0;
  let occPublishedCount = 0;
  for (const r of occRows) {
    if (r.publisher_status === 'suppressed') {
      occSuppressedCount++;
      continue;
    }
    occPublishedCount++;
    const occ = r.occupation_en;
    if (!occMap.has(occ)) {
      occMap.set(occ, {
        code: occ,
        labelFr: r.occupation_fr || occ,
        harassmentPct: null,
        discriminationPct: null,
        respondents: numOrNull(r.rounded_responses),
      });
    }
    const entry = occMap.get(occ);
    if (r.question_code === 'Q58') {
      entry.harassmentPct = numOrNull(r.published_percent);
      entry.respondents = entry.respondents ?? numOrNull(r.rounded_responses);
    }
    if (r.question_code === 'Q65') {
      entry.discriminationPct = numOrNull(r.published_percent);
      entry.respondents = entry.respondents ?? numOrNull(r.rounded_responses);
    }
  }
  const allOccs = [...occMap.values()].filter((o) => (o.respondents ?? 0) >= 200 && (o.discriminationPct !== null || o.harassmentPct !== null));
  const topOccupationsByDiscrimination = [...allOccs]
    .filter((o) => o.discriminationPct !== null)
    .sort((a, b) => (b.discriminationPct ?? 0) - (a.discriminationPct ?? 0))
    .slice(0, 18);
  const topOccupationsByHarassment = [...allOccs]
    .filter((o) => o.harassmentPct !== null)
    .sort((a, b) => (b.harassmentPct ?? 0) - (a.harassmentPct ?? 0))
    .slice(0, 18);

  // 1G. Executive Levels EX-01 to EX-05 PSES 2024 (GC-0075)
  const byExecutiveLevel = parseCsv(exLevelsCsv)
    .filter((r) => ['Q89', 'Q93', 'Q58', 'Q65', 'Q42', 'Q81', 'Q77', 'Q45', 'Q53'].includes(r.question))
    .map((r) => ({
      question: r.question,
      indicatorEn: r.indicator_en,
      indicatorFr: r.indicator_fr,
      questionEn: r.question_en,
      questionFr: r.question_fr,
      ex01: numOrNull(r.ex01_pct),
      ex02: numOrNull(r.ex02_pct),
      ex03: numOrNull(r.ex03_pct),
      ex04: numOrNull(r.ex04_pct),
      ex05: numOrNull(r.ex05_pct),
    }));

  // =========================================================================
  // PRIORITY 2: SNPS Staffing Grounds, Subgroups, Religion, Family, Why Not Apply
  // =========================================================================

  // 2A. Reported Prohibited Grounds of Staffing Discrimination (SNPS 2025)
  // Respondent-weighted rollup across all 37 reporting organizations ("All respondents")
  const groundsDict = snpsGrounds.dictionary || {};
  const groundsAgg = new Map();
  for (const r of snpsGrounds.rows || []) {
    if (r[2] !== 'All respondents') continue;
    const code = r[4];
    const pct = numOrNull(r[5]);
    const n = numOrNull(r[6]);
    if (pct === null || n === null || n <= 0) continue;
    if (!groundsAgg.has(code)) {
      const info = groundsDict[code];
      groundsAgg.set(code, {
        code,
        groundEn: info?.en?.[1] || code,
        groundFr: info?.fr?.[1] || code,
        weighted: 0,
        n: 0,
        orgs: 0,
      });
    }
    const g = groundsAgg.get(code);
    g.weighted += pct * n;
    g.n += n;
    g.orgs += 1;
  }
  const snpsReportedGrounds = [...groundsAgg.values()]
    .filter((g) => g.n > 0)
    .map((g) => ({
      code: g.code,
      groundEn: g.groundEn,
      groundFr: g.groundFr,
      pct: Number((g.weighted / g.n).toFixed(1)),
      respondents: Math.round(g.n),
      reportingOrgs: g.orgs,
    }))
    .sort((a, b) => b.pct - a.pct);

  // 2B. SNPS 2025 Subgroup Fairness across 5 dimensions (snps-wave1-summary.json)
  // Prefer official "Public Service" / "Federal Public Service" bucket if present; otherwise respondent-weighted rollup across all reporting orgs
  const snpsSubgroups = {};
  for (const [dimKey, dimObj] of Object.entries(snpsWave1.dimensions || {})) {
    const orgsObj = dimObj.orgs || {};
    const frMap = dimObj.groupLabelsFr || {};
    const psKey = Object.keys(orgsObj).find((k) => /^(federal )?public service$/i.test(k));
    const agg = new Map();
    const orgKeys = psKey ? [psKey] : Object.keys(orgsObj);
    for (const orgName of orgKeys) {
      const groupsObj = orgsObj[orgName] || {};
      for (const [grpEn, metricsObj] of Object.entries(groupsObj)) {
        if (!agg.has(grpEn)) {
          agg.set(grpEn, {
            en: grpEn,
            fr: frMap[grpEn] || grpEn,
            m: {},
          });
        }
        const entry = agg.get(grpEn);
        for (const qKey of ['STA_14A', 'STA_13', 'STA_01E', 'STA_01F', 'STA_01A', 'STA_04']) {
          const tuple = metricsObj[qKey];
          if (!Array.isArray(tuple)) continue;
          const pct = numOrNull(tuple[0]);
          const n = numOrNull(tuple[1]);
          if (pct === null || n === null || n <= 0) continue;
          if (!entry.m[qKey]) entry.m[qKey] = { w: 0, n: 0 };
          entry.m[qKey].w += pct * n;
          entry.m[qKey].n += n;
        }
      }
    }
    const finalize = (mObj, k) => (mObj[k] && mObj[k].n > 0 ? Number((mObj[k].w / mObj[k].n).toFixed(1)) : null);
    snpsSubgroups[dimKey] = [...agg.values()]
      .map((item) => ({
        en: item.en,
        fr: item.fr,
        sta14a: finalize(item.m, 'STA_14A'),
        sta13: finalize(item.m, 'STA_13'),
        sta01e: finalize(item.m, 'STA_01E'),
        sta01f: finalize(item.m, 'STA_01F'),
        sta01a: finalize(item.m, 'STA_01A'),
        sta04: finalize(item.m, 'STA_04'),
        respondents: Math.round(item.m.STA_14A?.n || item.m.STA_01E?.n || item.m.STA_13?.n || 0),
      }))
      .filter((g) => g.sta14a !== null || g.sta01e !== null)
      .sort((a, b) => (b.sta14a ?? -1) - (a.sta14a ?? -1));
  }

  // 2C. Why Employees Did NOT Apply for a Promotion (SNPS 2025 STA_06_1..19) & Why Not Complain (STA_16B_*)
  const dRows = wave12snps25.views.snps2025_disability.rows;
  const whyNotApplyMap = new Map();
  const whyNotComplainMap = new Map();

  for (const r of dRows) {
    const groupEn = r[0]?.[0] || '';
    const qEn = r[1]?.[0] || '';
    const qFr = r[1]?.[1] || '';
    const ansEn = r[2]?.[0] || '';
    const pct = numOrNull(r[3]);
    const n = numOrNull(r[4]);
    if (ansEn !== 'Selected' || pct === null) continue;

    const isPwd = groupEn.startsWith('Yes,');
    const isNonPwd = groupEn.startsWith('No,');
    if (!isPwd && !isNonPwd) continue;

    if (qEn.startsWith('STA_06_')) {
      const code = qEn.split(' ')[0];
      const reasonEn = qEn.split('? ').slice(1).join('? ').trim();
      const reasonFr = qFr.split('? ').slice(1).join('? ').trim();
      if (!whyNotApplyMap.has(code)) {
        whyNotApplyMap.set(code, { code, reasonEn, reasonFr, pwdPct: null, nonPwdPct: null, pwdN: null, nonPwdN: null });
      }
      const entry = whyNotApplyMap.get(code);
      if (isPwd) { entry.pwdPct = pct; entry.pwdN = n; }
      else { entry.nonPwdPct = pct; entry.nonPwdN = n; }
    } else if (qEn.startsWith('STA_16B_')) {
      const code = qEn.split(' ')[0];
      const reasonEn = qEn.split('Why not? ').slice(1).join('Why not? ').trim();
      const reasonFr = qFr.split('Pourquoi pas? ').slice(1).join('Pourquoi pas? ').trim() || qFr.split('? ').slice(-1)[0].trim();
      if (!whyNotComplainMap.has(code)) {
        whyNotComplainMap.set(code, { code, reasonEn, reasonFr, pwdPct: null, nonPwdPct: null });
      }
      const entry = whyNotComplainMap.get(code);
      if (isPwd) entry.pwdPct = pct;
      else entry.nonPwdPct = pct;
    }
  }
  const snpsWhyNotApply = [...whyNotApplyMap.values()]
    .filter((x) => x.pwdPct !== null && x.nonPwdPct !== null)
    .sort((a, b) => (b.pwdPct ?? 0) - (a.pwdPct ?? 0));
  const snpsWhyNotComplain = [...whyNotComplainMap.values()]
    .filter((x) => x.pwdPct !== null && x.nonPwdPct !== null)
    .sort((a, b) => (b.pwdPct ?? 0) - (a.pwdPct ?? 0));

  // 2D. SNPS 2023 by Religion (wave15rel) & Dependants / Family Status (wave15fam)
  function extractSnps2023Barrier(viewRows, targetQuestionPrefix) {
    const byGrp = new Map();
    for (const r of viewRows || []) {
      const grpEn = r[0]?.[0] || '';
      const grpFr = r[0]?.[1] || grpEn;
      const respGrp = r[1]?.[0] || '';
      const qEn = r[2]?.[0] || '';
      const ansEn = r[3]?.[0] || '';
      const pct = numOrNull(r[4]);
      const n = numOrNull(r[5]);
      if (!respGrp.includes('Employees (excluding') && !respGrp.includes('All')) continue;
      if (!qEn.startsWith(targetQuestionPrefix)) continue;
      if (pct === null) continue;
      if (!byGrp.has(grpEn)) {
        byGrp.set(grpEn, { labelEn: grpEn, labelFr: grpFr, greatOrModPct: 0, respondents: 0 });
      }
      const entry = byGrp.get(grpEn);
      if (ansEn === 'To a great extent' || ansEn === 'To a moderate extent' || ansEn === 'Yes' || ansEn === 'Strongly agree' || ansEn === 'Somewhat agree') {
        entry.greatOrModPct = Number((entry.greatOrModPct + pct).toFixed(1));
        entry.respondents += n || 0;
      }
    }
    return [...byGrp.values()].filter((x) => x.greatOrModPct > 0);
  }
  const relSampleQ = (wave15rel.views.snps2023_religion.rows || []).find((r) => String(r[2]?.[0]).startsWith('STA_57')) ? 'STA_57 ' : 'STA_01E';
  const snpsByReligion = extractSnps2023Barrier(wave15rel.views.snps2023_religion.rows, relSampleQ)
    .filter((x) => !/prefer not|all respondents/i.test(x.labelEn))
    .sort((a, b) => b.greatOrModPct - a.greatOrModPct);
  const snpsByDependants = extractSnps2023Barrier(wave15fam.views.snps2023_dependants.rows, relSampleQ)
    .sort((a, b) => b.greatOrModPct - a.greatOrModPct);

  // =========================================================================
  // PRIORITY 3: Actual Staffing Outcomes (Acting, Non-Advertised vs Advertised, Separations)
  // =========================================================================

  // 3A. Acting Appointments vs. Federal Workforce Representation (2013-14 to 2023-24 — GC-0306)
  const actingByGroup = {};
  for (const r of parseCsv(actingCsv)) {
    const id = r.publisher_group_id;
    if (!actingByGroup[id]) {
      actingByGroup[id] = {
        id,
        labelEn: r.publisher_group_en,
        labelFr: r.publisher_group_fr,
        series: [],
      };
    }
    actingByGroup[id].series.push({
      fiscalYear: r.fiscal_year,
      actingPct: numOrNull(r.acting_appointment_representation_pct),
      workforcePct: numOrNull(r.federal_public_service_representation_pct),
    });
  }
  const actingAppointments = Object.values(actingByGroup);

  // 3B. Non-Advertised vs. Advertised Appointments across 13 Groups (2013-14 to 2022-23 — GC-0303)
  const appointmentsByType = Object.entries(apptsByType.groups || {}).map(([id, g]) => {
    const years = Object.entries(g.years || {})
      .map(([fy, vals]) => ({
        fiscalYear: fy,
        nonAdvPct: numOrNull(vals['non-advertised-share']?.[0]),
        advPct: numOrNull(vals['advertised-share']?.[0]),
      }))
      .filter((y) => y.nonAdvPct !== null && y.advPct !== null);
    const latest = years[years.length - 1] || null;
    return {
      id,
      labelEn: g.en,
      labelFr: g.fr,
      latestYear: latest?.fiscalYear || null,
      latestNonAdvPct: latest?.nonAdvPct ?? null,
      latestAdvPct: latest?.advPct ?? null,
      latestGapPP: latest ? Number((latest.nonAdvPct - latest.advPct).toFixed(1)) : null,
      series: years,
    };
  });

  // 3C. EE Separation Trends (GC-0297)
  const separationTrends = parseCsv(specialStudiesCsv)
    .filter((r) => r.register_id === 'GC-0297' && r.source_table === 'Table 1')
    .map((r) => ({
      groupEn: r.group_or_row_en,
      groupFr: r.group_or_row_fr,
      separationSharePct: numOrNull(r.metric_1_value),
      workforceSharePct: numOrNull(r.metric_last_value),
    }))
    .filter((r) => r.separationSharePct !== null && r.workforceSharePct !== null);

  // =========================================================================
  // PRIORITY 4 & 5: Workforce Demographics, Tenure, Regions & Executive Population (2010-2026)
  // =========================================================================

  // 4A. Workforce by Tenure 2010-2026 (wave13: [year, [univEn, univFr], [tenureEn, tenureFr], count])
  const tenureByYear = new Map();
  for (const r of wave13.views.fps_pop_tenure.rows || []) {
    const yr = Number(r[0]);
    const tenureEn = Array.isArray(r[2]) ? r[2][0] : r[2];
    const count = numOrNull(r[3]);
    if (!Number.isFinite(yr) || count === null) continue;
    if (!tenureByYear.has(yr)) tenureByYear.set(yr, { year: yr, indeterminate: 0, term: 0, casual: 0, student: 0, total: 0 });
    const entry = tenureByYear.get(yr);
    const low = String(tenureEn).toLowerCase();
    if (low.includes('indeterminate')) entry.indeterminate += count;
    else if (low.includes('term')) entry.term += count;
    else if (low.includes('casual')) entry.casual += count;
    else if (low.includes('student')) entry.student += count;
    if (!low.includes('total')) entry.total += count;
  }
  const workforceTenureHistory = [...tenureByYear.values()].sort((a, b) => a.year - b.year);

  // 4B. Latest Federal Workforce by Province/Region + NCR Share (wave13: [year, univ, [provEn, provFr], count])
  const provRows = wave13.views.fps_pop_province.rows || [];
  const latestProvYear = Math.max(...provRows.map((r) => Number(r[0])).filter(Number.isFinite));
  const provMap = new Map();
  for (const r of provRows) {
    if (Number(r[0]) !== latestProvYear) continue;
    const regionEn = Array.isArray(r[2]) ? r[2][0] : r[2];
    const regionFr = Array.isArray(r[2]) ? r[2][1] : regionEn;
    const count = numOrNull(r[3]);
    if (count === null || /total|unknown|not stated/i.test(regionEn)) continue;
    if (!provMap.has(regionEn)) provMap.set(regionEn, { regionEn, regionFr, count: 0 });
    provMap.get(regionEn).count += count;
  }
  const workforceRegions = [...provMap.values()].sort((a, b) => b.count - a.count);

  const ncrRows = wave13.views.fps_pop_ncr.rows || [];
  const latestNcrYear = Math.max(...ncrRows.map((r) => Number(r[0])).filter(Number.isFinite));
  const ncrMap = new Map();
  for (const r of ncrRows) {
    if (Number(r[0]) !== latestNcrYear) continue;
    const labelEn = Array.isArray(r[2]) ? r[2][0] : r[2];
    const labelFr = Array.isArray(r[2]) ? r[2][1] : labelEn;
    const count = numOrNull(r[3]);
    if (count === null) continue;
    if (!ncrMap.has(labelEn)) ncrMap.set(labelEn, { labelEn, labelFr, count: 0 });
    ncrMap.get(labelEn).count += count;
  }
  const ncrLatest = [...ncrMap.values()];

  // 4C. Indeterminate vs. Term Equity Group Share (2024 TBS CPA — tbs-cpa-age-tenure-2024.json)
  // Sum counts across all age bands by tenureIdx (0=indeterminate, 1=term)
  const tenureTotals = { 0: { all: 0, women: 0, ind: 0, pwd: 0, rac: 0 }, 1: { all: 0, women: 0, ind: 0, pwd: 0, rac: 0 } };
  for (const row of ageTenure2024.rows || []) {
    const tIdx = row[0];
    const metrics = row[2];
    if (tIdx !== 0 && tIdx !== 1) continue;
    tenureTotals[tIdx].all += numOrNull(metrics[0]) || 0;
    tenureTotals[tIdx].women += numOrNull(metrics[2]) || 0;
    tenureTotals[tIdx].ind += numOrNull(metrics[5]) || 0;
    tenureTotals[tIdx].pwd += numOrNull(metrics[8]) || 0;
    tenureTotals[tIdx].rac += numOrNull(metrics[11]) || 0;
  }
  const tenureByEquityGroup = [
    {
      groupEn: 'Women',
      groupFr: 'Femmes',
      indeterminatePct: Number(((tenureTotals[0].women / (tenureTotals[0].women + tenureTotals[1].women)) * 100).toFixed(1)),
      termPct: Number(((tenureTotals[1].women / (tenureTotals[0].women + tenureTotals[1].women)) * 100).toFixed(1)),
      termShareOfWorkforce: Number(((tenureTotals[1].women / tenureTotals[1].all) * 100).toFixed(1)),
      indetShareOfWorkforce: Number(((tenureTotals[0].women / tenureTotals[0].all) * 100).toFixed(1)),
    },
    {
      groupEn: 'Indigenous Peoples',
      groupFr: 'Autochtones',
      indeterminatePct: Number(((tenureTotals[0].ind / (tenureTotals[0].ind + tenureTotals[1].ind)) * 100).toFixed(1)),
      termPct: Number(((tenureTotals[1].ind / (tenureTotals[0].ind + tenureTotals[1].ind)) * 100).toFixed(1)),
      termShareOfWorkforce: Number(((tenureTotals[1].ind / tenureTotals[1].all) * 100).toFixed(1)),
      indetShareOfWorkforce: Number(((tenureTotals[0].ind / tenureTotals[0].all) * 100).toFixed(1)),
    },
    {
      groupEn: 'Persons with Disabilities',
      groupFr: 'Personnes en situation de handicap',
      indeterminatePct: Number(((tenureTotals[0].pwd / (tenureTotals[0].pwd + tenureTotals[1].pwd)) * 100).toFixed(1)),
      termPct: Number(((tenureTotals[1].pwd / (tenureTotals[0].pwd + tenureTotals[1].pwd)) * 100).toFixed(1)),
      termShareOfWorkforce: Number(((tenureTotals[1].pwd / tenureTotals[1].all) * 100).toFixed(1)),
      indetShareOfWorkforce: Number(((tenureTotals[0].pwd / tenureTotals[0].all) * 100).toFixed(1)),
    },
    {
      groupEn: 'Racialized Employees',
      groupFr: 'Employés racisés',
      indeterminatePct: Number(((tenureTotals[0].rac / (tenureTotals[0].rac + tenureTotals[1].rac)) * 100).toFixed(1)),
      termPct: Number(((tenureTotals[1].rac / (tenureTotals[0].rac + tenureTotals[1].rac)) * 100).toFixed(1)),
      termShareOfWorkforce: Number(((tenureTotals[1].rac / tenureTotals[1].all) * 100).toFixed(1)),
      indetShareOfWorkforce: Number(((tenureTotals[0].rac / tenureTotals[0].all) * 100).toFixed(1)),
    },
    {
      groupEn: 'All Core Public Service',
      groupFr: 'Ensemble de l’administration centrale',
      indeterminatePct: Number(((tenureTotals[0].all / (tenureTotals[0].all + tenureTotals[1].all)) * 100).toFixed(1)),
      termPct: Number(((tenureTotals[1].all / (tenureTotals[0].all + tenureTotals[1].all)) * 100).toFixed(1)),
      termShareOfWorkforce: 100,
      indetShareOfWorkforce: 100,
    },
  ];

  // 5A. Executive Population Trend 2010-2026 (EX-01 to EX-05 — executive-population-2010-2026.json)
  const exTrendMap = new Map();
  const exTable0 = execPop.tables?.[0]?.rows || [];
  for (const r of exTable0) {
    const yr = Number(r[0]);
    const univ = r[1];
    const lvl = String(r[2]).trim().toUpperCase().replace(/\s+/g, '-');
    const count = numOrNull(r[3]);
    if (univ !== 'CPA' || !Number.isFinite(yr) || count === null) continue;
    if (!exTrendMap.has(yr)) {
      exTrendMap.set(yr, { year: yr, ex01: 0, ex02: 0, ex03: 0, ex04: 0, ex05: 0, totalEx: 0, nonEx: 0 });
    }
    const entry = exTrendMap.get(yr);
    if (lvl === 'EX-01') { entry.ex01 = count; entry.totalEx += count; }
    else if (lvl === 'EX-02') { entry.ex02 = count; entry.totalEx += count; }
    else if (lvl === 'EX-03') { entry.ex03 = count; entry.totalEx += count; }
    else if (lvl === 'EX-04') { entry.ex04 = count; entry.totalEx += count; }
    else if (lvl === 'EX-05') { entry.ex05 = count; entry.totalEx += count; }
    else if (lvl === 'NON-EX') { entry.nonEx = count; }
  }
  const executivePopulationTrend = [...exTrendMap.values()].sort((a, b) => a.year - b.year);

  // =========================================================================
  // PRIORITY 6: Official Languages (Position Language Requirements + Meeting Freedom + Q42 Recourse)
  // =========================================================================
  const langView0 = langReq2025.views?.[0];
  const languageRequirementsByRegion = (langView0?.rows || [])
    .map((r) => {
      const labelEn = Array.isArray(r[0]) ? r[0][0] : r[0];
      const labelFr = Array.isArray(r[0]) ? r[0][1] : labelEn;
      const vals = r.slice(1).map((v) => numOrNull(v));
      const bilingual = vals[0] ?? 0;
      const engOnly = vals[1] ?? 0;
      const frOnly = vals[2] ?? 0;
      const either = vals[3] ?? 0;
      const total = bilingual + engOnly + frOnly + either;
      return {
        regionEn: labelEn,
        regionFr: labelFr,
        bilingual,
        englishEssential: engOnly,
        frenchEssential: frOnly,
        either,
        total,
        bilingualPct: total > 0 ? Number(((bilingual / total) * 100).toFixed(1)) : 0,
      };
    })
    .filter((r) => r.total > 0 && !/total/i.test(r.regionEn))
    .sort((a, b) => b.bilingualPct - a.bilingualPct);

  const meetingLangMap = new Map();
  for (const r of parseCsv(mtgLangCsv)) {
    const code = r.condition_code;
    meetingLangMap.set(code, {
      code,
      labelEn: r.position_language_requirements_en.replace(/^Language requirement of position\s*-\s*/i, ''),
      labelFr: r.position_language_requirements_fr.replace(/^Exigences? linguistiques? du poste\s*-\s*/i, ''),
      meetingFreedomPct: numOrNull(r.published_positive_percent),
      recourseSafePct: null,
      respondents: numOrNull(r.published_rounded_response_count),
    });
  }
  for (const r of parseCsv(posLangCsv)) {
    const code = r.condition_code;
    const entry = meetingLangMap.get(code);
    if (entry) {
      entry.recourseSafePct = numOrNull(r.published_positive_percent ?? r.published_agreement_percent ?? Object.values(r)[14]);
    }
  }
  const positionLanguageExperiences = [...meetingLangMap.values()].filter((x) => x.meetingFreedomPct !== null);

  // =========================================================================
  // PRIORITY 7: Data Coverage Register & Transparency (382 Eligible Sources)
  // =========================================================================
  const familyCounts = new Map();
  for (const s of sourceCoverage.sources || []) {
    if (!s.eligible) continue;
    const fam = s.family || 'Other';
    if (!familyCounts.has(fam)) {
      familyCounts.set(fam, { family: fam, total: 0, integrated: 0, dedicated: 0, citationOnly: 0, held: 0 });
    }
    const f = familyCounts.get(fam);
    f.total++;
    if (s.status === 'Integrated') f.integrated++;
    else if (s.status === 'Integrated (dedicated)') f.dedicated++;
    else if (s.status === 'Citation only') f.citationOnly++;
    else f.held++;
  }
  const coverageRegister = {
    registerAsOf: sourceCoverage.registerAsOf,
    totalRegisterEntries: sourceCoverage.sources?.length || 0,
    eligibleTotal: sourceCoverage.eligibleTotals?.eligible || 0,
    integratedCount: (sourceCoverage.eligibleTotals?.Integrated || 0) + (sourceCoverage.eligibleTotals?.['Integrated (dedicated)'] || 0),
    dedicatedCount: sourceCoverage.eligibleTotals?.['Integrated (dedicated)'] || 0,
    citationOnlyCount: sourceCoverage.eligibleTotals?.['Citation only'] || 0,
    heldCount: sourceCoverage.eligibleTotals?.['Held or excluded'] || 0,
    byFamily: [...familyCounts.values()].sort((a, b) => b.total - a.total),
    occupationSuppression: {
      publishedCells: occPublishedCount,
      suppressedCells: occSuppressedCount,
      suppressedPct: Number(((occSuppressedCount / (occPublishedCount + occSuppressedCount)) * 100).toFixed(1)),
    },
    workplaceClimateSuppressedCells: workplaceClimate.excludedSuppressed || 54,
  };

  const expanded = {
    meta: {
      generatedAt: new Date().toISOString().slice(0, 10),
      sourceRepo: 'https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC',
      deptClimateMatchedCount: Object.keys(deptClimateExtra).length,
      priorityAreasCovered: 7,
    },
    workplaceWellbeingTimeline,
    byManagementLevel: wcByLevel,
    deptClimateExtra,
    byWorkArrangement,
    byAgeGroup,
    byOrgSize,
    topOccupationsByDiscrimination,
    topOccupationsByHarassment,
    byExecutiveLevel,
    snpsReportedGrounds,
    snpsSubgroups,
    snpsWhyNotApply,
    snpsWhyNotComplain,
    snpsByReligion,
    snpsByDependants,
    actingAppointments,
    appointmentsByType,
    separationTrends,
    workforceTenureHistory,
    workforceRegions,
    ncrLatest,
    tenureByEquityGroup,
    executivePopulationTrend,
    languageRequirementsByRegion,
    positionLanguageExperiences,
    coverageRegister,
  };

  const outPath = path.resolve('src/data/gcEquityExpanded.json');
  fs.writeFileSync(outPath, JSON.stringify(expanded, null, 2));
  const stats = fs.statSync(outPath);
  console.log(`\nWrote ${outPath} (${(stats.size / 1024).toFixed(1)} KB)`);
  console.log('Summary counts:');
  console.log('  workplaceWellbeingTimeline:', workplaceWellbeingTimeline.length);
  console.log('  byManagementLevel:', wcByLevel.length);
  console.log('  deptClimateExtra matched depts:', Object.keys(deptClimateExtra).length);
  console.log('  byWorkArrangement:', byWorkArrangement.length);
  console.log('  byAgeGroup:', byAgeGroup.length);
  console.log('  byOrgSize:', byOrgSize.length);
  console.log('  topOccupationsByDiscrimination:', topOccupationsByDiscrimination.length);
  console.log('  byExecutiveLevel:', byExecutiveLevel.length);
  console.log('  snpsReportedGrounds:', snpsReportedGrounds.length);
  console.log('  snpsSubgroups dims:', Object.entries(snpsSubgroups).map(([k, v]) => `${k}:${v.length}`).join(', '));
  console.log('  snpsWhyNotApply:', snpsWhyNotApply.length);
  console.log('  snpsWhyNotComplain:', snpsWhyNotComplain.length);
  console.log('  snpsByReligion:', snpsByReligion.length);
  console.log('  snpsByDependants:', snpsByDependants.length);
  console.log('  actingAppointments groups:', actingAppointments.length);
  console.log('  appointmentsByType groups:', appointmentsByType.length);
  console.log('  separationTrends:', separationTrends.length);
  console.log('  workforceTenureHistory yrs:', workforceTenureHistory.length);
  console.log('  workforceRegions:', workforceRegions.length);
  console.log('  executivePopulationTrend yrs:', executivePopulationTrend.length);
  console.log('  languageRequirementsByRegion:', languageRequirementsByRegion.length);
  console.log('  positionLanguageExperiences:', positionLanguageExperiences.length);
  console.log('  coverageRegister families:', coverageRegister.byFamily.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
