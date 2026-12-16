import { useState } from 'react';
import {
  CorrelationCell,
  DashboardFilters,
  DatasetFamily,
  DepartmentRecord,
  Language,
  MetricDefinition,
  ScatterPoint,
} from '../types/equity';
import { describeStrength, isTautologicalPair } from '../utils/analytics';
import { getGroupLabel, t } from '../utils/i18n';
import { ParallelLayersChart } from './ParallelLayersChart';
import { DepartmentComparator } from './DepartmentComparator';

interface CorrelationMatrixViewProps {
  departments: DepartmentRecord[];
  metrics: MetricDefinition[];
  matrix: Record<string, CorrelationCell>;
  selectedPair: { xId: string; yId: string };
  filters: DashboardFilters;
  lang: Language;
  onSelectPair: (xId: string, yId: string) => void;
  onOpenDepartment: (deptId: string) => void;
}

const FAMILY_LABELS: Record<DatasetFamily, { en: string; fr: string; dot: string }> = {
  tbs: { en: 'Workforce Share', fr: 'Effectif fédéral', dot: '#083c6b' },
  pses: { en: '2024 Employee Survey', fr: 'Sondage employés 2024', dot: '#2D6099' },
  snps: { en: '2025 Hiring Survey', fr: 'Sondage dotation 2025', dot: '#5584b5' },
  branch: { en: 'Branch Hotspots', fr: 'Directions', dot: '#B23844' },
  dta: { en: 'Accommodations', fr: 'Adaptation', dot: '#9c3442' },
  cta: { en: 'Equity Pledges', fr: 'Appel à l’action', dot: '#0a5795' },
  plans: { en: '2026–27 Plans', fr: 'Plans 2026–27', dot: '#7a91a3' },
  fol: { en: 'Official Languages', fr: 'Langues officielles', dot: '#486174' },
};

const SECTOR_COLORS: Record<string, string> = {
  'Economic, Social & Infrastructure': '#2D6099',
  'Central Agencies & Operations': '#083c6b',
  'Justice, Security & Border': '#B23844',
  'Regulators & Specialized Agencies': '#5584b5',
  'Indigenous, Culture & Heritage': '#9c3442',
  'Environment & Natural Resources': '#7a91a3',
  'Health & Public Safety': '#0a5795',
  'Defence & Foreign Affairs': '#486174',
};

const PRESET_PAIRS: Array<{ xId: string; yId: string; en: string; fr: string }> = [
  {
    xId: 'snps_sta14a',
    yId: 'pses_q65',
    en: 'Hiring Bias × Discrimination',
    fr: 'Préjugés embauche × Discrimination',
  },
  {
    xId: 'pses_q42',
    yId: 'pses_q58',
    en: 'Safe to Complain × Harassment',
    fr: 'Recours × Harcèlement',
  },
  {
    xId: 'cta_actions',
    yId: 'cta_rep_chg',
    en: 'Equity Pledges × Workforce Growth',
    fr: 'Engagements × Croissance',
  },
  {
    xId: 'fol_q65_gap',
    yId: 'pses_q45',
    en: 'Language Gap × Promotion',
    fr: 'Écart langue × Promotion',
  },
];

const COMPACT_COL_LABELS: Record<string, { en: string; fr: string }> = {
  rep: { en: 'Share %', fr: 'Part %' },
  wfa_gap: { en: 'Mkt Gap', fr: 'Écart mkt' },
  pses_q65: { en: 'Discr.', fr: 'Discr.' },
  pses_q58: { en: 'Harass.', fr: 'Harc.' },
  pses_q42: { en: 'Safe', fr: 'Recours' },
  pses_q24: { en: 'Racism', fr: 'Racisme' },
  pses_q45: { en: 'Promo.', fr: 'Promo.' },
  snps_sta14a: { en: 'Hiring', fr: 'Dotation' },
  snps_sta13: { en: 'Fair Hire', fr: 'Équité' },
  branch_max_gap: { en: 'Branches', fr: 'Directions' },
  cta_actions: { en: 'Pledges', fr: 'Actions' },
  cta_rep_chg: { en: 'Growth', fr: 'Croiss.' },
  plan_targets: { en: 'Targets', fr: 'Cibles' },
  fol_q65_gap: { en: 'Lang Gap', fr: 'Langues' },
};

const DEPT_SHORT_NAMES: Record<string, string> = {
  'Correctional Service Canada': 'CSC',
  'Canada Border Services Agency': 'CBSA',
  'Public Prosecution Service of Canada': 'PPSC',
  'Public Service Commission of Canada': 'PSC',
  'Canadian Human Rights Commission': 'CHRC',
  'Parole Board of Canada': 'PBC',
  'Employment and Social Development Canada': 'ESDC',
  'Public Services and Procurement Canada': 'PSPC',
  'Immigration, Refugees and Citizenship Canada': 'IRCC',
  'Royal Canadian Mounted Police (public service employees)': 'RCMP (PS)',
  'Shared Services Canada': 'SSC',
  'Department of Justice Canada': 'Justice',
  'Treasury Board of Canada Secretariat': 'TBS',
  'Privy Council Office': 'PCO',
  'Environment and Climate Change Canada': 'ECCC',
  'Fisheries and Oceans Canada': 'DFO',
  'Innovation, Science and Economic Development Canada': 'ISED',
  'Global Affairs Canada': 'GAC',
  'National Defence': 'DND',
  'Health Canada': 'HC',
  'Public Health Agency of Canada': 'PHAC',
  'Canada Revenue Agency': 'CRA',
  'Administrative Tribunals Support Service of Canada': 'ATSSC',
  'Canadian Radio-television and Telecommunications Commission': 'CRTC',
  'Canadian Northern Economic Development Agency': 'CanNor',
  'Military Grievances External Review Committee': 'MGERC',
  'Federal Economic Development Agency for Southern Ontario': 'FedDev ON',
  'Federal Economic Development Agency for Northern Ontario': 'FedNor',
};

function shortDeptLabel(name: string, acronym: string): string {
  if (acronym) return acronym;
  if (DEPT_SHORT_NAMES[name]) return DEPT_SHORT_NAMES[name];
  const words = name.replace(/\(.*?\)/g, '').trim().split(/\s+/);
  if (words.length <= 2) return name.slice(0, 18);
  return `${words.slice(0, 2).join(' ')}…`;
}

function getCellStyle(r: number | null, isDiagonal: boolean): { bg: string; fg: string } {
  if (isDiagonal) return { bg: '#d3e1ed', fg: '#2d4d65' };
  if (r === null) return { bg: '#f1f6f9', fg: '#7a91a3' };

  const mag = Math.min(1, Math.abs(r));
  if (r >= 0) {
    if (mag >= 0.7) return { bg: '#083c6b', fg: '#FFFFFF' };
    if (mag >= 0.5) return { bg: '#2D6099', fg: '#FFFFFF' };
    if (mag >= 0.3) return { bg: '#8db1d6', fg: '#173044' };
    if (mag >= 0.15) return { bg: '#d3e3f2', fg: '#173044' };
    return { bg: '#f1f6f9', fg: '#486174' };
  } else {
    if (mag >= 0.7) return { bg: '#7f232e', fg: '#FFFFFF' };
    if (mag >= 0.5) return { bg: '#B23844', fg: '#FFFFFF' };
    if (mag >= 0.3) return { bg: '#d89aa1', fg: '#173044' };
    if (mag >= 0.15) return { bg: '#f2d9dc', fg: '#173044' };
    return { bg: '#f1f6f9', fg: '#486174' };
  }
}

export function CorrelationMatrixView({
  departments,
  metrics,
  matrix,
  selectedPair,
  filters,
  lang,
  onSelectPair,
  onOpenDepartment,
}: CorrelationMatrixViewProps) {
  const [displayMode, setDisplayMode] = useState<'matrix' | 'network' | 'parallel' | 'compare'>('matrix');
  const [hoveredCell, setHoveredCell] = useState<{ xId: string; yId: string } | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<ScatterPoint | null>(null);

  const metricById = new Map(metrics.map((m) => [m.id, m]));
  const activeCell =
    matrix[`${selectedPair.xId}__${selectedPair.yId}`] ||
    matrix[`${metrics[0].id}__${metrics[2].id}`];
  const xMetric = metricById.get(activeCell.xId) || metrics[0];
  const yMetric = metricById.get(activeCell.yId) || metrics[2];

  // Build network edges (|r| >= 0.30, n >= 8, excluding tautological rep <-> wfa_gap)
  const networkEdges: Array<{
    fromIdx: number;
    toIdx: number;
    xId: string;
    yId: string;
    r: number;
    n: number;
    crossFamily: boolean;
  }> = [];
  for (let i = 0; i < metrics.length; i++) {
    for (let j = i + 1; j < metrics.length; j++) {
      const mx = metrics[i];
      const my = metrics[j];
      if (isTautologicalPair(mx.id, my.id)) {
        continue;
      }
      const cell = matrix[`${mx.id}__${my.id}`];
      if (cell?.r != null && cell.n >= 8 && Math.abs(cell.r) >= 0.3) {
        networkEdges.push({
          fromIdx: i,
          toIdx: j,
          xId: mx.id,
          yId: my.id,
          r: cell.r,
          n: cell.n,
          crossFamily: mx.family !== my.family,
        });
      }
    }
  }

  // Scatter plot layout math
  const svgW = 680;
  const svgH = 340;
  const pad = { top: 22, right: 24, bottom: 46, left: 56 };
  const plotW = svgW - pad.left - pad.right;
  const plotH = svgH - pad.top - pad.bottom;

  const pts = activeCell.points;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const rawMinX = xs.length ? Math.min(...xs) : 0;
  const rawMaxX = xs.length ? Math.max(...xs) : 100;
  const rawMinY = ys.length ? Math.min(...ys) : 0;
  const rawMaxY = ys.length ? Math.max(...ys) : 100;

  const spanX = Math.max(1, rawMaxX - rawMinX);
  const spanY = Math.max(1, rawMaxY - rawMinY);
  const minX = rawMinX - spanX * 0.08;
  const maxX = rawMaxX + spanX * 0.08;
  const minY = rawMinY - spanY * 0.1;
  const maxY = rawMaxY + spanY * 0.1;

  const scaleX = (v: number) => pad.left + ((v - minX) / (maxX - minX)) * plotW;
  const scaleY = (v: number) => pad.top + plotH - ((v - minY) / (maxY - minY)) * plotH;

  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => minX + f * (maxX - minX));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => minY + f * (maxY - minY));

  let regLine: { x1: number; y1: number; x2: number; y2: number } | null = null;
  if (
    activeCell.slope !== null &&
    activeCell.intercept !== null &&
    activeCell.r !== null &&
    pts.length >= 4
  ) {
    const lx1 = rawMinX;
    const ly1 = activeCell.slope * lx1 + activeCell.intercept;
    const lx2 = rawMaxX;
    const ly2 = activeCell.slope * lx2 + activeCell.intercept;
    regLine = {
      x1: scaleX(lx1),
      y1: Math.max(pad.top, Math.min(pad.top + plotH, scaleY(ly1))),
      x2: scaleX(lx2),
      y2: Math.max(pad.top, Math.min(pad.top + plotH, scaleY(ly2))),
    };
  }

  const meanX = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  const meanY = ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : null;
  const activeSectors = [...new Set(pts.map((p) => p.sector))];

  const isSelf = xMetric.id === yMetric.id;
  const sharesInput = [xMetric.id, yMetric.id].includes('rep') && [xMetric.id, yMetric.id].includes('wfa_gap');
  const plainSummary = isSelf
    ? t(lang, 'This compares a measure with itself. It does not tell you anything about a second measure.', 'Cette comparaison porte sur une seule mesure. Elle ne renseigne pas sur une deuxième mesure.')
    : sharesInput
      ? t(lang, 'These measures share an input. The availability gap is calculated from a workforce share and a benchmark.', 'Ces mesures partagent une donnée de départ. L’écart de disponibilité est calculé à partir d’une part de l’effectif et d’un repère.')
      : pts.length < 4
        ? t(lang, 'Fewer than four organizations have results for both measures with these filters.', 'Moins de quatre organisations ont des résultats pour les deux mesures avec ces filtres.')
        : activeCell.r === null
          ? t(lang, 'There is not enough variation in the results to calculate a correlation.', 'Les résultats ne varient pas assez pour calculer une corrélation.')
          : t(lang,
          'Each point is an organization with results for both measures. The results can come from different years or groups of respondents. A link across organizations does not show cause.',
          'Chaque point correspond à une organisation qui a des résultats pour les deux mesures. Ces résultats peuvent provenir d’années ou de groupes de répondants différents. Un lien entre organisations n’établit pas une cause.');

  const unitSuffix = (u: MetricDefinition['unit']) => (u === '%' ? '%' : u === 'pp' ? ' pts' : '');

  return (
    <div className="space-y-6">
      {/* Start with the selected comparison; more tools are available below. */}
      <section className="gc-card overflow-hidden" aria-labelledby="matrix-selected-pair-title">
        <div className="p-4 sm:p-5 border-b border-[#d8e6f1] space-y-2.5 bg-[#f7fafd]/70">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between xl:gap-4">
            <div className="w-full min-w-0 xl:w-auto xl:flex-1">
              <div className="text-xs font-medium text-[#486174]">
                {t(lang, 'Compare two measures', 'Comparer deux mesures')}
              </div>
              <h2 id="matrix-selected-pair-title" className="mt-0.5 break-words font-display text-base font-bold leading-snug text-[#153b59]">
                {lang === 'fr'
                  ? `${xMetric.labelFr} c. ${yMetric.labelFr}`
                  : `${xMetric.label} vs. ${yMetric.label}`}
              </h2>
            </div>

            <div className="flex w-full min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-xs font-mono tabular-nums text-[#35536b] xl:w-auto xl:max-w-[48%] xl:justify-end">
              <div>
                <span className="font-sans text-[#486174]">{t(lang, 'Correlation:', 'Corrélation :')} </span>
                <span className="font-semibold text-[#153b59]">
                  {!isSelf && activeCell.r !== null
                    ? `${activeCell.r > 0 ? '+' : ''}${activeCell.r.toFixed(2)}`
                    : '—'}
                </span>
              </div>
              <div>
                <span className="font-sans text-[#486174]">{t(lang, 'Organizations:', 'Organismes :')} </span>
                <span className="font-semibold text-[#153b59]">{activeCell.n}</span>
              </div>
            </div>
          </div>

          <p className="text-xs text-[#173044] bg-white border border-[#c6deee] rounded-md px-3 py-2">
            {plainSummary}
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="matrix-x-measure" className="block text-xs font-semibold text-[#173044]">
                {t(lang, 'Measure along the bottom', 'Mesure sur l’axe horizontal')}
              </label>
              <select id="matrix-x-measure" value={xMetric.id} onChange={(event) => { setHoveredPoint(null); onSelectPair(event.target.value, yMetric.id); }}
                className="mt-1 min-h-11 w-full min-w-0 rounded-md border border-[#829ab0] bg-white px-2 text-sm text-[#173044]">
                {metrics.map((metric) => <option key={metric.id} value={metric.id}>{lang === 'fr' ? metric.labelFr : metric.label}</option>)}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="matrix-y-measure" className="block text-xs font-semibold text-[#173044]">
                {t(lang, 'Measure along the side', 'Mesure sur l’axe vertical')}
              </label>
              <select id="matrix-y-measure" value={yMetric.id} onChange={(event) => { setHoveredPoint(null); onSelectPair(xMetric.id, event.target.value); }}
                className="mt-1 min-h-11 w-full min-w-0 rounded-md border border-[#829ab0] bg-white px-2 text-sm text-[#173044]">
                {metrics.map((metric) => <option key={metric.id} value={metric.id}>{lang === 'fr' ? metric.labelFr : metric.label}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {pts.length < 4 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              {t(
                lang,
                'Fewer than 4 departments have published data for both selected metrics under the current filters. Try switching Identity Group or widening Sector.',
                'Moins de 4 ministères disposent de données publiées pour ces deux indicateurs avec les filtres actifs.'
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-auto max-h-[380px] select-none"
                  role="img"
                  aria-label={t(
                    lang,
                    `Scatter plot of ${xMetric.shortLabel} versus ${yMetric.shortLabel} across ${pts.length} departments`,
                    `Nuage de points de ${xMetric.shortLabelFr} contre ${yMetric.shortLabelFr} pour ${pts.length} ministères`
                  )}
                >
                  {xTicks.map((tv, idx) => {
                    const cx = scaleX(tv);
                    return (
                      <g key={`xt-${idx}`}>
                        <line
                          x1={cx}
                          y1={pad.top}
                          x2={cx}
                          y2={pad.top + plotH}
                          stroke="#E2E8F0"
                          strokeWidth="1"
                        />
                        <text
                          x={cx}
                          y={pad.top + plotH + 16}
                          textAnchor="middle"
                          className="fill-slate-500 text-[10px] font-mono"
                        >
                          {tv.toFixed(1)}
                          {xMetric.unit === '%' ? '%' : ''}
                        </text>
                      </g>
                    );
                  })}

                  {yTicks.map((tv, idx) => {
                    const cy = scaleY(tv);
                    return (
                      <g key={`yt-${idx}`}>
                        <line
                          x1={pad.left}
                          y1={cy}
                          x2={pad.left + plotW}
                          y2={cy}
                          stroke="#E2E8F0"
                          strokeWidth="1"
                        />
                        <text
                          x={pad.left - 8}
                          y={cy + 3.5}
                          textAnchor="end"
                          className="fill-slate-500 text-[10px] font-mono"
                        >
                          {tv.toFixed(1)}
                          {yMetric.unit === '%' ? '%' : ''}
                        </text>
                      </g>
                    );
                  })}

                  {meanX !== null && (
                    <line
                      x1={scaleX(meanX)}
                      y1={pad.top}
                      x2={scaleX(meanX)}
                      y2={pad.top + plotH}
                      stroke="#94A3B8"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                  )}
                  {meanY !== null && (
                    <line
                      x1={pad.left}
                      y1={scaleY(meanY)}
                      x2={pad.left + plotW}
                      y2={scaleY(meanY)}
                      stroke="#94A3B8"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                  )}

                  {regLine && (
                    <line
                      x1={regLine.x1}
                      y1={regLine.y1}
                      x2={regLine.x2}
                      y2={regLine.y2}
                      stroke="#0F2942"
                      strokeWidth="2"
                      strokeDasharray="6 3"
                      opacity="0.8"
                    />
                  )}

                  <text
                    x={pad.left + plotW / 2}
                    y={svgH - 6}
                    textAnchor="middle"
                    className="fill-slate-700 text-[11px] font-medium"
                  >
                    {lang === 'fr' ? xMetric.shortLabelFr : xMetric.shortLabel}
                    {xMetric.unit !== 'count' ? ` (${xMetric.unit})` : ''}
                  </text>
                  <text
                    x={14}
                    y={pad.top + plotH / 2}
                    textAnchor="middle"
                    transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
                    className="fill-slate-700 text-[11px] font-medium"
                  >
                    {lang === 'fr' ? yMetric.shortLabelFr : yMetric.shortLabel}
                    {yMetric.unit !== 'count' ? ` (${yMetric.unit})` : ''}
                  </text>

                  {pts.map((pt) => {
                    const cx = scaleX(pt.x);
                    const cy = scaleY(pt.y);
                    const radius = pt.employees
                      ? Math.max(4.5, Math.min(10, 4 + Math.sqrt(pt.employees) / 36))
                      : 5.5;
                    const color = SECTOR_COLORS[pt.sector] || '#334155';
                    const isHover = hoveredPoint?.deptId === pt.deptId;
                    return (
                      <g
                        key={pt.deptId}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredPoint(pt)}
                        onMouseLeave={() => setHoveredPoint(null)}
                        onClick={() => onOpenDepartment(pt.deptId)}
                      >
                        {pt.isOutlier && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={radius + 3.5}
                            fill="none"
                            stroke="#B91C1C"
                            strokeWidth="1.5"
                            strokeDasharray="2 2"
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isHover ? radius + 2 : radius}
                          fill={color}
                          fillOpacity={isHover ? 0.95 : 0.78}
                          stroke="#FFFFFF"
                          strokeWidth="1.2"
                        />
                        {(pt.isOutlier || isHover) && (() => {
                          const flipLeft = cx > pad.left + plotW * 0.76;
                          return (
                            <text
                              x={flipLeft ? cx - radius - 5 : cx + radius + 5}
                              y={cy + 3.5}
                              textAnchor={flipLeft ? 'end' : 'start'}
                              className="fill-[#0F1D2E] text-[10px] font-semibold pointer-events-none"
                            >
                              {shortDeptLabel(pt.name, pt.acronym)}
                            </text>
                          );
                        })()}
                      </g>
                    );
                  })}
                </svg>

                <div className="mt-2 min-h-[36px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-md flex flex-wrap items-center justify-between gap-2 text-xs">
                  {hoveredPoint ? (
                    <>
                      <div className="font-semibold text-[#0F1D2E]">
                        {lang === 'fr' ? hoveredPoint.nameFr : hoveredPoint.name}{' '}
                        <span className="font-normal text-slate-500">
                          · {hoveredPoint.sector}
                          {hoveredPoint.employees
                            ? ` · ${hoveredPoint.employees.toLocaleString()} ${t(lang, 'staff', 'empl.')}`
                            : ''}
                        </span>
                      </div>
                      <div className="font-mono text-slate-700 tabular-nums">
                        {t(lang, xMetric.shortLabel, xMetric.shortLabelFr)}: <strong>{hoveredPoint.x}{unitSuffix(xMetric.unit)}</strong> ·{' '}
                        {t(lang, yMetric.shortLabel, yMetric.shortLabelFr)}: <strong>{hoveredPoint.y}{unitSuffix(yMetric.unit)}</strong>
                      </div>
                    </>
                  ) : (
                    <span className="text-slate-500">
                      {t(
                        lang,
                        'Hover any circle for exact department numbers; click a circle to open its full dossier. Dashed red rings mark standout departments far from the average.',
                        'Survolez un point pour les chiffres exacts ou cliquez pour ouvrir le dossier complet. Les anneaux rouges marquent les ministères les plus éloignés de la moyenne.'
                      )}
                    </span>
                  )}
                </div>
              </div>

              <details className="rounded-md border border-[#b9cad8] p-3 text-sm">
                <summary className="cursor-pointer font-semibold text-[#245E94]">
                  {t(lang, 'View the numbers in this chart', 'Voir les chiffres du graphique')}
                </summary>
                <table className="mt-2 w-full table-fixed text-sm">
                  <caption className="sr-only">{t(lang, 'Organization results for the selected measures', 'Résultats par organisation pour les mesures sélectionnées')}</caption>
                  <thead className="bg-[#eaf3fb]">
                    <tr>
                      <th scope="col" className="p-2 text-start w-1/2">{t(lang, 'Organization', 'Organisation')}</th>
                      <th scope="col" className="p-2 text-end break-words">{t(lang, xMetric.shortLabel, xMetric.shortLabelFr)}</th>
                      <th scope="col" className="p-2 text-end break-words">{t(lang, yMetric.shortLabel, yMetric.shortLabelFr)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pts.map((point) => <tr key={point.deptId} className="border-b border-[#d8e6f1]">
                      <th scope="row" className="p-2 text-start font-normal break-words">
                        <button type="button" className="underline text-[#245E94] text-start min-h-9" onClick={() => onOpenDepartment(point.deptId)}>{lang === 'fr' ? point.nameFr : point.name}</button>
                      </th>
                      <td className="p-2 text-end tabular-nums">{point.x}{unitSuffix(xMetric.unit)}</td>
                      <td className="p-2 text-end tabular-nums">{point.y}{unitSuffix(yMetric.unit)}</td>
                    </tr>)}
                  </tbody>
                </table>
              </details>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600 pt-1">
                {activeSectors.map((sec) => (
                  <span key={sec} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full inline-block"
                      style={{ backgroundColor: SECTOR_COLORS[sec] || '#334155' }}
                      aria-hidden="true"
                    />
                    <span>{sec}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Interactive Matrix / Barrier Network Container */}
      <details className="gc-card-accent overflow-hidden">
        <summary className="cursor-pointer min-h-11 px-4 py-3 font-semibold text-[#245E94] sm:px-5">
          {t(lang, 'More ways to compare', 'Autres façons de comparer')}
        </summary>
        <div className="p-4 sm:p-5 border-b border-[#d8e6f1] space-y-3 bg-[#f7fafd]/70">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0F1D2E]">
                {displayMode === 'matrix'
                  ? t(
                      lang,
                      'Compare measures across organizations',
                      'Comparer les mesures entre organisations'
                    )
                  : displayMode === 'network'
                  ? t(
                      lang,
                      'Map of links between measures',
                      'Carte des liens entre les mesures'
                    )
                  : displayMode === 'parallel'
                  ? t(
                      lang,
                      'Organizations across several measures',
                      'Les organisations selon plusieurs mesures'
                    )
                  : t(
                      lang,
                      'Compare selected organizations',
                      'Comparer les organisations sélectionnées'
                    )}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                {displayMode === 'matrix'
                  ? t(
                      lang,
                      `Click any colored cell to inspect departments across both datasets for ${getGroupLabel(filters.identityGroup, 'en')} (${filters.year}).`,
                      `Cliquez sur une cellule colorée pour tracer les ministères entre deux jeux de données pour ${getGroupLabel(filters.identityGroup, 'fr')} (${filters.year}).`
                    )
                  : displayMode === 'network'
                  ? t(
                      lang,
                      `Curved arcs connect metrics that move together (blue) or in opposite directions (crimson) with |r| ≥ 0.30. Select a link to plot those two measures above.`,
                      `Les arcs relient les indicateurs qui évoluent ensemble (bleu) ou en sens inverse (rouge) dès |r| ≥ 0,30. Sélectionnez un lien pour afficher les deux mesures dans le graphique ci-dessus.`
                    )
                  : displayMode === 'parallel'
                  ? t(
                      lang,
                      'Follow every department simultaneously across workforce share, hiring bias, discrimination, confidence in recourse and branch gaps.',
                      'Suivez chaque ministère sur plusieurs mesures d’équité à la fois pour repérer les obstacles cumulatifs.'
                    )
                  : t(
                      lang,
                      'Compare up to 3 federal organizations side-by-side across several measures and view plain-language contrasts.',
                      'Comparez jusqu’à 3 organisations côte à côte sur plusieurs mesures.'
                    )}
              </p>
              <details className="mt-3 text-xs text-[#486174]">
                <summary className="cursor-pointer font-semibold text-[#245E94]">
                  {t(lang, 'About these figures and the CSV', 'À propos des chiffres et du fichier CSV')}
                </summary>
                <p className="mt-2">
                  {t(lang,
                    'The workforce year does not change the date of every source. The 2025 workforce view includes the 2024 employee survey and the 2025 staffing survey. In the all-employee view, representation refers to racialized employees. The availability gap averages the available gaps for three groups. A blank is not zero.',
                    'L’année de l’effectif ne change pas la date de chaque source. La vue de l’effectif de 2025 comprend le sondage de 2024 auprès du personnel et le sondage de 2025 sur la dotation. Dans la vue d’ensemble, la représentation concerne le personnel racisé. L’écart de disponibilité est la moyenne des écarts disponibles pour trois groupes. Une case vide ne signifie pas zéro.')}
                </p>
                <p className="mt-2">
                  {t(lang,
                    'The old export used the wrong accommodation question. Verified satisfaction figures are separate in the Workplace accommodation view. A correlation shows an association between organization-level figures. It does not establish cause or describe individuals.',
                    'L’ancien fichier utilisait la mauvaise question sur l’adaptation. Les résultats vérifiés sur la satisfaction sont dans la vue Adaptation au travail. Une corrélation montre un lien entre des chiffres par organisation. Elle n’établit pas de cause et ne décrit pas les personnes.')}
                </p>
                <p className="mt-2">
                  <a className="underline" href={lang === 'fr'
                    ? 'https://open.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f'
                    : 'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f'}>
                    {t(lang, '2024 employee survey source (Subset 1, question 45)', 'Source du sondage de 2024 (sous-ensemble 1, question 45)')}
                  </a>
                </p>
              </details>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#eaf3fb] border border-[#b9cad8] rounded-md w-full lg:w-auto lg:shrink-0">
              {(
                [
                  { id: 'matrix', en: 'Table of links', fr: 'Tableau des liens' },
                  { id: 'network', en: 'Map of links', fr: 'Carte des liens' },
                  { id: 'parallel', en: 'Several measures', fr: 'Plusieurs mesures' },
                  { id: 'compare', en: 'Select organizations', fr: 'Choisir des organisations' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDisplayMode(tab.id)}
                  aria-pressed={displayMode === tab.id}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors whitespace-nowrap ${
                    displayMode === tab.id
                      ? 'bg-[#2D6099] text-white font-semibold'
                      : 'text-[#2d4d65] hover:text-[#173044]'
                  }`}
                >
                  {lang === 'fr' ? tab.fr : tab.en}
                </button>
              ))}
            </div>
          </div>

          {/* Preset correlation lenses (shown for Matrix & Network) */}
          {(displayMode === 'matrix' || displayMode === 'network') && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[#486174] mr-1">
                {t(lang, 'Suggested comparisons:', 'Comparaisons suggérées :')}
              </span>
              {PRESET_PAIRS.map((preset) => {
                const isSelected =
                  (selectedPair.xId === preset.xId && selectedPair.yId === preset.yId) ||
                  (selectedPair.xId === preset.yId && selectedPair.yId === preset.xId);
                return (
                  <button
                    key={`${preset.xId}-${preset.yId}`}
                    type="button"
                    onClick={() => onSelectPair(preset.xId, preset.yId)}
                    className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-[#2D6099] text-white border-[#2D6099]'
                        : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099]'
                    }`}
                  >
                    {lang === 'fr' ? preset.fr : preset.en}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {displayMode === 'parallel' ? (
          <ParallelLayersChart
            departments={departments}
            filters={filters}
            lang={lang}
            onOpenDepartment={onOpenDepartment}
          />
        ) : displayMode === 'compare' ? (
          <DepartmentComparator
            departments={departments}
            filters={filters}
            lang={lang}
            onOpenDepartment={onOpenDepartment}
          />
        ) : displayMode === 'matrix' ? (
          <div className="overflow-x-auto p-4">
            <table
              className="w-full border-separate border-spacing-1 text-xs"
              aria-label={t(lang, 'Correlation matrix table', 'Tableau de la matrice de corrélation')}
            >
              <thead>
                <tr>
                  <th className="text-left align-bottom pb-2 pr-2 font-medium text-slate-500 min-w-[146px]">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px]">
                      {(Object.keys(FAMILY_LABELS) as DatasetFamily[]).map((fam) => (
                        <span key={fam} className="inline-flex items-center gap-1 whitespace-nowrap">
                          <span
                            className="w-2 h-2 rounded-xs inline-block"
                            style={{ backgroundColor: FAMILY_LABELS[fam].dot }}
                            aria-hidden="true"
                          />
                          {lang === 'fr' ? FAMILY_LABELS[fam].fr : FAMILY_LABELS[fam].en}
                        </span>
                      ))}
                    </div>
                  </th>
                  {metrics.map((colM) => {
                    const isColHover = hoveredCell?.xId === colM.id;
                    const isColSel = selectedPair.xId === colM.id;
                    return (
                      <th
                        key={colM.id}
                        scope="col"
                        className={`pb-2 px-0.5 text-center align-bottom font-medium transition-colors min-w-[40px] ${
                          isColSel || isColHover ? 'text-[#0F2942] font-semibold' : 'text-slate-600'
                        }`}
                      >
                        <div className="flex flex-col items-center gap-1">
                          <span
                            className="text-[9.5px] leading-tight whitespace-nowrap"
                            title={lang === 'fr' ? colM.labelFr : colM.label}
                          >
                            {COMPACT_COL_LABELS[colM.id]?.[lang] ||
                              (lang === 'fr' ? colM.shortLabelFr : colM.shortLabel)}
                          </span>
                          <span
                            className="w-4 h-1 rounded-xs"
                            style={{ backgroundColor: FAMILY_LABELS[colM.family].dot }}
                            aria-hidden="true"
                          />
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {metrics.map((rowM) => {
                  const isRowHover = hoveredCell?.yId === rowM.id;
                  const isRowSel = selectedPair.yId === rowM.id;
                  return (
                    <tr key={rowM.id}>
                      <th
                        scope="row"
                        className={`text-left pr-3 py-0.5 font-medium whitespace-nowrap transition-colors ${
                          isRowSel || isRowHover ? 'text-[#0F2942] font-semibold' : 'text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-1.5 h-3.5 rounded-xs shrink-0"
                            style={{ backgroundColor: FAMILY_LABELS[rowM.family].dot }}
                            aria-hidden="true"
                          />
                          <span title={lang === 'fr' ? rowM.labelFr : rowM.label}>
                            {lang === 'fr' ? rowM.shortLabelFr : rowM.shortLabel}
                          </span>
                        </div>
                      </th>

                      {metrics.map((colM) => {
                        const cell = matrix[`${colM.id}__${rowM.id}`];
                        const isDiag = colM.id === rowM.id;
                        const isSelected =
                          selectedPair.xId === colM.id && selectedPair.yId === rowM.id;
                        const { bg, fg } = getCellStyle(cell?.r ?? null, isDiag);

                        return (
                          <td key={colM.id} className="p-0">
                            <button
                              type="button"
                              disabled={isDiag || cell?.r === null}
                              onClick={() => onSelectPair(colM.id, rowM.id)}
                              onMouseEnter={() => setHoveredCell({ xId: colM.id, yId: rowM.id })}
                              onMouseLeave={() => setHoveredCell(null)}
                              aria-label={`${colM.shortLabel} vs ${rowM.shortLabel}: ${
                                cell?.r !== null ? `r = ${cell.r.toFixed(2)}, n = ${cell.n}` : 'insufficient data'
                              }`}
                              className={`w-full h-8 rounded-xs font-mono text-[10px] tabular-nums flex flex-col items-center justify-center transition-transform duration-100 focus-visible:outline-2 focus-visible:outline-[#0F2942] ${
                                isDiag || cell?.r === null
                                  ? 'cursor-default opacity-80'
                                  : 'cursor-pointer hover:scale-[1.05]'
                              } ${isSelected ? 'ring-2 ring-[#0F1D2E] ring-offset-1 font-bold' : ''}`}
                              style={{ backgroundColor: bg, color: fg }}
                            >
                              <span>
                                {isDiag
                                  ? '1.00'
                                  : cell?.r !== null
                                  ? `${cell.r > 0 ? '+' : ''}${cell.r.toFixed(2)}`
                                  : '—'}
                              </span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#486174]">
              <span>
                {t(
                  lang,
                  'Blue = metrics rise together · Crimson = one rises as the other drops · — fewer than 4 paired organizations.',
                  'Bleu = évoluent ensemble · Rouge = évoluent en sens inverse · — moins de 4 organismes appariés.'
                )}
              </span>
              <div className="flex items-center gap-2 font-mono text-[#2d4d65]">
                <span>-1.0</span>
                <div
                  aria-hidden="true"
                  className="w-24 h-2 rounded-xs"
                  style={{
                    background:
                      'linear-gradient(90deg, #7f232e 0%, #d89aa1 25%, #f1f6f9 50%, #8db1d6 75%, #083c6b 100%)',
                  }}
                />
                <span>+1.0</span>
              </div>
            </div>
          </div>
        ) : (
          /* Interactive Barrier Network Chord/Web SVG */
          <div className="p-4 sm:p-5">
            <svg
              viewBox="0 0 700 410"
              className="w-full h-auto max-h-[420px] select-none"
              role="img"
              aria-label={t(lang, 'Interactive correlation network web', 'Réseau interactif des corrélations')}
            >
              {(() => {
                const cx = 350;
                const cy = 205;
                const R = 142;
                const nodes = metrics.map((m, idx) => {
                  const angle = (idx / metrics.length) * Math.PI * 2 - Math.PI / 2;
                  return {
                    metric: m,
                    x: cx + Math.cos(angle) * R,
                    y: cy + Math.sin(angle) * R,
                    lx: cx + Math.cos(angle) * (R + 18),
                    ly: cy + Math.sin(angle) * (R + 18),
                    angle,
                  };
                });

                return (
                  <>
                    <circle cx={cx} cy={cy} r={R} fill="none" stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 3" />

                    {/* Edges */}
                    {networkEdges.map((edge) => {
                      const a = nodes[edge.fromIdx];
                      const b = nodes[edge.toIdx];
                      const isSel =
                        (selectedPair.xId === edge.xId && selectedPair.yId === edge.yId) ||
                        (selectedPair.xId === edge.yId && selectedPair.yId === edge.xId);
                      const isHighlighted =
                        hoveredNodeId === null ||
                        hoveredNodeId === edge.xId ||
                        hoveredNodeId === edge.yId;
                      const strokeW = Math.max(1.2, Math.abs(edge.r) * 5.2);
                      const color = edge.r > 0 ? '#2D6099' : '#B23844';
                      const dPath = `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`;
                      return (
                        <path
                          key={`${edge.xId}-${edge.yId}`}
                          d={dPath}
                          fill="none"
                          stroke={color}
                          strokeWidth={isSel ? strokeW + 1.5 : strokeW}
                          strokeOpacity={isSel ? 0.95 : isHighlighted ? 0.48 : 0.08}
                          className="cursor-pointer transition-opacity duration-150"
                          onClick={() => onSelectPair(edge.xId, edge.yId)}
                        >
                          <title>
                            {`${a.metric.shortLabel} × ${b.metric.shortLabel}: ${t(lang, 'link strength', 'force du lien')} ${Math.round(Math.abs(edge.r) * 100)}% (${edge.n} ${t(lang, 'organizations', 'organisations')})`}
                          </title>
                        </path>
                      );
                    })}

                    {/* Nodes & Labels */}
                    {nodes.map((node) => {
                      const isHover = hoveredNodeId === node.metric.id;
                      const isSel =
                        selectedPair.xId === node.metric.id || selectedPair.yId === node.metric.id;
                      const anchor =
                        Math.cos(node.angle) > 0.2
                          ? 'start'
                          : Math.cos(node.angle) < -0.2
                          ? 'end'
                          : 'middle';
                      return (
                        <g
                          key={node.metric.id}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredNodeId(node.metric.id)}
                          onMouseLeave={() => setHoveredNodeId(null)}
                        >
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r={isHover || isSel ? 7.5 : 5.5}
                            fill={FAMILY_LABELS[node.metric.family].dot}
                            stroke="#FFFFFF"
                            strokeWidth="1.5"
                          />
                          <text
                            x={node.lx}
                            y={node.ly + 3.5}
                            textAnchor={anchor}
                            className={`text-[10px] ${
                              isHover || isSel
                                ? 'fill-[#0F1D2E] font-bold'
                                : 'fill-slate-600 font-medium'
                            }`}
                          >
                            {COMPACT_COL_LABELS[node.metric.id]?.[lang] || node.metric.shortLabel}
                          </text>
                        </g>
                      );
                    })}
                  </>
                );
              })()}
            </svg>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#486174] pt-2 border-t border-[#e3edf6]">
              <span>
                {t(
                  lang,
                  `Showing ${networkEdges.length} moderate-to-strong links. Thicker curves mean stronger relationships across organizations.`,
                  `${networkEdges.length} liens modérés à forts affichés. Les courbes plus épaisses indiquent un lien plus fort entre organisations.`
                )}
              </span>
              <span className="font-mono text-[#486174]">
                <span className="text-[#0a5795] font-semibold">— {t(lang, 'Rise together', 'Même sens')}</span>
                {' · '}
                <span className="text-[#9c3442] font-semibold">— {t(lang, 'Move oppositely', 'Sens opposé')}</span>
              </span>
            </div>
          </div>
        )}
      </details>
    </div>
  );
}
