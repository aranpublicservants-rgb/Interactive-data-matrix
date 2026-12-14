import { useState } from 'react';
import {
  CorrelationCell,
  DashboardFilters,
  DatasetFamily,
  Language,
  MetricDefinition,
  ScatterPoint,
} from '../types/equity';
import { getGroupLabel, t } from '../utils/i18n';

interface CorrelationMatrixViewProps {
  metrics: MetricDefinition[];
  matrix: Record<string, CorrelationCell>;
  selectedPair: { xId: string; yId: string };
  filters: DashboardFilters;
  lang: Language;
  onSelectPair: (xId: string, yId: string) => void;
  onOpenDepartment: (deptId: string) => void;
}

const FAMILY_LABELS: Record<DatasetFamily, { en: string; fr: string; dot: string }> = {
  tbs: { en: 'TBS Workforce', fr: 'Effectif SCT', dot: '#1D4ED8' },
  pses: { en: 'PSES 2024', fr: 'SAFF 2024', dot: '#0F766E' },
  snps: { en: 'SNPS 2025', fr: 'SDIP 2025', dot: '#B45309' },
  branch: { en: 'Branch Q65', fr: 'Directions Q65', dot: '#9F1239' },
};

const SECTOR_COLORS: Record<string, string> = {
  'Economic, Social & Infrastructure': '#0F4C81',
  'Central Agencies & Operations': '#0F766E',
  'Justice, Security & Border': '#B91C1C',
  'Regulators & Specialized Agencies': '#6D28D9',
  'Indigenous, Culture & Heritage': '#B45309',
  'Environment & Natural Resources': '#15803D',
  'Health & Public Safety': '#0369A1',
  'Defence & Foreign Affairs': '#475569',
};

const PRESET_PAIRS: Array<{ xId: string; yId: string; en: string; fr: string }> = [
  {
    xId: 'snps_sta14a',
    yId: 'pses_q65',
    en: 'Staffing Bias × Discrimination',
    fr: 'Préjugés dotation × Discrimination',
  },
  {
    xId: 'pses_q42',
    yId: 'pses_q58',
    en: 'Recourse Safety × Harassment',
    fr: 'Recours × Harcèlement',
  },
  {
    xId: 'snps_sta13',
    yId: 'pses_q45',
    en: 'Bias Reduction × Promotion',
    fr: 'Réduction préjugés × Promotion',
  },
  {
    xId: 'rep',
    yId: 'pses_q24',
    en: 'Representation × Racism Safety',
    fr: 'Représentation × Parler racisme',
  },
  {
    xId: 'wfa_gap',
    yId: 'branch_max_gap',
    en: 'WFA Gap × Branch Q65 Peak',
    fr: 'Écart DMT × Pic Q65 directions',
  },
];

const COMPACT_COL_LABELS: Record<string, { en: string; fr: string }> = {
  rep: { en: 'Rep %', fr: 'Rép. %' },
  wfa_gap: { en: 'WFA Gap', fr: 'Écart DMT' },
  pses_q65: { en: 'Q65 Discr.', fr: 'Q65 Discr.' },
  pses_q58: { en: 'Q58 Harass.', fr: 'Q58 Harc.' },
  pses_q42: { en: 'Q42 Recourse', fr: 'Q42 Recours' },
  pses_q24: { en: 'Q24 Racism', fr: 'Q24 Racisme' },
  pses_q45: { en: 'Q45 Promo.', fr: 'Q45 Promo.' },
  pses_q49: { en: 'Q49 Anti-Rac.', fr: 'Q49 Antirac.' },
  snps_sta14a: { en: 'STA_14A Bias', fr: 'STA_14A Préj.' },
  snps_sta13: { en: 'STA_13 Fair', fr: 'STA_13 Équit.' },
  branch_max_gap: { en: 'Branch Q65', fr: 'Dir. Q65' },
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
  if (isDiagonal) return { bg: '#E2E8F0', fg: '#475569' };
  if (r === null) return { bg: '#F8FAFC', fg: '#94A3B8' };

  const mag = Math.min(1, Math.abs(r));
  if (r >= 0) {
    // Diverging teal-blue scale for positive correlation
    if (mag >= 0.7) return { bg: '#0F5C6E', fg: '#FFFFFF' };
    if (mag >= 0.5) return { bg: '#187B8C', fg: '#FFFFFF' };
    if (mag >= 0.3) return { bg: '#7FC2CC', fg: '#0F1D2E' };
    if (mag >= 0.15) return { bg: '#CBE7EB', fg: '#0F1D2E' };
    return { bg: '#F1F5F9', fg: '#475569' };
  } else {
    // Diverging crimson-rust scale for inverse correlation
    if (mag >= 0.7) return { bg: '#991B1B', fg: '#FFFFFF' };
    if (mag >= 0.5) return { bg: '#C23B2B', fg: '#FFFFFF' };
    if (mag >= 0.3) return { bg: '#E89B90', fg: '#0F1D2E' };
    if (mag >= 0.15) return { bg: '#F6D5D0', fg: '#0F1D2E' };
    return { bg: '#F1F5F9', fg: '#475569' };
  }
}

export function CorrelationMatrixView({
  metrics,
  matrix,
  selectedPair,
  filters,
  lang,
  onSelectPair,
  onOpenDepartment,
}: CorrelationMatrixViewProps) {
  const [hoveredCell, setHoveredCell] = useState<{ xId: string; yId: string } | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<ScatterPoint | null>(null);

  const metricById = new Map(metrics.map((m) => [m.id, m]));
  const activeCell =
    matrix[`${selectedPair.xId}__${selectedPair.yId}`] ||
    matrix[`${metrics[0].id}__${metrics[2].id}`];
  const xMetric = metricById.get(activeCell.xId) || metrics[0];
  const yMetric = metricById.get(activeCell.yId) || metrics[2];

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

  // Regression line endpoints clamped inside plot bounds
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

  return (
    <div className="space-y-6">
      {/* Interactive Matrix Container */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0F1D2E]">
                {t(
                  lang,
                  'Cross-Dataset Correlation Matrix (Pearson r)',
                  'Matrice de corrélation inter-jeux de données (Pearson r)'
                )}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                {t(
                  lang,
                  `Click any cell to plot departments across both datasets for ${getGroupLabel(filters.identityGroup, 'en')} (${filters.year}).`,
                  `Cliquez sur une cellule pour tracer les ministères entre deux jeux de données pour ${getGroupLabel(filters.identityGroup, 'fr')} (${filters.year}).`
                )}
              </p>
            </div>

            {/* Color legend */}
            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-600 shrink-0">
              <span>-1.0</span>
              <div
                aria-hidden="true"
                className="w-28 h-2.5 rounded-xs"
                style={{
                  background:
                    'linear-gradient(90deg, #991B1B 0%, #E89B90 25%, #F1F5F9 50%, #7FC2CC 75%, #0F5C6E 100%)',
                }}
              />
              <span>+1.0</span>
            </div>
          </div>

          {/* Preset correlation lenses */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1">
              {t(lang, 'Quick pairs:', 'Paires rapides :')}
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
                      ? 'bg-[#0F2942] text-white border-[#0F2942]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {lang === 'fr' ? preset.fr : preset.en}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Matrix Grid */}
        <div className="overflow-x-auto p-4">
          <table
            className="w-full border-separate border-spacing-1 text-xs"
            aria-label={t(lang, 'Correlation matrix table', 'Tableau de la matrice de corrélation')}
          >
            <thead>
              <tr>
                <th className="text-left align-bottom pb-2 pr-3 font-medium text-slate-500 min-w-[175px]">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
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
                      className={`pb-2 px-0.5 text-center align-bottom font-medium transition-colors min-w-[54px] ${
                        isColSel || isColHover ? 'text-[#0F2942] font-semibold' : 'text-slate-600'
                      }`}
                    >
                      <div className="flex flex-col items-center gap-1">
                        <span
                          className="text-[10px] leading-tight whitespace-nowrap"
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
                      className={`text-left pr-3 py-1 font-medium whitespace-nowrap transition-colors ${
                        isRowSel || isRowHover ? 'text-[#0F2942] font-semibold' : 'text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-1.5 h-4 rounded-xs shrink-0"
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
                            className={`w-full h-10 rounded-xs font-mono text-[11px] tabular-nums flex flex-col items-center justify-center transition-transform duration-100 focus-visible:outline-2 focus-visible:outline-[#0F2942] ${
                              isDiag || cell?.r === null
                                ? 'cursor-default opacity-80'
                                : 'cursor-pointer hover:scale-[1.04]'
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
                            {!isDiag && cell?.pBand !== 'n.s.' && cell?.pBand !== 'insufficient' && (
                              <span className="text-[9px] opacity-85 leading-none">
                                {cell.pBand === 'p < 0.001'
                                  ? '***'
                                  : cell.pBand === 'p < 0.01'
                                  ? '**'
                                  : '*'}
                              </span>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              {t(
                lang,
                'Significance: * p < 0.05 · ** p < 0.01 · *** p < 0.001 · — fewer than 4 paired organizations.',
                'Significativité : * p < 0,05 · ** p < 0,01 · *** p < 0,001 · — moins de 4 organisations appariées.'
              )}
            </span>
            <span>
              {t(
                lang,
                'Correlation identifies co-occurring systemic patterns; not standalone proof of causation.',
                'La corrélation révèle des schémas systémiques concomitants, sans prouver à elle seule la causalité.'
              )}
            </span>
          </div>
        </div>
      </section>

      {/* Synchronized Scatter & Regression Drill-Down */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-slate-500">
              {t(lang, 'Selected Pair Drill-Down', 'Analyse détaillée de la paire sélectionnée')} ·{' '}
              {FAMILY_LABELS[xMetric.family][lang]} × {FAMILY_LABELS[yMetric.family][lang]}
            </div>
            <h3 className="mt-0.5 font-display text-base font-bold text-[#0F1D2E]">
              {lang === 'fr'
                ? `${xMetric.labelFr} vs. ${yMetric.labelFr}`
                : `${xMetric.label} vs. ${yMetric.label}`}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-slate-700">
            <div>
              <span className="text-slate-500">r = </span>
              <span className="font-semibold text-[#0F1D2E]">
                {activeCell.r !== null
                  ? `${activeCell.r > 0 ? '+' : ''}${activeCell.r.toFixed(3)}`
                  : '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">R² = </span>
              <span className="font-semibold text-[#0F1D2E]">
                {activeCell.rSquared !== null ? `${Math.round(activeCell.rSquared * 100)}%` : '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">n = </span>
              <span className="font-semibold text-[#0F1D2E]">{activeCell.n}</span>
            </div>
            <span className="text-slate-600">{activeCell.pBand}</span>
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
                  {/* Gridlines */}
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

                  {/* Mean crosshairs */}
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

                  {/* OLS Regression Trendline */}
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

                  {/* Axis labels */}
                  <text
                    x={pad.left + plotW / 2}
                    y={svgH - 6}
                    textAnchor="middle"
                    className="fill-slate-700 text-[11px] font-medium"
                  >
                    {lang === 'fr' ? xMetric.shortLabelFr : xMetric.shortLabel} ({xMetric.unit})
                  </text>
                  <text
                    x={14}
                    y={pad.top + plotH / 2}
                    textAnchor="middle"
                    transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
                    className="fill-slate-700 text-[11px] font-medium"
                  >
                    {lang === 'fr' ? yMetric.shortLabelFr : yMetric.shortLabel} ({yMetric.unit})
                  </text>

                  {/* Department scatter points */}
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

                {/* Hover readout bar (fixed below SVG to avoid covering points) */}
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
                        {xMetric.shortLabel}: <strong>{hoveredPoint.x}{xMetric.unit}</strong> ·{' '}
                        {yMetric.shortLabel}: <strong>{hoveredPoint.y}{yMetric.unit}</strong> ·{' '}
                        <span className={hoveredPoint.isOutlier ? 'text-[#B91C1C] font-semibold' : ''}>
                          z = ({hoveredPoint.zX > 0 ? '+' : ''}{hoveredPoint.zX}, {hoveredPoint.zY > 0 ? '+' : ''}{hoveredPoint.zY})
                        </span>
                      </div>
                    </>
                  ) : (
                    <span className="text-slate-500">
                      {t(
                        lang,
                        'Hover any circle to inspect exact values and z-scores; click a department to open its full equity & branch dossier. Dashed crimson rings mark statistical outliers (|z| ≥ 1.85).',
                        'Survolez un point pour voir les valeurs et scores z; cliquez sur un ministère pour ouvrir son dossier complet. Les anneaux rouges en pointillés signalent les anomalies statistiques.'
                      )}
                    </span>
                  )}
                </div>
              </div>

              {/* Sector legend */}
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
    </div>
  );
}
