import { useMemo, useState } from 'react';
import {
  DashboardFilters,
  DepartmentRecord,
  Language,
} from '../types/equity';
import { extractDepartmentMetric } from '../utils/analytics';
import { getShortDeptName } from '../utils/predictive';
import { getGroupLabel, t } from '../utils/i18n';

interface ParallelLayersChartProps {
  departments: DepartmentRecord[];
  filters: DashboardFilters;
  lang: Language;
  onOpenDepartment: (deptId: string) => void;
}

const AXES = [
  { id: 'rep', en: 'Workforce %', fr: 'Effectif %', unit: '%', higherIsBarrier: false },
  { id: 'snps_sta14a', en: 'Hiring Bias', fr: 'Préj. dot.', unit: '%', higherIsBarrier: true },
  { id: 'pses_q65', en: 'Discrimination', fr: 'Discrimination', unit: '%', higherIsBarrier: true },
  { id: 'pses_q42', en: 'Safe Complaints', fr: 'Recours sûrs', unit: '%', higherIsBarrier: false },
  { id: 'dta_sat_gap', en: 'Accomm. Gap', fr: 'Écart adapt.', unit: ' pts', higherIsBarrier: false },
  { id: 'branch_max_gap', en: 'Branch Peak', fr: 'Pic direction', unit: ' pts', higherIsBarrier: true },
] as const;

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

export function ParallelLayersChart({
  departments,
  filters,
  lang,
  onOpenDepartment,
}: ParallelLayersChartProps) {
  const [highlightSector, setHighlightSector] = useState<string>('All');
  const [hoveredDeptId, setHoveredDeptId] = useState<string | null>(null);

  const { rows, ranges, sectors } = useMemo(() => {
    const rawRows = departments.map((d) => {
      const vals = AXES.map((ax) =>
        extractDepartmentMetric(d, ax.id, filters.identityGroup, filters.year)
      );
      const validCount = vals.filter((v) => v !== null).length;
      return { dept: d, vals, validCount };
    }).filter((r) => r.validCount >= 3);

    const axisRanges = AXES.map((_, idx) => {
      const vs = rawRows
        .map((r) => r.vals[idx])
        .filter((v): v is number => v !== null);
      const lo = vs.length ? Math.min(...vs) : 0;
      const hi = vs.length ? Math.max(...vs) : 100;
      return { lo, hi: hi === lo ? lo + 1 : hi };
    });

    const uniqueSectors = [...new Set(rawRows.map((r) => r.dept.sector))].sort();
    return { rows: rawRows, ranges: axisRanges, sectors: uniqueSectors };
  }, [departments, filters.identityGroup, filters.year]);

  const svgW = 760;
  const svgH = 340;
  const pad = { top: 38, right: 34, bottom: 32, left: 34 };
  const plotW = svgW - pad.left - pad.right;
  const plotH = svgH - pad.top - pad.bottom;

  const axisX = (idx: number) => pad.left + (idx / (AXES.length - 1)) * plotW;
  const axisY = (idx: number, val: number) => {
    const { lo, hi } = ranges[idx];
    const tNorm = (val - lo) / (hi - lo);
    return pad.top + plotH - tNorm * plotH;
  };

  const hoveredRow = rows.find((r) => r.dept.id === hoveredDeptId) || null;

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="text-slate-600 max-w-2xl">
          {t(
            lang,
            `Each ribbon traces one federal organization simultaneously across 6 separate equity layers for ${getGroupLabel(filters.identityGroup, 'en')} (${filters.year}). Hover any ribbon to trace its full profile, or click to open its dossier.`,
            `Chaque ruban suit une organisation fédérale à travers 6 couches d’équité pour ${getGroupLabel(filters.identityGroup, 'fr')} (${filters.year}).`
          )}
        </p>

        <label className="flex items-center gap-1.5 text-slate-600 shrink-0">
          <span>{t(lang, 'Highlight sector:', 'Secteur :')}</span>
          <select
            value={highlightSector}
            onChange={(e) => setHighlightSector(e.target.value)}
            className="bg-slate-50 border border-slate-300 rounded px-2 py-1 text-xs font-medium text-[#0F1D2E]"
          >
            <option value="All">{t(lang, 'All sectors', 'Tous les secteurs')}</option>
            {sectors.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>

      {rows.length < 3 ? (
        <div className="py-12 text-center text-xs text-slate-500">
          {t(
            lang,
            'Broaden your active filters to compare at least 3 organizations across parallel layers.',
            'Élargissez vos filtres pour comparer au moins 3 organisations.'
          )}
        </div>
      ) : (
        <>
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto max-h-[360px] select-none"
            role="img"
            aria-label={t(lang, '6-axis multi-layer parallel coordinates chart', 'Graphique en coordonnées parallèles à 6 axes')}
          >
            {/* Axis vertical guide rails & top/bottom bounds */}
            {AXES.map((ax, idx) => {
              const x = axisX(idx);
              const r = ranges[idx];
              return (
                <g key={ax.id}>
                  <line
                    x1={x}
                    y1={pad.top}
                    x2={x}
                    y2={pad.top + plotH}
                    stroke="#CBD5E1"
                    strokeWidth="1.5"
                  />
                  <text
                    x={x}
                    y={16}
                    textAnchor="middle"
                    className="fill-[#0F1D2E] text-[10.5px] font-bold"
                  >
                    {lang === 'fr' ? ax.fr : ax.en}
                  </text>
                  <text
                    x={x}
                    y={30}
                    textAnchor="middle"
                    className="fill-slate-500 text-[9.5px] font-mono"
                  >
                    {r.hi.toFixed(1)}
                    {ax.unit}
                  </text>
                  <text
                    x={x}
                    y={pad.top + plotH + 16}
                    textAnchor="middle"
                    className="fill-slate-500 text-[9.5px] font-mono"
                  >
                    {r.lo.toFixed(1)}
                    {ax.unit}
                  </text>
                </g>
              );
            })}

            {/* Department Ribbons */}
            {rows.map((row) => {
              const isHover = hoveredDeptId === row.dept.id;
              const isSectorMatch =
                highlightSector === 'All' || row.dept.sector === highlightSector;
              const color = SECTOR_COLORS[row.dept.sector] || '#334155';

              // Build continuous segments skipping nulls
              const segs: string[] = [];
              let current: string[] = [];
              row.vals.forEach((v, idx) => {
                if (v !== null) {
                  current.push(`${axisX(idx).toFixed(1)},${axisY(idx, v).toFixed(1)}`);
                } else if (current.length > 0) {
                  if (current.length >= 2) segs.push(current.join(' '));
                  current = [];
                }
              });
              if (current.length >= 2) segs.push(current.join(' '));

              const strokeOpacity = isHover
                ? 0.98
                : hoveredDeptId
                ? 0.08
                : isSectorMatch
                ? 0.42
                : 0.08;
              const strokeWidth = isHover ? 3 : isSectorMatch ? 1.5 : 1;

              return (
                <g
                  key={row.dept.id}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredDeptId(row.dept.id)}
                  onMouseLeave={() => setHoveredDeptId(null)}
                  onClick={() => onOpenDepartment(row.dept.id)}
                >
                  {segs.map((pts, sIdx) => (
                    <polyline
                      key={sIdx}
                      points={pts}
                      fill="none"
                      stroke={color}
                      strokeWidth={strokeWidth}
                      strokeOpacity={strokeOpacity}
                      strokeLinejoin="round"
                    />
                  ))}
                  {isHover &&
                    row.vals.map((v, idx) =>
                      v !== null ? (
                        <circle
                          key={idx}
                          cx={axisX(idx)}
                          cy={axisY(idx, v)}
                          r={4.2}
                          fill={color}
                          stroke="#FFFFFF"
                          strokeWidth="1.5"
                        />
                      ) : null
                    )}
                </g>
              );
            })}
          </svg>

          {/* Hover Inspection Strip */}
          <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md flex flex-wrap items-center justify-between gap-2 text-xs">
            {hoveredRow ? (
              <>
                <div className="font-semibold text-[#0F1D2E]">
                  {getShortDeptName(hoveredRow.dept)} ·{' '}
                  <span className="font-normal text-slate-600">
                    {lang === 'fr' ? hoveredRow.dept.nameFr : hoveredRow.dept.name}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-700 tabular-nums">
                  {AXES.map((ax, idx) => (
                    <span key={ax.id}>
                      <span className="text-slate-500">{lang === 'fr' ? ax.fr : ax.en}: </span>
                      <strong>
                        {hoveredRow.vals[idx] !== null
                          ? `${hoveredRow.vals[idx]}${ax.unit}`
                          : '—'}
                      </strong>
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <span className="text-slate-500">
                {t(
                  lang,
                  `Tracing ${rows.length} federal organizations across 6 equity layers. Notice how Justice/Border ribbons (crimson) often peak simultaneously on Hiring Bias, Discrimination, and Branch Hotspots while dipping on Safe Recourse.`,
                  `Suivi de ${rows.length} organisations sur 6 couches d’équité. Survolez un ruban ou cliquez pour ouvrir son dossier.`
                )}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
