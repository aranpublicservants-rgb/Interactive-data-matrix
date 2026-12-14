import { useMemo, useState } from 'react';
import {
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityGroupKey,
  Language,
} from '../types/equity';
import { AVAILABLE_YEARS } from '../utils/analytics';
import { t } from '../utils/i18n';

interface TimelinesViewProps {
  snapshot: GcEquitySnapshot;
  departments: DepartmentRecord[];
  activeYear: number;
  identityGroup: IdentityGroupKey;
  lang: Language;
  onSelectYear: (year: number) => void;
}

const SALARY_SERIES = [
  { key: 'nonVm', en: 'Non-Visible Minority', fr: 'Non-minorité visible', color: '#475569' },
  { key: 'all', en: 'All Employees', fr: 'Tous les employés', color: '#0F2942' },
  { key: 'pwd', en: 'Persons with Disabilities', fr: 'Personnes en sit. handicap', color: '#0F766E' },
  { key: 'vm', en: 'Racialized / Visible Minority', fr: 'Employés racisés', color: '#1D4ED8' },
  { key: 'indigenous', en: 'Indigenous', fr: 'Autochtones', color: '#B45309' },
  { key: 'black', en: 'Black Employees', fr: 'Employés noirs', color: '#B91C1C' },
] as const;

export function TimelinesView({
  snapshot,
  departments,
  activeYear,
  identityGroup,
  lang,
  onSelectYear,
}: TimelinesViewProps) {
  const [scopeDeptId, setScopeDeptId] = useState<string>('public-service');
  const [repGroup, setRepGroup] = useState<'v' | 'i' | 'd' | 'b'>(
    identityGroup === 'ind'
      ? 'i'
      : identityGroup === 'pwd'
      ? 'd'
      : identityGroup === 'black'
      ? 'b'
      : 'v'
  );

  const selectedDept = useMemo(
    () => departments.find((d) => d.id === scopeDeptId) || null,
    [departments, scopeDeptId]
  );

  // Build 2017-2025 representation vs WFA points
  const repSeries = useMemo(() => {
    const yrs = [...AVAILABLE_YEARS];
    if (selectedDept) {
      return yrs.map((yr) => {
        const entry = selectedDept.repHistory?.[String(yr)];
        const rep =
          repGroup === 'v'
            ? entry?.v ?? null
            : repGroup === 'i'
            ? entry?.i ?? null
            : repGroup === 'd'
            ? entry?.d ?? null
            : entry?.b ?? null;
        const wfa =
          repGroup === 'v'
            ? entry?.vWfa ?? null
            : repGroup === 'i'
            ? entry?.iWfa ?? null
            : repGroup === 'd'
            ? entry?.dWfa ?? null
            : null;
        return { year: yr, rep, wfa };
      });
    }
    // Public service benchmark from HIST + 2025 CPA/WFA
    const hist = snapshot.publicServiceBenchmark.hist;
    const wfa25 = snapshot.publicServiceBenchmark.wfa;
    return yrs.map((yr) => {
      const idx = hist.years.indexOf(yr);
      let rep: number | null = null;
      if (idx >= 0) {
        if (repGroup === 'v') rep = hist.v[idx] ?? null;
        else if (repGroup === 'i') rep = hist.i[idx] ?? null;
        else if (repGroup === 'd') rep = hist.d[idx] ?? null;
      }
      if (repGroup === 'b') {
        // Average across departments with Black history for that year
        const vals = snapshot.departments
          .map((d) => d.repHistory?.[String(yr)]?.b)
          .filter((v): v is number => v !== null && v !== undefined);
        rep = vals.length
          ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1))
          : null;
      }
      const wfa = repGroup === 'b' ? null : (wfa25?.[repGroup] ?? null);
      return { year: yr, rep, wfa };
    });
  }, [selectedDept, repGroup, snapshot]);

  const plottedSeries = useMemo(() => {
    const withRep = repSeries.filter((p) => p.rep !== null);
    return withRep.length >= 2 ? withRep : repSeries;
  }, [repSeries]);

  // SVG chart helper for Representation vs WFA
  const rW = 620;
  const rH = 240;
  const rPad = { top: 20, right: 24, bottom: 34, left: 46 };
  const rPlotW = rW - rPad.left - rPad.right;
  const rPlotH = rH - rPad.top - rPad.bottom;

  const repNums = plottedSeries.flatMap((p) => [p.rep, p.wfa]).filter((v): v is number => v !== null);
  const rMin = repNums.length ? Math.max(0, Math.floor(Math.min(...repNums) - 2)) : 0;
  const rMax = repNums.length ? Math.ceil(Math.max(...repNums) + 2) : 30;
  const firstYr = plottedSeries[0]?.year ?? AVAILABLE_YEARS[0];
  const lastYr = plottedSeries[plottedSeries.length - 1]?.year ?? AVAILABLE_YEARS[AVAILABLE_YEARS.length - 1];
  const rxScale = (yr: number) =>
    rPad.left + ((yr - firstYr) / Math.max(1, lastYr - firstYr)) * rPlotW;
  const ryScale = (v: number) => rPad.top + rPlotH - ((v - rMin) / Math.max(1, rMax - rMin)) * rPlotH;

  const repPath = plottedSeries
    .filter((p) => p.rep !== null)
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${rxScale(p.year).toFixed(1)} ${ryScale(p.rep!).toFixed(1)}`)
    .join(' ');
  const wfaPath = plottedSeries
    .filter((p) => p.wfa !== null)
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${rxScale(p.year).toFixed(1)} ${ryScale(p.wfa!).toFixed(1)}`)
    .join(' ');

  // Salary medians chart
  const salRows = snapshot.salaryMedians;
  const sMin = 62000;
  const sMax = 96000;
  const sxScale = (yr: number) =>
    rPad.left + ((yr - 2017) / Math.max(1, 2025 - 2017)) * rPlotW;
  const syScale = (v: number) => rPad.top + rPlotH - ((v - sMin) / (sMax - sMin)) * rPlotH;

  // Disproportionality Index for activeYear (clamped to available years in salaryDI)
  const diYears = [...new Set(snapshot.salaryDI.map((r) => r.year))].sort();
  const diYear = diYears.includes(activeYear) ? activeYear : diYears[diYears.length - 1];
  const diSlice = snapshot.salaryDI.filter((r) => r.year === diYear);

  // Executive pipeline EX-01..EX-05
  const exLevels = snapshot.publicServiceBenchmark.exLevels;
  const exLabels = ['EX-01', 'EX-02', 'EX-03', 'EX-04', 'EX-05'];

  // 2025 Hiring / Promotion / Separation Flows
  const flow25 = snapshot.publicServiceBenchmark.flow25;
  const flowGroups: Array<{ key: string; en: string; fr: string }> = [
    { key: 'w', en: 'Women', fr: 'Femmes' },
    { key: 'i', en: 'Indigenous', fr: 'Autochtones' },
    { key: 'd', en: 'Persons with Disabilities', fr: 'Personnes en sit. handicap' },
    { key: 'v', en: 'Racialized / Visible Minority', fr: 'Employés racisés' },
    { key: 'black', en: 'Black Employees', fr: 'Employés noirs' },
  ];

  return (
    <div className="space-y-6">
      {/* Section 1: 2017-2025 Representation vs WFA Trajectory */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F1D2E]">
              {t(
                lang,
                '2017–2025 Workforce Representation vs. Workforce Availability (WFA)',
                'Représentation (2017–2025) par rapport à la disponibilité sur le marché du travail (DMT)'
              )}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {t(
                lang,
                'Track multi-year representation trajectories against published WFA benchmarks. Click any year point to sync the timeline.',
                'Suivez l’évolution pluriannuelle par rapport aux repères de la DMT. Cliquez sur une année pour synchroniser la chronologie.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t(lang, 'Select department timeline', 'Choisir un ministère')}
              value={scopeDeptId}
              onChange={(e) => setScopeDeptId(e.target.value)}
              className="h-8 px-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md max-w-[230px]"
            >
              <option value="public-service">
                {t(lang, 'Core Public Administration (Overall)', 'Administration publique centrale (Global)')}
              </option>
              {departments
                .filter((d) => Object.keys(d.repHistory).length > 0)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {lang === 'fr' ? d.nameFr : d.name}
                  </option>
                ))}
            </select>

            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
              {(
                [
                  { id: 'v', en: 'Racialized', fr: 'Racisés' },
                  { id: 'i', en: 'Indigenous', fr: 'Autochtones' },
                  { id: 'd', en: 'Disabilities', fr: 'Handicap' },
                  { id: 'b', en: 'Black', fr: 'Noirs' },
                ] as const
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setRepGroup(g.id)}
                  className={`px-2 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                    repGroup === g.id
                      ? 'bg-white text-[#0F2942] font-semibold shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {lang === 'fr' ? g.fr : g.en}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
          <div className="lg:col-span-2">
            <svg viewBox={`0 0 ${rW} ${rH}`} className="w-full h-auto" role="img" aria-label="2017 to 2025 representation chart">
              {[0, 0.25, 0.5, 0.75, 1].map((f, idx) => {
                const v = rMin + f * (rMax - rMin);
                const y = ryScale(v);
                return (
                  <g key={idx}>
                    <line x1={rPad.left} y1={y} x2={rPad.left + rPlotW} y2={y} stroke="#E2E8F0" />
                    <text x={rPad.left - 8} y={y + 3.5} textAnchor="end" className="fill-slate-500 text-[10px] font-mono">
                      {v.toFixed(0)}%
                    </text>
                  </g>
                );
              })}

              {/* Active Year vertical marker */}
              {activeYear >= firstYr && activeYear <= lastYr && (
                <line
                  x1={rxScale(activeYear)}
                  y1={rPad.top}
                  x2={rxScale(activeYear)}
                  y2={rPad.top + rPlotH}
                  stroke="#0F2942"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.45"
                />
              )}

              {wfaPath && (
                <path
                  d={wfaPath}
                  fill="none"
                  stroke="#B45309"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
              )}
              {repPath && (
                <path d={repPath} fill="none" stroke="#0F2942" strokeWidth="2.5" />
              )}

              {plottedSeries.map((pt) => {
                const cx = rxScale(pt.year);
                return (
                  <g
                    key={pt.year}
                    className="cursor-pointer"
                    onClick={() => onSelectYear(pt.year)}
                  >
                    <text
                      x={cx}
                      y={rPad.top + rPlotH + 18}
                      textAnchor="middle"
                      className={`text-[10px] font-mono ${
                        pt.year === activeYear ? 'fill-[#0F2942] font-bold' : 'fill-slate-500'
                      }`}
                    >
                      {pt.year}
                    </text>
                    {pt.rep !== null && (
                      <circle
                        cx={cx}
                        cy={ryScale(pt.rep)}
                        r={pt.year === activeYear ? 5.5 : 3.5}
                        fill={pt.year === activeYear ? '#0F2942' : '#FFFFFF'}
                        stroke="#0F2942"
                        strokeWidth="2"
                      />
                    )}
                    {pt.wfa !== null && (
                      <circle
                        cx={cx}
                        cy={ryScale(pt.wfa)}
                        r={pt.year === activeYear ? 4.5 : 2.5}
                        fill="#B45309"
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-[#0F2942] inline-block" aria-hidden="true" />
                {t(lang, 'Workforce Representation %', 'Représentation de l’effectif (%)')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 border-t-2 border-dashed border-[#B45309] inline-block" aria-hidden="true" />
                {t(lang, 'Workforce Availability (WFA) Benchmark %', 'Disponibilité sur le marché du travail (DMT %)')}
              </span>
            </div>
          </div>

          {/* Year Readout Panel */}
          <div className="border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-5 space-y-3">
            <div className="text-xs font-medium text-slate-500">
              {t(lang, `Selected Year Snapshot (${activeYear})`, `Aperçu de l’année (${activeYear})`)}
            </div>
            {(() => {
              const cur = repSeries.find((p) => p.year === activeYear);
              const first = repSeries.find((p) => p.rep !== null);
              const delta =
                cur?.rep != null && first?.rep != null
                  ? Number((cur.rep - first.rep).toFixed(1))
                  : null;
              const gap =
                cur?.rep != null && cur?.wfa != null
                  ? Number((cur.rep - cur.wfa).toFixed(1))
                  : null;
              return (
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="text-slate-500">{t(lang, 'Representation', 'Représentation')}</div>
                    <div className="font-mono text-2xl font-semibold text-[#0F1D2E] tabular-nums">
                      {cur?.rep !== null && cur?.rep !== undefined ? `${cur.rep}%` : '—'}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                    <div>
                      <div className="text-slate-500">{t(lang, 'WFA Benchmark', 'Repère DMT')}</div>
                      <div className="font-mono text-sm font-semibold text-[#B45309] tabular-nums">
                        {cur?.wfa !== null && cur?.wfa !== undefined ? `${cur.wfa}%` : 'n/a'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">{t(lang, 'Gap vs. WFA', 'Écart DMT')}</div>
                      <div
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          gap !== null && gap < 0 ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                        }`}
                      >
                        {gap !== null ? `${gap > 0 ? '+' : ''}${gap} pp` : '—'}
                      </div>
                    </div>
                  </div>
                  {delta !== null && first && (
                    <div className="pt-2 border-t border-slate-100 text-slate-600">
                      {t(
                        lang,
                        `Change since ${first.year}: ${delta > 0 ? '+' : ''}${delta} percentage points.`,
                        `Évolution depuis ${first.year} : ${delta > 0 ? '+' : ''}${delta} points de pourcentage.`
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      </section>

      {/* Section 2: Median Salaries & Disproportionality Index (2017-2025) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h3 className="font-display text-base font-bold text-[#0F1D2E]">
              {t(lang, 'Median Annual Salary by Group (2017–2025)', 'Salaire annuel médian par groupe (2017–2025)')}
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              {t(
                lang,
                'Published TBS Disproportionality Index median salary dataset across core public service.',
                'Salaires médians publiés par le SCT dans l’indice de disproportionnalité.'
              )}
            </p>
          </div>
          <div className="p-4">
            <svg viewBox={`0 0 ${rW} ${rH}`} className="w-full h-auto" role="img" aria-label="Median salary trendlines 2017 to 2025">
              {[65000, 75000, 85000, 95000].map((val) => {
                const y = syScale(val);
                return (
                  <g key={val}>
                    <line x1={rPad.left} y1={y} x2={rPad.left + rPlotW} y2={y} stroke="#E2E8F0" />
                    <text x={rPad.left - 6} y={y + 3.5} textAnchor="end" className="fill-slate-500 text-[10px] font-mono">
                      ${val / 1000}k
                    </text>
                  </g>
                );
              })}

              <line
                x1={sxScale(activeYear)}
                y1={rPad.top}
                x2={sxScale(activeYear)}
                y2={rPad.top + rPlotH}
                stroke="#0F2942"
                strokeDasharray="3 3"
                opacity="0.4"
              />

              {SALARY_SERIES.map((ser) => {
                const dPath = salRows
                  .filter((r) => r[ser.key] !== null)
                  .map(
                    (r, idx) =>
                      `${idx === 0 ? 'M' : 'L'} ${sxScale(r.year).toFixed(1)} ${syScale(
                        r[ser.key]!
                      ).toFixed(1)}`
                  )
                  .join(' ');
                return (
                  <path
                    key={ser.key}
                    d={dPath}
                    fill="none"
                    stroke={ser.color}
                    strokeWidth={ser.key === 'black' || ser.key === 'nonVm' ? 2.4 : 1.7}
                  />
                );
              })}

              {salRows.map((r) => (
                <text
                  key={r.year}
                  x={sxScale(r.year)}
                  y={rPad.top + rPlotH + 18}
                  textAnchor="middle"
                  onClick={() => onSelectYear(r.year)}
                  className={`text-[10px] font-mono cursor-pointer ${
                    r.year === activeYear ? 'fill-[#0F2942] font-bold' : 'fill-slate-500'
                  }`}
                >
                  {r.year}
                </text>
              ))}
            </svg>

            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
              {SALARY_SERIES.map((ser) => {
                const row = salRows.find((r) => r.year === activeYear) || salRows[salRows.length - 1];
                const v = row?.[ser.key];
                return (
                  <div key={ser.key} className="flex items-center justify-between gap-1.5 border-b border-slate-100 pb-1">
                    <span className="inline-flex items-center gap-1.5 truncate text-slate-700">
                      <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: ser.color }} />
                      <span className="truncate">{lang === 'fr' ? ser.fr : ser.en}</span>
                    </span>
                    <span className="font-mono font-semibold text-[#0F1D2E] tabular-nums">
                      {v ? `$${(v / 1000).toFixed(1)}k` : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Salary Quintile Disproportionality Index */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h3 className="font-display text-base font-bold text-[#0F1D2E]">
              {t(
                lang,
                `Salary Quintile Disproportionality Index (${diYear})`,
                `Indice de disproportionnalité par quintile salarial (${diYear})`
              )}
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              {t(
                lang,
                '1.00 = proportional representation. Values >1.00 in bottom quintiles and <1.00 in top quintiles signal pay concentration barriers.',
                '1,00 = représentation proportionnelle. >1,00 en bas et <1,00 en haut signalent un obstacle de concentration salariale.'
              )}
            </p>
          </div>

          <div className="overflow-x-auto p-4">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="text-left py-2 pr-2 font-semibold">{t(lang, 'Salary Band', 'Tranche')}</th>
                  <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Black', 'Noirs')}</th>
                  <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Racialized', 'Racisés')}</th>
                  <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Indigenous', 'Autoch.')}</th>
                  <th className="text-right py-2 px-2 font-semibold">{t(lang, 'PwD', 'Hand.')}</th>
                  <th className="text-right py-2 pl-2 font-semibold">{t(lang, 'Non-VM', 'Non-MV')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {diSlice.map((row) => {
                  const isBottom = row.quintileLabel.includes('Bottom');
                  const isTop = row.quintileLabel.includes('Top');
                  const diTone = (val: number | null) => {
                    if (val === null) return 'text-slate-400';
                    if (isBottom && val >= 1.15) return 'text-[#B91C1C] font-semibold';
                    if (isTop && val <= 0.85) return 'text-[#B91C1C] font-semibold';
                    if (isTop && val >= 1.03) return 'text-[#0F766E] font-semibold';
                    return 'text-slate-700';
                  };
                  return (
                    <tr key={row.quintileLabel}>
                      <td className="py-2.5 pr-2 font-sans">
                        <div className="font-medium text-[#0F1D2E]">{row.quintileLabel}</div>
                        <div className="text-[11px] text-slate-500">{row.quintile}</div>
                      </td>
                      <td className={`py-2.5 px-2 text-right ${diTone(row.diBlack)}`}>
                        {row.diBlack?.toFixed(2) ?? '—'}
                      </td>
                      <td className={`py-2.5 px-2 text-right ${diTone(row.diVm)}`}>
                        {row.diVm?.toFixed(2) ?? '—'}
                      </td>
                      <td className={`py-2.5 px-2 text-right ${diTone(row.diIndigenous)}`}>
                        {row.diIndigenous?.toFixed(2) ?? '—'}
                      </td>
                      <td className={`py-2.5 px-2 text-right ${diTone(row.diPwd)}`}>
                        {row.diPwd?.toFixed(2) ?? '—'}
                      </td>
                      <td className={`py-2.5 pl-2 text-right ${diTone(row.diNonVm)}`}>
                        {row.diNonVm?.toFixed(2) ?? '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Section 3: Executive Pipeline & 2025 Hiring/Promotion/Departure Flows */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h3 className="font-display text-base font-bold text-[#0F1D2E]">
              {t(lang, 'Executive Leadership Pipeline (EX-01 to EX-05)', 'Pipeline des cadres supérieurs (EX-01 à EX-05)')}
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              {t(
                lang,
                'Representation % across executive tiers as of March 31, 2025 (suppressed cells shown as —).',
                'Pourcentage de représentation aux niveaux EX au 31 mars 2025 (valeurs supprimées indiquées par —).'
              )}
            </p>
          </div>
          <div className="p-4 overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="text-left py-2 font-semibold">{t(lang, 'Group', 'Groupe')}</th>
                  {exLabels.map((lbl) => (
                    <th key={lbl} className="text-right py-2 px-2 font-semibold font-mono">
                      {lbl}
                    </th>
                  ))}
                  <th className="text-right py-2 pl-2 font-semibold">{t(lang, 'Overall EX', 'Total EX')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {flowGroups.map((g) => {
                  const arr = exLevels?.[g.key] || [];
                  return (
                    <tr key={g.key}>
                      <td className="py-2.5 pr-2 font-sans font-medium text-[#0F1D2E]">
                        {lang === 'fr' ? g.fr : g.en}
                      </td>
                      {[0, 1, 2, 3, 4].map((idx) => (
                        <td key={idx} className="py-2.5 px-2 text-right text-slate-700">
                          {arr[idx] !== null && arr[idx] !== undefined ? `${arr[idx]}%` : '—'}
                        </td>
                      ))}
                      <td className="py-2.5 pl-2 text-right font-semibold text-[#0F2942]">
                        {arr[5] !== null && arr[5] !== undefined ? `${arr[5]}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h3 className="font-display text-base font-bold text-[#0F1D2E]">
              {t(lang, '2025 Workforce Flows: Hiring, Promotion & Separations', 'Flux d’effectifs 2025 : embauches, promotions et départs')}
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              {t(
                lang,
                'Compare each group’s share of hires, promotions, and departures against its workforce share.',
                'Comparez la part des embauches, promotions et départs de chaque groupe à sa représentation globale.'
              )}
            </p>
          </div>
          <div className="p-4 overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="text-left py-2 font-semibold">{t(lang, 'Group', 'Groupe')}</th>
                  <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Rep %', 'Rép. %')}</th>
                  <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Hires %', 'Embauches')}</th>
                  <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Promotions %', 'Promotions')}</th>
                  <th className="text-right py-2 pl-2 font-semibold">{t(lang, 'Departures %', 'Départs')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {flowGroups.map((g) => {
                  const row = flow25?.[g.key];
                  if (!row) return null;
                  const hireDiff = Number((row.h - row.rep).toFixed(1));
                  const sepDiff = Number((row.s - row.rep).toFixed(1));
                  return (
                    <tr key={g.key}>
                      <td className="py-2.5 pr-2 font-sans font-medium text-[#0F1D2E]">
                        {lang === 'fr' ? g.fr : g.en}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-700">{row.rep}%</td>
                      <td
                        className={`py-2.5 px-2 text-right font-medium ${
                          hireDiff < -0.5 ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                        }`}
                      >
                        {row.h}%
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-800 font-medium">{row.p}%</td>
                      <td
                        className={`py-2.5 pl-2 text-right font-medium ${
                          sepDiff > 0.3 ? 'text-[#B91C1C]' : 'text-slate-700'
                        }`}
                      >
                        {row.s}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
