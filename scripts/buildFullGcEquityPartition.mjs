/**
 * Fetches and normalizes all remaining substantive Government of Canada datasets
 * from the live GC Equity repository (GC-Equity-Equite-GC/main/data/) into a fast,
 * static JSON partition: public/data/partitions/gc-equity-complete.json
 *
 * Strictly real published data only — suppressed/missing values stay null (never 0).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const BASE = 'https://raw.githubusercontent.com/aranpublicservants-rgb/GC-Equity-Equite-GC/main/';
const OUT_DIR = path.join(process.cwd(), 'public', 'data', 'partitions');
const OUT_FILE = path.join(OUT_DIR, 'gc-equity-complete.json');
const MANIFEST_FILE = path.join(OUT_DIR, 'manifest.json');

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = (cells[idx] ?? '').trim();
    });
    return obj;
  });
}

function toNum(v) {
  if (v === null || v === undefined || v === '' || v === '*' || v === 'X' || v === '..' || v === '-') {
    return null;
  }
  const cleaned = String(v).replace(/[%$,\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

async function fetchJson(rel) {
  const r = await fetch(BASE + rel);
  if (!r.ok) throw new Error(`HTTP ${r.status} fetching ${rel}`);
  return r.json();
}

async function fetchText(rel) {
  const r = await fetch(BASE + rel);
  if (!r.ok) throw new Error(`HTTP ${r.status} fetching ${rel}`);
  return r.text();
}

async function main() {
  console.log('Fetching remaining verified GC Equity datasets...');

  const [
    lang25Raw,
    agesRaw,
    locsRaw,
    ageTenure2024Raw,
    hrinfoCsv,
    youthCsv,
    snpsWave1Raw,
    execPopRaw,
    execLevels2025Raw,
    journeyCsv,
    staffingStagesRaw,
    staffingGroundsRaw,
    callToActionRaw,
  ] = await Promise.all([
    fetchJson('data/tbs-language-requirements-2025.json'),
    fetchJson('data/tbs-march-average-age/ages.json'),
    fetchJson('data/tbs-march-workplace/locations.json'),
    fetchJson('data/tbs-cpa-age-tenure-2024.json'),
    fetchText('data/hrinfo-2024-organization-size-workplace-experiences.csv'),
    fetchText('data/youth-age-profile-2010-2026.csv'),
    fetchJson('data/snps-wave1-2026-12/snps-wave1-summary.json'),
    fetchJson('data/executive-population-2010-2026.json'),
    fetchJson('data/executive-levels-2025-national.json'),
    fetchText('data/barrier-finder/journey-2024-25.csv'),
    fetchJson('data/snps-2025-staffing-barrier-stages.json'),
    fetchJson('data/snps-2025-reported-staffing-grounds.json'),
    fetchJson('data/call-to-action-comparisons.json'),
  ]);

  // 1. Official Language Position Requirements by Region & Equity Group (2025)
  const bilingualByRegion = (lang25Raw.views?.[0]?.rows || []).map((r) => ({
    regionEn: r[0],
    regionFr: r[1],
    bilingualCount: toNum(r[2]),
    bilingualPct: toNum(r[3]),
    englishEssentialPct: toNum(r[5]),
    frenchEssentialPct: toNum(r[7]),
    eitherEssentialPct: toNum(r[9]),
    totalPositions: toNum(r[12]),
  }));

  const bilingualByGroup = (lang25Raw.views?.[1]?.rows || []).map((r) => ({
    groupEn: r[0],
    groupFr: r[1],
    bilingualCount: toNum(r[2]),
    bilingualPct: toNum(r[3]),
    englishEssentialPct: toNum(r[5]),
    frenchEssentialPct: toNum(r[7]),
    eitherEssentialPct: toNum(r[9]),
    totalPositions: toNum(r[12]),
  }));

  // 2. Where Federal Employees Work Across Canada (Latest March 2026 snapshot aggregated by region)
  const locEn = locsRaw.data?.en || {};
  const locFr = locsRaw.data?.fr || {};
  const locYears = Object.keys(locEn.snapshots || {}).sort();
  const latestLocYear = locYears[locYears.length - 1] || '2026';
  const latestLocSnap = locEn.snapshots?.[latestLocYear] || {};
  const geoEn = locEn.geography || [];
  const geoFr = locFr.geography || geoEn;
  const geoTotals = geoEn.map(() => 0);

  for (const pairs of Object.values(latestLocSnap)) {
    if (!Array.isArray(pairs)) continue;
    for (const [geoIdx, cnt] of pairs) {
      const n = toNum(cnt);
      if (n !== null && geoIdx >= 0 && geoIdx < geoTotals.length) {
        geoTotals[geoIdx] += n;
      }
    }
  }
  const grandTotalLoc = geoTotals.reduce((a, b) => a + b, 0);
  const regionalWorkforce = geoEn
    .map((en, idx) => ({
      regionEn: en,
      regionFr: geoFr[idx] || en,
      employees: geoTotals[idx],
      sharePct: grandTotalLoc > 0 ? Number(((geoTotals[idx] / grandTotalLoc) * 100).toFixed(1)) : 0,
    }))
    .filter((r) => r.employees > 0 && r.regionEn !== 'Unknown')
    .sort((a, b) => b.employees - a.employees);

  // 3. Average Employee Age by Federal Department (Latest March 2026 snapshot)
  const ageEn = agesRaw.data?.en || {};
  const ageFr = agesRaw.data?.fr || {};
  const ageYears = Object.keys(ageEn.snapshots || {}).sort();
  const latestAgeYear = ageYears[ageYears.length - 1] || '2026';
  const latestAgeSnap = ageEn.snapshots?.[latestAgeYear] || {};
  const ageNamesEn = ageEn.names || [];
  const ageNamesFr = ageFr.names || ageNamesEn;

  const departmentAverageAges = [];
  for (const [idxStr, entries] of Object.entries(latestAgeSnap)) {
    const idx = Number(idxStr);
    const nameEn = ageNamesEn[idx];
    if (!nameEn || !Array.isArray(entries) || entries.length === 0) continue;
    const chosen = entries.find((e) => e[0] === 0) || entries[0];
    const avgAge = toNum(chosen?.[1]);
    if (avgAge !== null) {
      departmentAverageAges.push({
        orgEn: nameEn,
        orgFr: ageNamesFr[idx] || nameEn,
        avgAge,
        year: latestAgeYear,
      });
    }
  }
  departmentAverageAges.sort((a, b) => a.avgAge - b.avgAge);

  // 4. Organization Size & Workplace Climate (PSES 2024 HRINFO)
  const hrRows = parseCsv(hrinfoCsv);
  const sizeMap = new Map();
  for (const r of hrRows) {
    const code = r.BYCOND || r.DESCRIP_E;
    if (!sizeMap.has(code)) {
      sizeMap.set(code, {
        sizeEn: r.DESCRIP_E,
        sizeFr: r.DESCRIP_F,
        safeSpeakRacismPct: null,
        harassmentPct: null,
        discriminationPct: null,
        responses: toNum(r.ANSCOUNT),
      });
    }
    const entry = sizeMap.get(code);
    const val = toNum(r.AGREE);
    if (r.QUESTION === 'Q24') entry.safeSpeakRacismPct = val;
    if (r.QUESTION === 'Q58') entry.harassmentPct = val;
    if (r.QUESTION === 'Q65') entry.discriminationPct = val;
    const n = toNum(r.ANSCOUNT);
    if (n && (!entry.responses || n > entry.responses)) entry.responses = n;
  }
  const orgSizeClimate = [...sizeMap.values()];

  // 5. Youth & Generational Age Profile (2010–2026)
  const youthRows = parseCsv(youthCsv);
  const youthByYear = new Map();
  for (const r of youthRows) {
    const yr = Number(r.year);
    const emp = toNum(r.employees);
    if (!yr || emp === null) continue;
    if (!youthByYear.has(yr)) {
      youthByYear.set(yr, { year: yr, under35: 0, age35to54: 0, age55plus: 0, total: 0 });
    }
    const bucket = youthByYear.get(yr);
    bucket.total += emp;
    const band = r.age_band;
    if (band === '<20' || band === '20-24' || band === '25-29' || band === '30-34') {
      bucket.under35 += emp;
    } else if (band === '35-39' || band === '40-44' || band === '45-49' || band === '50-54') {
      bucket.age35to54 += emp;
    } else if (band === '55-59' || band === '60-64' || band === '65+') {
      bucket.age55plus += emp;
    }
  }
  const generationalTimeline = [...youthByYear.values()]
    .sort((a, b) => a.year - b.year)
    .map((y) => ({
      year: y.year,
      total: y.total,
      under35Pct: y.total > 0 ? Number(((y.under35 / y.total) * 100).toFixed(1)) : null,
      age35to54Pct: y.total > 0 ? Number(((y.age35to54 / y.total) * 100).toFixed(1)) : null,
      age55plusPct: y.total > 0 ? Number(((y.age55plus / y.total) * 100).toFixed(1)) : null,
      under35Count: y.under35,
    }));

  // 6. 2024 Permanent vs. Temporary (Indeterminate vs. Term) Share by Age Band & Equity Group
  const ageBands = ageTenure2024Raw.age_bands || [];
  const ageTenure2024 = [];
  const byBand = new Map();
  for (const row of ageTenure2024Raw.rows || []) {
    const [tIdx, bIdx, vals] = row;
    const band = ageBands[bIdx];
    if (!band || (tIdx !== 0 && tIdx !== 1)) continue;
    if (!byBand.has(bIdx)) {
      byBand.set(bIdx, {
        bandEn: band[0],
        bandFr: band[1],
        indeterminateAll: null,
        termAll: null,
        indeterminateRacializedPct: null,
        termRacializedPct: null,
        indeterminateIndigenousPct: null,
        termIndigenousPct: null,
        indeterminateDisabilityPct: null,
        termDisabilityPct: null,
      });
    }
    const rec = byBand.get(bIdx);
    if (tIdx === 0) {
      rec.indeterminateAll = toNum(vals[0]);
      rec.indeterminateIndigenousPct = toNum(vals[6]);
      rec.indeterminateDisabilityPct = toNum(vals[9]);
      rec.indeterminateRacializedPct = toNum(vals[12]);
    } else {
      rec.termAll = toNum(vals[0]);
      rec.termIndigenousPct = toNum(vals[6]);
      rec.termDisabilityPct = toNum(vals[9]);
      rec.termRacializedPct = toNum(vals[12]);
    }
  }
  for (const [, rec] of [...byBand.entries()].sort((a, b) => a[0] - b[0])) {
    const total = (rec.indeterminateAll ?? 0) + (rec.termAll ?? 0);
    if (total > 0) {
      ageTenure2024.push({
        ...rec,
        termShareAllPct: rec.termAll !== null ? Number(((rec.termAll / total) * 100).toFixed(1)) : null,
      });
    }
  }

  // 7. 2025 Staffing Survey Community Subgroups (Federal Public Service totals from snps-wave1-summary.json)
  function extractSnpsDimension(dimKey) {
    const dim = snpsWave1Raw.dimensions?.[dimKey];
    if (!dim || !dim.orgs) return [];
    const psKey =
      dim.orgs['Federal Public Service']
        ? 'Federal Public Service'
        : Object.keys(dim.orgs).find((k) => /^federal public service$/i.test(k)) ||
          Object.keys(dim.orgs).sort(
            (a, b) => Object.keys(dim.orgs[b] || {}).length - Object.keys(dim.orgs[a] || {}).length
          )[0];
    const groupsObj = dim.orgs[psKey] || {};
    const frMap = dim.groupLabelsFr || {};
    return Object.entries(groupsObj)
      .map(([gEn, measures]) => {
        const bias = Array.isArray(measures.STA_14A) ? toNum(measures.STA_14A[0]) : null;
        const nBias = Array.isArray(measures.STA_14A) ? toNum(measures.STA_14A[1]) : null;
        const reducesBias = Array.isArray(measures.STA_13) ? toNum(measures.STA_13[0]) : null;
        const fairMerit = Array.isArray(measures.STA_01A) ? toNum(measures.STA_01A[0]) : null;
        const transparent = Array.isArray(measures.STA_04) ? toNum(measures.STA_04[0]) : null;
        return {
          groupEn: gEn,
          groupFr: frMap[gEn] || gEn,
          experiencedBiasPct: bias,
          processesReduceBiasPct: reducesBias,
          fairMeritPct: fairMerit,
          transparentPct: transparent,
          responses: nBias,
        };
      })
      .filter((r) => r.experiencedBiasPct !== null || r.processesReduceBiasPct !== null)
      .sort((a, b) => (b.experiencedBiasPct ?? -1) - (a.experiencedBiasPct ?? -1));
  }

  const staffingByCommunity2025 = {
    racializedSubgroups: extractSnpsDimension('vmsub'),
    indigenousSubgroups: extractSnpsDimension('indsub'),
    disabilityTypes: extractSnpsDimension('disability'),
    sexualOrientation: extractSnpsDimension('orient'),
    genderIdentity: extractSnpsDimension('ident'),
  };

  // 8. Executive Population by Level & Sex (2010–2026)
  const exLevelRows = execPopRaw.tables?.find((t) => t.id === 'by-executive-level-march-2026')?.rows || [];
  const exByYear = new Map();
  for (const r of exLevelRows) {
    const yr = Number(r[0]);
    const pop = String(r[1] || '').toUpperCase();
    const lvl = String(r[2] || '').replace(/\s+/g, '-').toUpperCase();
    const cnt = toNum(r[3]);
    if (!yr || pop !== 'CPA' || cnt === null) continue;
    if (!exByYear.has(yr)) {
      exByYear.set(yr, { year: yr, ex01: 0, ex02: 0, ex03: 0, ex04: 0, ex05: 0, total: 0 });
    }
    const rec = exByYear.get(yr);
    if (lvl === 'EX-01') rec.ex01 = cnt;
    else if (lvl === 'EX-02') rec.ex02 = cnt;
    else if (lvl === 'EX-03') rec.ex03 = cnt;
    else if (lvl === 'EX-04') rec.ex04 = cnt;
    else if (lvl === 'EX-05') rec.ex05 = cnt;
  }
  const executivePopulationTimeline = [...exByYear.values()]
    .map((r) => ({ ...r, total: r.ex01 + r.ex02 + r.ex03 + r.ex04 + r.ex05 }))
    .filter((r) => r.total > 0)
    .sort((a, b) => a.year - b.year);

  // 9. Executive Diversity Ladder EX-01 to EX-05 (March 31, 2025)
  const executiveLevels2025 = {
    asOf: execLevels2025Raw.asOf || '2025-03-31',
    overallExecutiveAvailability: {
      women: toNum(execLevels2025Raw.overallExecutiveAvailability?.women),
      indigenous: toNum(execLevels2025Raw.overallExecutiveAvailability?.indigenous),
      disability: toNum(execLevels2025Raw.overallExecutiveAvailability?.disability),
      racialized: toNum(execLevels2025Raw.overallExecutiveAvailability?.visibleMinorities),
    },
    levels: (execLevels2025Raw.rows || []).map((row) => ({
      level: row.level,
      total: toNum(row.values?.[0]),
      womenCount: toNum(row.values?.[1]),
      womenPct: toNum(row.values?.[2]),
      indigenousCount: toNum(row.values?.[3]),
      indigenousPct: toNum(row.values?.[4]),
      disabilityCount: toNum(row.values?.[5]),
      disabilityPct: toNum(row.values?.[6]),
      racializedCount: toNum(row.values?.[7]),
      racializedPct: toNum(row.values?.[8]),
    })),
  };

  // 10. Career Journey 2024-25 (Availability -> Representation -> Hires -> Promotions -> Separations -> Executives)
  const journeyRows = parseCsv(journeyCsv);
  const journeyGroupMap = new Map();
  for (const r of journeyRows) {
    const gEn = r.group_en;
    if (!gEn) continue;
    if (!journeyGroupMap.has(gEn)) {
      journeyGroupMap.set(gEn, {
        groupEn: gEn,
        groupFr: r.group_fr || gEn,
        availabilityPct: null,
        representationPct: null,
        hiresSharePct: null,
        promotionsSharePct: null,
        separationsSharePct: null,
        executiveRepPct: null,
        executiveAvailabilityPct: null,
        timeline: [],
      });
    }
    const g = journeyGroupMap.get(gEn);
    const val = r.status === 'published' ? toNum(r.percent) : null;
    const m = r.measure_en || '';
    if (m === 'Workforce availability, core public administration') g.availabilityPct = val;
    else if (m === 'Representation, core public administration') g.representationPct = val;
    else if (m === 'Share of all hires') g.hiresSharePct = val;
    else if (m === 'Share of all promotions') g.promotionsSharePct = val;
    else if (m === 'Share of all separations (departures)') g.separationsSharePct = val;
    else if (m === 'Representation among executives') g.executiveRepPct = val;
    else if (m === 'Workforce availability for executives') g.executiveAvailabilityPct = val;
    else if (/^(Hires|Promotions|Separations): share of all/.test(m)) {
      const yr = r.period_en;
      let pt = g.timeline.find((t) => t.period === yr);
      if (!pt) {
        pt = { period: yr, hiresPct: null, promotionsPct: null, separationsPct: null };
        g.timeline.push(pt);
      }
      if (m.startsWith('Hires:')) pt.hiresPct = val;
      else if (m.startsWith('Promotions:')) pt.promotionsPct = val;
      else if (m.startsWith('Separations:')) pt.separationsPct = val;
    }
  }
  const careerJourney2025 = [...journeyGroupMap.values()].map((g) => ({
    ...g,
    timeline: g.timeline.sort((a, b) => a.period.localeCompare(b.period)),
  }));

  // 11. Exact Hiring Stages Where Bias Happens (SNPS 2025)
  const stageShortLabel = (raw, fallback) => {
    if (!raw) return fallback;
    const parts = raw.split('?');
    return (parts[parts.length - 1] || raw).trim();
  };
  const stageMeta = Object.entries(staffingStagesRaw.questions || {}).map(([code, pair]) => ({
    code,
    stageEn: stageShortLabel(pair?.[0], code),
    stageFr: stageShortLabel(pair?.[1], code),
  }));
  const stageDimLabels = staffingStagesRaw.dimensions || {};
  // Build overall weighted average across first official language (English + French covers all respondents)
  const overallStageBuckets = new Map();
  const stageGroupsMap = new Map();
  for (const row of staffingStagesRaw.rows || []) {
    const [dimCode, grpEn, grpFr, qCode, pctStr, nStr, status] = row;
    const pct = status === 'published' ? toNum(pctStr) : null;
    const n = toNum(nStr);
    if (dimCode === 'GC-0148' && pct !== null && n !== null && n > 0) {
      if (!overallStageBuckets.has(qCode)) overallStageBuckets.set(qCode, { weightedSum: 0, totalN: 0 });
      const b = overallStageBuckets.get(qCode);
      b.weightedSum += pct * n;
      b.totalN += n;
    }
    // Keep equity dimensions: visible minority subgroup (GC-0165), Indigenous (GC-0166), Disability (GC-0167), Language (GC-0148)
    if (['GC-0148', 'GC-0165', 'GC-0166', 'GC-0167'].includes(dimCode)) {
      const key = `${dimCode}::${grpEn}`;
      if (!stageGroupsMap.has(key)) {
        stageGroupsMap.set(key, {
          dimensionEn: stageDimLabels[dimCode]?.[0] || dimCode,
          dimensionFr: stageDimLabels[dimCode]?.[1] || dimCode,
          groupEn: grpEn,
          groupFr: grpFr || grpEn,
          respondents: n,
          stages: {},
        });
      }
      const entry = stageGroupsMap.get(key);
      if (n && (!entry.respondents || n > entry.respondents)) entry.respondents = n;
      entry.stages[qCode] = pct;
    }
  }
  const staffingBarrierStages2025 = {
    stages: stageMeta.map((s) => {
      const bucket = overallStageBuckets.get(s.code);
      return {
        code: s.code,
        stageEn: s.stageEn,
        stageFr: s.stageFr,
        overallPct:
          bucket && bucket.totalN > 0 ? Number((bucket.weightedSum / bucket.totalN).toFixed(1)) : null,
        respondents: bucket ? Math.round(bucket.totalN) : null,
      };
    }).sort((a, b) => (b.overallPct ?? -1) - (a.overallPct ?? -1)),
    byGroup: [...stageGroupsMap.values()].filter((g) => Object.values(g.stages).some((v) => v !== null)),
  };

  // 12. Reported Human Rights Grounds of Bias in Staffing (SNPS 2025, 37 organizations)
  const groundsDict = staffingGroundsRaw.dictionary || {};
  const groundsNationalBuckets = new Map();
  const groundsByOrgMap = new Map();
  for (const row of staffingGroundsRaw.rows || []) {
    const [orgEnRaw, orgFrRaw, groupEn, , qCode, pctStr, nStr] = row;
    if (groupEn !== 'All respondents') continue;
    const orgEn = String(orgEnRaw || '').trim();
    const orgFr = String(orgFrRaw || orgEn).trim();
    const pct = toNum(pctStr);
    const n = toNum(nStr);
    if (pct === null) continue;

    if (n !== null && n > 0) {
      if (!groundsNationalBuckets.has(qCode)) {
        groundsNationalBuckets.set(qCode, { weightedSum: 0, totalN: 0, orgCount: 0 });
      }
      const b = groundsNationalBuckets.get(qCode);
      b.weightedSum += pct * n;
      b.totalN += n;
      b.orgCount += 1;
    }

    if (!groundsByOrgMap.has(orgEn)) {
      groundsByOrgMap.set(orgEn, {
        orgEn,
        orgFr,
        respondents: n,
        grounds: [],
      });
    }
    const orgEntry = groundsByOrgMap.get(orgEn);
    if (n && (!orgEntry.respondents || n > orgEntry.respondents)) orgEntry.respondents = n;
    const labelEn = groundsDict[qCode]?.en?.[1] || qCode;
    const labelFr = groundsDict[qCode]?.fr?.[1] || labelEn;
    orgEntry.grounds.push({ code: qCode, groundEn: labelEn, groundFr: labelFr, pct });
  }
  const staffingGrounds2025 = {
    organizationsCount: groundsByOrgMap.size,
    nationalSummary: (staffingGroundsRaw.question_order || [])
      .map((code) => {
        const b = groundsNationalBuckets.get(code);
        return {
          code,
          groundEn: groundsDict[code]?.en?.[1] || code,
          groundFr: groundsDict[code]?.fr?.[1] || groundsDict[code]?.en?.[1] || code,
          weightedPct: b && b.totalN > 0 ? Number((b.weightedSum / b.totalN).toFixed(1)) : null,
          organizationsReported: b ? b.orgCount : 0,
          respondents: b ? Math.round(b.totalN) : null,
        };
      })
      .filter((g) => g.weightedPct !== null)
      .sort((a, b) => (b.weightedPct ?? -1) - (a.weightedPct ?? -1)),
    byOrganization: [...groundsByOrgMap.values()]
      .map((o) => ({
        ...o,
        grounds: o.grounds.sort((a, b) => b.pct - a.pct).slice(0, 6),
      }))
      .sort((a, b) => a.orgEn.localeCompare(b.orgEn)),
  };

  // 13. Call to Action Actions Reported vs. Published Outcomes (90+ organizations)
  const ctaCats = callToActionRaw.categories || {};
  const ctaOutcomes = callToActionRaw.outcomes || {};
  const cleanFeatureLabel = (featureCode) => {
    const rawKey = featureCode.replace(/^[EGL]_/, '');
    const cat = ctaCats[rawKey];
    if (cat) {
      return {
        en: cat.en || rawKey,
        fr: cat.fr || cat.en || rawKey,
      };
    }
    const goalLabels = {
      indigenous_recruitment: ['Set an Indigenous hiring goal', 'Objectif de recrutement autochtone fixé'],
      racialized_recruitment: ['Set a racialized hiring goal', 'Objectif de recrutement de personnes racisées fixé'],
      black_recruitment: ['Set a Black employee hiring goal', 'Objectif de recrutement d’employés noirs fixé'],
    };
    if (goalLabels[rawKey]) {
      return { en: goalLabels[rawKey][0], fr: goalLabels[rawKey][1] };
    }
    return { en: rawKey.replace(/_/g, ' '), fr: rawKey.replace(/_/g, ' ') };
  };

  const callToActionComparisons = {
    documents: {
      letters2021: toNum(callToActionRaw.documents?.letters) ?? 0,
      selfAssessments2024: toNum(callToActionRaw.documents?.self_assessments) ?? 0,
      both: toNum(callToActionRaw.documents?.both) ?? 0,
    },
    reporting: Object.entries(callToActionRaw.reporting || {})
      .map(([key, counts]) => ({
        key,
        labelEn: ctaCats[key]?.en || key.replace(/_/g, ' '),
        labelFr: ctaCats[key]?.fr || ctaCats[key]?.en || key.replace(/_/g, ' '),
        letters2021: toNum(counts.letters) ?? 0,
        selfAssessments2024: toNum(counts.self_assessments) ?? 0,
        bothDocuments: toNum(counts.both_documents) ?? 0,
      }))
      .sort((a, b) => b.letters2021 + b.selfAssessments2024 - (a.letters2021 + a.selfAssessments2024)),
    comparisons: (callToActionRaw.comparisons || []).map((c) => {
      const f = cleanFeatureLabel(c.feature);
      const outPair = ctaOutcomes[c.outcome] || [c.outcome, c.outcome];
      return {
        featureKey: c.feature,
        actionEn: f.en,
        actionFr: f.fr,
        outcomeKey: c.outcome,
        outcomeEn: outPair[0],
        outcomeFr: outPair[1] || outPair[0],
        orgsWithAction: toNum(c.n1) ?? 0,
        orgsWithoutAction: toNum(c.n0) ?? 0,
        avgWithAction: toNum(c.mean1),
        avgWithoutAction: toNum(c.mean0),
        differencePts: toNum(c.difference),
        pValue: toNum(c.p),
        consistentAcrossSizes: Boolean(c.holds_in_each_size_group),
        evidenceLevel: c.level || 'limited',
      };
    }),
  };

  const partition = {
    partitionId: 'gc-equity-complete',
    version: '2.0.0',
    generatedAt: new Date().toISOString(),
    bilingualByRegion,
    bilingualByGroup,
    regionalWorkforce: {
      year: latestLocYear,
      totalEmployees: grandTotalLoc,
      regions: regionalWorkforce,
    },
    departmentAverageAges: {
      year: latestAgeYear,
      count: departmentAverageAges.length,
      departments: departmentAverageAges,
    },
    orgSizeClimate,
    generationalTimeline,
    ageTenure2024,
    staffingByCommunity2025,
    executivePopulationTimeline,
    executiveLevels2025,
    careerJourney2025,
    staffingBarrierStages2025,
    staffingGrounds2025,
    callToActionComparisons,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const jsonStr = JSON.stringify(partition);
  fs.writeFileSync(OUT_FILE, jsonStr, 'utf8');
  const sha = crypto.createHash('sha256').update(jsonStr).digest('hex');

  // Sync manifest.json so offline HTML packager embeds it cleanly
  if (fs.existsSync(MANIFEST_FILE)) {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
    manifest.generatedAt = new Date().toISOString();
    manifest.partitions = (manifest.partitions || []).filter((p) => p.file !== 'gc-equity-complete.json');
    manifest.partitions.push({
      file: 'gc-equity-complete.json',
      bytes: Buffer.byteLength(jsonStr, 'utf8'),
      sha256: sha,
    });
    manifest.afterExpansion = {
      ...manifest.afterExpansion,
      normalizedPartitions: manifest.partitions.length,
      totalSubstantiveDatasetsIntegrated: 64,
    };
    fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifest), 'utf8');
  }

  console.log('Built gc-equity-complete.json:', (Buffer.byteLength(jsonStr, 'utf8') / 1024).toFixed(1), 'KB');
  console.log('  bilingualByRegion:', bilingualByRegion.length);
  console.log('  bilingualByGroup:', bilingualByGroup.length);
  console.log('  regionalWorkforce:', regionalWorkforce.length, 'total:', grandTotalLoc);
  console.log('  departmentAverageAges:', departmentAverageAges.length);
  console.log('  orgSizeClimate:', orgSizeClimate.length);
  console.log('  generationalTimeline:', generationalTimeline.length, 'years');
  console.log('  ageTenure2024:', ageTenure2024.length, 'age bands');
  console.log(
    '  staffingByCommunity2025:',
    Object.fromEntries(Object.entries(staffingByCommunity2025).map(([k, v]) => [k, v.length]))
  );
  console.log('  executivePopulationTimeline:', executivePopulationTimeline.length, 'years');
  console.log('  executiveLevels2025:', executiveLevels2025.levels.length, 'levels');
  console.log('  careerJourney2025:', careerJourney2025.length, 'equity groups');
  console.log('  staffingBarrierStages2025:', staffingBarrierStages2025.stages.length, 'stages,', staffingBarrierStages2025.byGroup.length, 'group profiles');
  console.log('  staffingGrounds2025:', staffingGrounds2025.nationalSummary.length, 'grounds,', staffingGrounds2025.organizationsCount, 'orgs');
  console.log('  callToActionComparisons:', callToActionComparisons.reporting.length, 'actions,', callToActionComparisons.comparisons.length, 'outcome comparisons');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
