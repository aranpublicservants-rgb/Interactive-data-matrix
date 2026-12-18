/**
 * Pure, unit-tested data builders for the novice-friendly 4-Quadrant Maps:
 *   1. Across the Federal Public Service (Department Quadrant Map)
 *   2. Inside a Federal Organization (Branch Quadrant Map)
 *
 * Rules:
 * - Never substitutes 0 for suppressed/unpublished cells.
 * - Uses neutral, factual, plain-language labels (never judgmental wording).
 * - Selects non-overlapping direct labels so novices can read the chart immediately.
 */
import { BranchGapRow, DepartmentRecord, IdentityGroupKey, Language } from '../types/equity';
import { extractDepartmentMetric } from './analytics';

export type OrgQuadrantLensId = 'safety' | 'hiring' | 'respect';

export interface OrgQuadrantLens {
  id: OrgQuadrantLensId;
  titleEn: string;
  titleFr: string;
  subtitleEn: string;
  subtitleFr: string;
  xMetricId: string;
  yMetricId: string;
  xLabelEn: string;
  xLabelFr: string;
  yLabelEn: string;
  yLabelFr: string;
  xSourceEn: string;
  xSourceFr: string;
  ySourceEn: string;
  ySourceFr: string;
  /** Neutral factual descriptions for each of the 4 quadrants. */
  quadrants: {
    topLeft: { titleEn: string; titleFr: string; descEn: string; descFr: string };
    topRight: { titleEn: string; titleFr: string; descEn: string; descFr: string };
    bottomLeft: { titleEn: string; titleFr: string; descEn: string; descFr: string };
    bottomRight: { titleEn: string; titleFr: string; descEn: string; descFr: string };
  };
}

export const ORG_QUADRANT_LENSES: OrgQuadrantLens[] = [
  {
    id: 'safety',
    titleEn: 'Workplace experience & speaking up',
    titleFr: 'Expérience au travail et recours',
    subtitleEn:
      'Compares reported workplace discrimination against how safe staff feel filing a formal complaint.',
    subtitleFr:
      'Compare la discrimination déclarée au travail et le sentiment de sécurité pour déposer une plainte.',
    xMetricId: 'pses_q65',
    yMetricId: 'pses_q42',
    xLabelEn: 'Reported workplace discrimination (%)',
    xLabelFr: 'Discrimination déclarée au travail (%)',
    yLabelEn: 'Feel safe filing a formal complaint (%)',
    yLabelFr: 'Se sentent en sécurité pour se plaindre (%)',
    xSourceEn: '2024 Employee Survey',
    xSourceFr: 'Sondage des employés 2024',
    ySourceEn: '2024 Employee Survey',
    ySourceFr: 'Sondage des employés 2024',
    quadrants: {
      topLeft: {
        titleEn: 'Lower discrimination · Higher comfort speaking up',
        titleFr: 'Moins de discrimination · Plus d’aise pour se plaindre',
        descEn: 'Below-average discrimination and above-average confidence in formal recourse.',
        descFr: 'Discrimination sous la moyenne et confiance supérieure dans les recours.',
      },
      topRight: {
        titleEn: 'Higher discrimination · Higher comfort speaking up',
        titleFr: 'Plus de discrimination · Plus d’aise pour se plaindre',
        descEn: 'Above-average discrimination, though staff report higher comfort raising concerns.',
        descFr: 'Discrimination au-dessus de la moyenne, mais plus d’aise pour signaler.',
      },
      bottomLeft: {
        titleEn: 'Lower discrimination · Lower comfort speaking up',
        titleFr: 'Moins de discrimination · Moins d’aise pour se plaindre',
        descEn: 'Below-average discrimination, paired with lower confidence in filing complaints.',
        descFr: 'Discrimination sous la moyenne, mais confiance moindre dans les plaintes.',
      },
      bottomRight: {
        titleEn: 'Higher discrimination · Lower comfort speaking up',
        titleFr: 'Plus de discrimination · Moins d’aise pour se plaindre',
        descEn: 'Above-average reported discrimination paired with below-average comfort filing a complaint.',
        descFr: 'Discrimination au-dessus de la moyenne jumelée à une confiance moindre dans les recours.',
      },
    },
  },
  {
    id: 'hiring',
    titleEn: 'Hiring fairness & workplace health',
    titleFr: 'Équité en dotation et santé au travail',
    subtitleEn:
      'Compares reported bias in hiring processes against how healthy employees rate their workplace.',
    subtitleFr:
      'Compare les préjugés déclarés en dotation et la santé psychologique perçue au travail.',
    xMetricId: 'snps_sta14a',
    yMetricId: 'pses_q81',
    xLabelEn: 'Reported bias in hiring (%)',
    xLabelFr: 'Préjugés déclarés en dotation (%)',
    yLabelEn: 'Psychologically healthy workplace (%)',
    yLabelFr: 'Milieu psychologiquement sain (%)',
    xSourceEn: '2025 Staffing Survey',
    xSourceFr: 'Sondage sur la dotation 2025',
    ySourceEn: '2024 Employee Survey',
    ySourceFr: 'Sondage des employés 2024',
    quadrants: {
      topLeft: {
        titleEn: 'Lower hiring bias · Healthier workplace',
        titleFr: 'Moins de préjugés · Milieu plus sain',
        descEn: 'Below-average hiring bias and above-average psychological health scores.',
        descFr: 'Préjugés en dotation sous la moyenne et santé psychologique supérieure.',
      },
      topRight: {
        titleEn: 'Higher hiring bias · Healthier workplace',
        titleFr: 'Plus de préjugés · Milieu plus sain',
        descEn: 'Higher reported hiring bias despite above-average overall workplace health.',
        descFr: 'Préjugés plus élevés malgré une santé psychologique au-dessus de la moyenne.',
      },
      bottomLeft: {
        titleEn: 'Lower hiring bias · Lower workplace health',
        titleFr: 'Moins de préjugés · Milieu moins sain',
        descEn: 'Lower reported hiring bias alongside below-average psychological health scores.',
        descFr: 'Préjugés moindres mais santé psychologique sous la moyenne.',
      },
      bottomRight: {
        titleEn: 'Higher hiring bias · Lower workplace health',
        titleFr: 'Plus de préjugés · Milieu moins sain',
        descEn: 'Above-average reported hiring bias paired with below-average workplace health.',
        descFr: 'Préjugés en dotation au-dessus de la moyenne et santé psychologique moindre.',
      },
    },
  },
  {
    id: 'respect',
    titleEn: 'Harassment & accommodations',
    titleFr: 'Harcèlement et mesures d’adaptation',
    subtitleEn:
      'Compares reported workplace harassment against how comfortable staff feel asking for accommodations.',
    subtitleFr:
      'Compare le harcèlement déclaré au travail et l’aise à demander une mesure d’adaptation.',
    xMetricId: 'pses_q58',
    yMetricId: 'pses_q88',
    xLabelEn: 'Reported workplace harassment (%)',
    xLabelFr: 'Harcèlement déclaré au travail (%)',
    yLabelEn: 'Comfortable asking for accommodation (%)',
    yLabelFr: 'À l’aise de demander une adaptation (%)',
    xSourceEn: '2024 Employee Survey',
    xSourceFr: 'Sondage des employés 2024',
    ySourceEn: '2024 Employee Survey',
    ySourceFr: 'Sondage des employés 2024',
    quadrants: {
      topLeft: {
        titleEn: 'Lower harassment · Higher comfort asking',
        titleFr: 'Moins de harcèlement · Plus d’aise',
        descEn: 'Below-average harassment and above-average comfort requesting accommodation.',
        descFr: 'Harcèlement sous la moyenne et aise supérieure à demander une adaptation.',
      },
      topRight: {
        titleEn: 'Higher harassment · Higher comfort asking',
        titleFr: 'Plus de harcèlement · Plus d’aise',
        descEn: 'Above-average harassment paired with above-average accommodation comfort.',
        descFr: 'Harcèlement au-dessus de la moyenne, mais aise supérieure pour les adaptations.',
      },
      bottomLeft: {
        titleEn: 'Lower harassment · Lower comfort asking',
        titleFr: 'Moins de harcèlement · Moins d’aise',
        descEn: 'Below-average harassment, though staff feel less comfortable asking for support.',
        descFr: 'Harcèlement sous la moyenne, mais moins d’aise pour demander une adaptation.',
      },
      bottomRight: {
        titleEn: 'Higher harassment · Lower comfort asking',
        titleFr: 'Plus de harcèlement · Moins d’aise',
        descEn: 'Above-average reported harassment paired with below-average comfort asking for accommodation.',
        descFr: 'Harcèlement au-dessus de la moyenne et moins d’aise pour demander une adaptation.',
      },
    },
  },
];

export type QuadrantKey = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

export interface OrgQuadrantPoint {
  deptId: string;
  nameEn: string;
  nameFr: string;
  shortLabel: string;
  employees: number | null;
  x: number;
  y: number;
  quadrant: QuadrantKey;
  hasBranchData: boolean;
  branchCount: number;
  autoLabeled: boolean;
}

export interface OrgQuadrantDataset {
  lens: OrgQuadrantLens;
  points: OrgQuadrantPoint[];
  totalOrgs: number;
  xAvg: number | null;
  yAvg: number | null;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  counts: Record<QuadrantKey, number>;
}

const SHORT_ORG_LABELS: Array<{ match: RegExp; en: string; fr: string }> = [
  { match: /Correctional Service/i, en: 'CSC', fr: 'SCC' },
  { match: /Canada Border Services/i, en: 'CBSA', fr: 'ASFC' },
  { match: /Global Affairs/i, en: 'Global Affairs', fr: 'AMC' },
  { match: /Public Prosecution Service/i, en: 'PPSC', fr: 'SPPC' },
  { match: /Commissioner of Lobbying/i, en: 'Lobbying Comm.', fr: 'Comm. lobbying' },
  { match: /International Joint Commission/i, en: 'Int. Joint Comm.', fr: 'CMI' },
  { match: /Canadian Human Rights Commission/i, en: 'CHRC', fr: 'CCDP' },
  { match: /Department of Justice/i, en: 'Justice', fr: 'Justice' },
  { match: /Indigenous Services/i, en: 'ISC', fr: 'SAC' },
  { match: /Crown-Indigenous Relations/i, en: 'CIRNAC', fr: 'RCAANC' },
  { match: /Fisheries and Oceans/i, en: 'DFO', fr: 'MPO' },
  { match: /Employment and Social Development/i, en: 'ESDC', fr: 'EDSC' },
  { match: /Immigration, Refugees and Citizenship/i, en: 'IRCC', fr: 'IRCC' },
  { match: /Canada Revenue Agency/i, en: 'CRA', fr: 'ARC' },
  { match: /National Defence/i, en: 'DND', fr: 'MDN' },
  { match: /Public Services and Procurement/i, en: 'PSPC', fr: 'SPAC' },
  { match: /Treasury Board of Canada Secretariat/i, en: 'TBS', fr: 'SCT' },
  { match: /Shared Services Canada/i, en: 'SSC', fr: 'SPC' },
  { match: /Health Canada/i, en: 'Health Canada', fr: 'Santé Canada' },
  { match: /Public Health Agency/i, en: 'PHAC', fr: 'ASPC' },
  { match: /Canadian Food Inspection/i, en: 'CFIA', fr: 'ACIA' },
  { match: /Transport Canada/i, en: 'Transport', fr: 'Transports' },
  { match: /Environment and Climate Change/i, en: 'ECCC', fr: 'ECCC' },
  { match: /Natural Resources/i, en: 'NRCan', fr: 'RNCan' },
  { match: /Innovation, Science and Economic/i, en: 'ISED', fr: 'ISDE' },
  { match: /Agriculture and Agri-Food/i, en: 'AAFC', fr: 'AAC' },
  { match: /Veterans Affairs/i, en: 'VAC', fr: 'ACC' },
  { match: /Statistics Canada/i, en: 'StatCan', fr: 'StatCan' },
  { match: /Royal Canadian Mounted Police/i, en: 'RCMP', fr: 'GRC' },
  { match: /Parole Board/i, en: 'Parole Board', fr: 'CLCC' },
  { match: /Privy Council Office/i, en: 'PCO', fr: 'BCP' },
  { match: /Department of Finance/i, en: 'Finance', fr: 'Finances' },
  { match: /Public Safety/i, en: 'Public Safety', fr: 'Sécurité pub.' },
  { match: /Canadian Heritage/i, en: 'Heritage', fr: 'Patrimoine' },
  { match: /Women and Gender Equality/i, en: 'WAGE', fr: 'FEGC' },
  { match: /Accessibility Standards/i, en: 'Accessibility Std.', fr: 'Normes access.' },
  { match: /Commissioner of Official Languages/i, en: 'Official Lang.', fr: 'Comm. langues' },
  { match: /Privacy Commissioner/i, en: 'Privacy Comm.', fr: 'Comm. vie privée' },
  { match: /Information Commissioner/i, en: 'Info. Comm.', fr: 'Comm. info.' },
  { match: /Auditor General/i, en: 'OAG', fr: 'BVG' },
  { match: /Public Service Commission/i, en: 'PSC', fr: 'CFP' },
  { match: /Canada School of Public Service/i, en: 'CSPS', fr: 'EFPC' },
  { match: /Canadian Space Agency/i, en: 'CSA', fr: 'ASC' },
  { match: /Housing, Infrastructure and Communities/i, en: 'HICC', fr: 'LICC' },
  { match: /Parks Canada/i, en: 'Parks Canada', fr: 'Parcs Canada' },
  { match: /Courts Administration/i, en: 'CAS', fr: 'SATJ' },
  { match: /Immigration and Refugee Board/i, en: 'IRB', fr: 'CISR' },
  { match: /National Research Council/i, en: 'NRC', fr: 'CNRC' },
  { match: /Library and Archives/i, en: 'LAC', fr: 'BAC' },
];

export function getShortOrgLabel(dept: DepartmentRecord, lang: Language): string {
  const acronym = dept.acronym?.trim();
  if (acronym && acronym.length >= 2 && acronym.length <= 8) return acronym;

  for (const rule of SHORT_ORG_LABELS) {
    if (rule.match.test(dept.name)) {
      return lang === 'fr' ? rule.fr : rule.en;
    }
  }

  const raw = (lang === 'fr' ? dept.nameFr : dept.name)
    .replace(/^Office of the /i, '')
    .replace(/^Bureau du /i, '')
    .replace(/^Commissariat au[x]? /i, 'Comm. ')
    .replace(/ of Canada$/i, '')
    .replace(/ du Canada$/i, '')
    .trim();
  if (raw.length <= 18) return raw;
  const words = raw.split(/\s+/);
  let out = '';
  for (const w of words) {
    if ((out + ' ' + w).trim().length > 17) break;
    out = (out + ' ' + w).trim();
  }
  return out ? `${out}…` : `${raw.slice(0, 16)}…`;
}

export function buildOrganizationQuadrantData(
  departments: DepartmentRecord[],
  lensId: OrgQuadrantLensId,
  identityGroup: IdentityGroupKey,
  year: number,
  lang: Language = 'en'
): OrgQuadrantDataset {
  const lens = ORG_QUADRANT_LENSES.find((l) => l.id === lensId) || ORG_QUADRANT_LENSES[0];

  const rawPoints: Array<{
    dept: DepartmentRecord;
    x: number;
    y: number;
  }> = [];

  for (const dept of departments) {
    const xVal = extractDepartmentMetric(dept, lens.xMetricId, identityGroup, year);
    const yVal = extractDepartmentMetric(dept, lens.yMetricId, identityGroup, year);
    if (xVal !== null && Number.isFinite(xVal) && yVal !== null && Number.isFinite(yVal)) {
      rawPoints.push({ dept, x: xVal, y: yVal });
    }
  }

  if (rawPoints.length === 0) {
    return {
      lens,
      points: [],
      totalOrgs: departments.length,
      xAvg: null,
      yAvg: null,
      xMin: 0,
      xMax: 30,
      yMin: 20,
      yMax: 100,
      counts: { topLeft: 0, topRight: 0, bottomLeft: 0, bottomRight: 0 },
    };
  }

  const xAvg = Number(
    (rawPoints.reduce((s, p) => s + p.x, 0) / rawPoints.length).toFixed(1)
  );
  const yAvg = Number(
    (rawPoints.reduce((s, p) => s + p.y, 0) / rawPoints.length).toFixed(1)
  );

  const minXVal = Math.min(...rawPoints.map((p) => p.x));
  const maxXVal = Math.max(...rawPoints.map((p) => p.x));
  const minYVal = Math.min(...rawPoints.map((p) => p.y));
  const maxYVal = Math.max(...rawPoints.map((p) => p.y));

  const xPad = Math.max(2, (maxXVal - minXVal) * 0.12);
  const yPad = Math.max(4, (maxYVal - minYVal) * 0.14);

  const xMin = Math.max(0, Math.floor(minXVal - xPad));
  const xMax = Math.min(100, Math.ceil(maxXVal + xPad));
  const yMin = Math.max(0, Math.floor(minYVal - yPad));
  const yMax = Math.min(100, Math.ceil(maxYVal + yPad));

  const counts: Record<QuadrantKey, number> = {
    topLeft: 0,
    topRight: 0,
    bottomLeft: 0,
    bottomRight: 0,
  };

  const points: OrgQuadrantPoint[] = rawPoints.map(({ dept, x, y }) => {
    const highX = x >= xAvg;
    const highY = y >= yAvg;
    const quadrant: QuadrantKey =
      highX && !highY
        ? 'bottomRight'
        : !highX && highY
        ? 'topLeft'
        : highX && highY
        ? 'topRight'
        : 'bottomLeft';
    counts[quadrant] += 1;

    const uniqueBranches = dept.branchSummary?.rows
      ? new Set(dept.branchSummary.rows.map((r) => r.branchId)).size
      : 0;

    return {
      deptId: dept.id,
      nameEn: dept.name,
      nameFr: dept.nameFr,
      shortLabel: getShortOrgLabel(dept, lang),
      employees: dept.employees,
      x,
      y,
      quadrant,
      hasBranchData: uniqueBranches > 0,
      branchCount: uniqueBranches,
      autoLabeled: false,
    };
  });

  // Select up to 6 well-separated standout circles for direct non-overlapping labels
  // (3 furthest into bottom-right + 2 furthest into top-left + 1 highest X or lowest Y)
  const xSpan = Math.max(1, xMax - xMin);
  const ySpan = Math.max(1, yMax - yMin);

  const brCandidates = points
    .filter((p) => p.quadrant === 'bottomRight')
    .sort(
      (a, b) =>
        (b.x - xAvg) / xSpan + (yAvg - b.y) / ySpan -
        ((a.x - xAvg) / xSpan + (yAvg - a.y) / ySpan)
    );

  const tlCandidates = points
    .filter((p) => p.quadrant === 'topLeft')
    .sort(
      (a, b) =>
        (xAvg - b.x) / xSpan + (b.y - yAvg) / ySpan -
        ((xAvg - a.x) / xSpan + (a.y - yAvg) / ySpan)
    );

  const labeled: OrgQuadrantPoint[] = [];
  const tryLabel = (cand: OrgQuadrantPoint, maxCount: number) => {
    if (labeled.length >= maxCount) return;
    const tooClose = labeled.some((other) => {
      const dx = Math.abs(cand.x - other.x) / xSpan;
      const dy = Math.abs(cand.y - other.y) / ySpan;
      return dx < 0.13 && dy < 0.11;
    });
    if (!tooClose) {
      cand.autoLabeled = true;
      labeled.push(cand);
    }
  };

  for (const c of brCandidates) tryLabel(c, 4);
  for (const c of tlCandidates) tryLabel(c, 6);

  return {
    lens,
    points,
    totalOrgs: departments.length,
    xAvg,
    yAvg,
    xMin,
    xMax,
    yMin,
    yMax,
    counts,
  };
}

// ─── PART 2: INSIDE A DEPARTMENT (BRANCH 4-QUADRANT MAP) ─────────────────────

export interface BranchQuadrantPoint {
  branchId: string;
  branchEn: string;
  branchFr: string;
  shortLabel: string;
  focusGroup: string;
  /** X-axis: Gap vs. coworkers in the same branch (percentage points). */
  gapPP: number;
  /** Y-axis: Reported discrimination rate for the group in this branch (%). */
  groupPct: number;
  otherPct: number;
  groupN: number;
  otherN: number;
  totalSample: number;
  quadrant: QuadrantKey;
  allRows: BranchGapRow[];
  autoLabeled: boolean;
}

export interface BranchQuadrantDataset {
  deptId: string;
  deptNameEn: string;
  deptNameFr: string;
  selectedGroup: string;
  availableGroups: string[];
  points: BranchQuadrantPoint[];
  xMid: number;
  yMid: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  counts: Record<QuadrantKey, number>;
}

const BRANCH_GROUP_LABELS: Record<string, { en: string; fr: string }> = {
  'Persons with disability': {
    en: 'Employees with disabilities',
    fr: 'Employés en situation de handicap',
  },
  Black: { en: 'Black employees', fr: 'Employés noirs' },
  Racialized: { en: 'Racialized employees', fr: 'Employés racisés' },
  Indigenous: { en: 'Indigenous employees', fr: 'Employés autochtones' },
  '2SLBGTQIA+': { en: '2SLGBTQIA+ employees', fr: 'Employés 2ELGBTQIA+' },
  '2SLGBTQIA+': { en: '2SLGBTQIA+ employees', fr: 'Employés 2ELGBTQIA+' },
  Woman: { en: 'Women', fr: 'Femmes' },
  'First official language': {
    en: 'First official language minority',
    fr: 'Minorité de première langue officielle',
  },
  'Middle Managers': { en: 'Middle managers', fr: 'Gestionnaires intermédiaires' },
  Executives: { en: 'Executives', fr: 'Cadres supérieurs' },
};

export function formatBranchGroupName(rawGroup: string, lang: Language): string {
  const entry = BRANCH_GROUP_LABELS[rawGroup];
  if (entry) return lang === 'fr' ? entry.fr : entry.en;
  return rawGroup.replace('2SLBGTQIA+', '2SLGBTQIA+');
}

export function shortenBranchLabel(name: string): string {
  // Prefer clean acronym in parentheses if present and short, otherwise trim cleanly
  const paren = name.match(/\(([A-Z0-9\-/]{2,12})\)/);
  if (paren && paren[1]) return paren[1];
  const cleaned = name
    .replace(/^Assistant Deputy Minister\s*\(?/i, 'ADM ')
    .replace(/^Sous-ministre adjoint\s*\(?/i, 'SMA ')
    .replace(/\s+Branch$/i, '')
    .replace(/\s+Sector$/i, '')
    .trim();
  return cleaned.length > 22 ? `${cleaned.slice(0, 21)}…` : cleaned;
}

export function getDepartmentsWithBranches(departments: DepartmentRecord[]): DepartmentRecord[] {
  return departments.filter(
    (d) => d.branchSummary && Array.isArray(d.branchSummary.rows) && d.branchSummary.rows.length > 0
  );
}

export function buildBranchQuadrantData(
  dept: DepartmentRecord | undefined,
  selectedGroup: string = 'widest',
  lang: Language = 'en'
): BranchQuadrantDataset | null {
  if (!dept || !dept.branchSummary || !dept.branchSummary.rows.length) {
    return null;
  }

  const allRows = dept.branchSummary.rows;
  const availableGroups = Array.from(new Set(allRows.map((r) => r.group))).sort((a, b) =>
    formatBranchGroupName(a, lang).localeCompare(formatBranchGroupName(b, lang))
  );

  // Group rows by branchId
  const byBranch = new Map<string, BranchGapRow[]>();
  for (const row of allRows) {
    const arr = byBranch.get(row.branchId) || [];
    arr.push(row);
    byBranch.set(row.branchId, arr);
  }

  const rawPoints: Array<{
    branchId: string;
    primary: BranchGapRow;
    rows: BranchGapRow[];
  }> = [];

  for (const [branchId, rows] of byBranch.entries()) {
    const sortedRows = [...rows].sort((a, b) => b.gapPP - a.gapPP || b.groupPct - a.groupPct);
    const chosen =
      selectedGroup === 'widest'
        ? sortedRows[0]
        : sortedRows.find((r) => r.group === selectedGroup) || null;
    if (chosen) {
      rawPoints.push({ branchId, primary: chosen, rows: sortedRows });
    }
  }

  if (rawPoints.length === 0) {
    return {
      deptId: dept.id,
      deptNameEn: dept.name,
      deptNameFr: dept.nameFr,
      selectedGroup,
      availableGroups,
      points: [],
      xMid: 15,
      yMid: 20,
      xMin: 0,
      xMax: 35,
      yMin: 0,
      yMax: 45,
      counts: { topLeft: 0, topRight: 0, bottomLeft: 0, bottomRight: 0 },
    };
  }

  const xVals = rawPoints.map((p) => p.primary.gapPP);
  const yVals = rawPoints.map((p) => p.primary.groupPct);

  const xMid = Number((xVals.reduce((s, v) => s + v, 0) / xVals.length).toFixed(1));
  const yMid = Number((yVals.reduce((s, v) => s + v, 0) / yVals.length).toFixed(1));

  const minX = Math.min(...xVals);
  const maxX = Math.max(...xVals);
  const minY = Math.min(...yVals);
  const maxY = Math.max(...yVals);

  const xPad = Math.max(3, (maxX - minX) * 0.16);
  const yPad = Math.max(4, (maxY - minY) * 0.16);

  const xMin = Math.min(0, Math.floor(minX - xPad));
  const xMax = Math.ceil(maxX + xPad);
  const yMin = Math.max(0, Math.floor(minY - yPad));
  const yMax = Math.min(100, Math.ceil(maxY + yPad));

  const counts: Record<QuadrantKey, number> = {
    topLeft: 0,
    topRight: 0,
    bottomLeft: 0,
    bottomRight: 0,
  };

  const points: BranchQuadrantPoint[] = rawPoints.map(({ branchId, primary, rows }) => {
    const highX = primary.gapPP >= xMid;
    const highY = primary.groupPct >= yMid;
    const quadrant: QuadrantKey =
      highX && highY
        ? 'topRight'
        : !highX && !highY
        ? 'bottomLeft'
        : !highX && highY
        ? 'topLeft'
        : 'bottomRight';
    counts[quadrant] += 1;

    const displayName = lang === 'fr' ? primary.branchFr : primary.branchEn;
    return {
      branchId,
      branchEn: primary.branchEn,
      branchFr: primary.branchFr,
      shortLabel: shortenBranchLabel(displayName),
      focusGroup: primary.group,
      gapPP: primary.gapPP,
      groupPct: primary.groupPct,
      otherPct: primary.otherPct,
      groupN: primary.groupN,
      otherN: primary.otherN,
      totalSample: primary.groupN + primary.otherN,
      quadrant,
      allRows: rows,
      autoLabeled: false,
    };
  });

  // Label up to 5 non-overlapping standout branches (top-right first, then bottom-left)
  const xSpan = Math.max(1, xMax - xMin);
  const ySpan = Math.max(1, yMax - yMin);

  const orderedForLabel = [...points].sort(
    (a, b) => b.gapPP / xSpan + b.groupPct / ySpan - (a.gapPP / xSpan + a.groupPct / ySpan)
  );
  const labeled: BranchQuadrantPoint[] = [];
  for (const pt of orderedForLabel) {
    if (labeled.length >= 5) break;
    const tooClose = labeled.some(
      (o) =>
        Math.abs(pt.gapPP - o.gapPP) / xSpan < 0.14 &&
        Math.abs(pt.groupPct - o.groupPct) / ySpan < 0.12
    );
    if (!tooClose) {
      pt.autoLabeled = true;
      labeled.push(pt);
    }
  }

  return {
    deptId: dept.id,
    deptNameEn: dept.name,
    deptNameFr: dept.nameFr,
    selectedGroup,
    availableGroups,
    points,
    xMid,
    yMid,
    xMin,
    xMax,
    yMin,
    yMax,
    counts,
  };
}
