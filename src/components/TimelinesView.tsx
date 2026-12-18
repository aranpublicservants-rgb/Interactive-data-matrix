import { useMemo, useState } from 'react';
import {
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityGroupKey,
  Language,
} from '../types/equity';
import { AVAILABLE_YEARS } from '../utils/analytics';
import { t } from '../utils/i18n';
import { HistoricSurveyPanel } from './HistoricSurveyPanel';

interface TimelinesViewProps {
  snapshot: GcEquitySnapshot;
  departments: DepartmentRecord[];
  activeYear: number;
  identityGroup: IdentityGroupKey;
  lang: Language;
  onSelectYear: (year: number) => void;
  onOpenDepartment?: (deptId: string) => void;
}

const SALARY_SERIES = [
  { key: 'nonVm', en: 'Non-Racialized Employees', fr: 'Employés non racisés', color: '#7a91a3', dash: '4 3' },
  { key: 'all', en: 'All Employees', fr: 'Tous les employés', color: '#173044', dash: undefined },
  { key: 'pwd', en: 'Persons with Disabilities', fr: 'Personnes en sit. handicap', color: '#5584b5', dash: '6 3' },
  { key: 'vm', en: 'Racialized Employees', fr: 'Employés racisés', color: '#2D6099', dash: undefined },
  { key: 'indigenous', en: 'Indigenous Peoples', fr: 'Autochtones', color: '#c96872', dash: '3 3' },
  { key: 'black', en: 'Black Employees', fr: 'Employés noirs', color: '#9c3442', dash: undefined },
] as const;

const QUINTILE_FR: Record<string, string> = {
  'Bottom fifth': 'Cinquième inférieur',
  'Second fifth': 'Deuxième cinquième',
  'Middle fifth': 'Cinquième médian',
  'Fourth fifth': 'Quatrième cinquième',
  'Top fifth': 'Cinquième supérieur',
};

const WOMEN_LEAVE_FR: Record<string, string> = {
  'All women': 'Toutes les femmes',
  'Racialized women': 'Femmes racisées',
  'Black women': 'Femmes noires',
  'Indigenous women': 'Femmes autochtones',
  'Women with disabilities': 'Femmes en situation de handicap',
  'Non-racialized women': 'Femmes non racisées',
  'Women (2SLGBTQIA+)': 'Femmes (2ELGBTQIA+)',
};

const PAY_DI_GROUPS = [
  { key: 'diBlack', en: 'Black Employees', fr: 'Employés noirs', color: '#9c3442' },
  { key: 'diVm', en: 'Racialized Employees', fr: 'Employés racisés', color: '#2D6099' },
  { key: 'diIndigenous', en: 'Indigenous Peoples', fr: 'Autochtones', color: '#c96872' },
  { key: 'diPwd', en: 'Persons with Disabilities', fr: 'Personnes en sit. handicap', color: '#5584b5' },
  { key: 'diNonVm', en: 'Non-Racialized', fr: 'Non-racisés', color: '#486174' },
] as const;

export function TimelinesView({
  snapshot,
  departments,
  activeYear,
  identityGroup,
  lang,
  onSelectYear,
  onOpenDepartment,
}: TimelinesViewProps) {
  const [sectionTab, setSectionTab] = useState<'historic' | 'pipelines'>('historic');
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
  const [payBandGroup, setPayBandGroup] = useState<(typeof PAY_DI_GROUPS)[number]['key']>('diBlack');

  const selectedDept = useMemo(
    () => departments.find((d) => d.id === scopeDeptId) || null,
    [departments, scopeDeptId]
  );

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
    const hist = snapshot.publicServiceBenchmark.hist;
    const wfa25 = snapshot.publicServiceBenchmark.wfa;
    const austerityByYear = new Map(
      (snapshot.equityUnderAusterity || []).map((r) => [r.year, r])
    );
    return yrs.map((yr) => {
      const idx = hist.years.indexOf(yr);
      const aust = austerityByYear.get(yr);
      let rep: number | null = null;
      if (repGroup === 'v') rep = aust?.vmPct ?? (idx >= 0 ? (hist.v[idx] ?? null) : null);
      else if (repGroup === 'i') rep = aust?.indPct ?? (idx >= 0 ? (hist.i[idx] ?? null) : null);
      else if (repGroup === 'd') rep = aust?.pwdPct ?? (idx >= 0 ? (hist.d[idx] ?? null) : null);
      if (repGroup === 'b') {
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

  const salRows = snapshot.salaryMedians;
  const sMin = 62000;
  const sMax = 96000;
  const sxScale = (yr: number) => rPad.left + ((yr - 2017) / Math.max(1, 2025 - 2017)) * rPlotW;
  const syScale = (v: number) => rPad.top + rPlotH - ((v - sMin) / (sMax - sMin)) * rPlotH;

  const diYears = [...new Set(snapshot.salaryDI.map((r) => r.year))].sort();
  const diYear = diYears.includes(activeYear) ? activeYear : diYears[diYears.length - 1];
  const diSlice = snapshot.salaryDI.filter(
    (r) => r.year === diYear && r.quintileLabel !== 'NA' && r.quintile !== 'All ranges'
  );

  const exLevels = snapshot.publicServiceBenchmark.exLevels;
  const exLabels = [
    { en: 'Level 1', fr: 'Niv. 1' },
    { en: 'Level 2', fr: 'Niv. 2' },
    { en: 'Level 3', fr: 'Niv. 3' },
    { en: 'Level 4', fr: 'Niv. 4' },
    { en: 'Level 5', fr: 'Niv. 5' },
  ];
  const flow25 = snapshot.publicServiceBenchmark.flow25;
  const flowGroups: Array<{ key: string; en: string; fr: string; color: string }> = [
    { key: 'w', en: 'Women', fr: 'Femmes', color: '#4d82b8' },
    { key: 'v', en: 'Racialized Employees', fr: 'Employés racisés', color: '#083c6b' },
    { key: 'd', en: 'Persons with Disabilities', fr: 'Personnes en sit. handicap', color: '#5584b5' },
    { key: 'i', en: 'Indigenous Peoples', fr: 'Autochtones', color: '#c96872' },
    { key: 'black', en: 'Black Employees', fr: 'Employés noirs', color: '#9c3442' },
  ];

  const stagesVm = snapshot.staffingBiasStages?.find((s) => s.groupEn === 'Members of visible minorities');
  const stagesNonVm = snapshot.staffingBiasStages?.find((s) => s.groupEn === 'Not members of visible minorities');
  const stageRows = [
    { key: 'interviews', en: 'Interviews', fr: 'Entrevues' },
    { key: 'orgScreening', en: 'Organizational screening', fr: 'Présélection ministérielle' },
    { key: 'jobApplication', en: 'Job application', fr: 'Demande d’emploi' },
    { key: 'appointments', en: 'Final appointments', fr: 'Nominations finales' },
    { key: 'automatedScreening', en: 'Automated screening', fr: 'Présélection automatisée' },
    { key: 'secondLanguage', en: 'Second-language testing', fr: 'Évaluation langue seconde' },
    { key: 'writtenExam', en: 'Written exams', fr: 'Examens écrits' },
    { key: 'referenceChecks', en: 'Reference checks', fr: 'Vérification des références' },
    { key: 'securityClearance', en: 'Security clearance', fr: 'Cote de sécurité' },
  ] as const;

  const racExecSubs = snapshot.racializedExecSubgroups || [];
  const fswepRows = snapshot.fswep || [];
  const womenLeave = snapshot.womenIntentionToLeave || [];
  const austerityRows = snapshot.equityUnderAusterity || [];

  return (
    <div className="space-y-4">
      {/* Compact wrap-safe underline tab bar (zero mobile overflow, pulls charts above desktop fold) */}
      <div
        role="tablist"
        aria-label={t(lang, 'Timeline sections', 'Sections chronologiques')}
        className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-[#d3e1ed]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-5">
          <button
            type="button"
            role="tab"
            aria-selected={sectionTab === 'historic'}
            onClick={() => setSectionTab('historic')}
            className={`px-1 py-2.5 text-left text-xs sm:text-[13px] font-semibold border-b-2 transition-colors whitespace-normal cursor-pointer -mb-px ${
              sectionTab === 'historic'
                ? 'border-[#083c6b] text-[#083c6b]'
                : 'border-transparent text-[#486174] hover:text-[#173044]'
            }`}
          >
            {t(
              lang,
              'Historic Employee Survey & Multi-Dataset View (2011–2025)',
              'Historique du sondage et vue multi-données (2011–2025)'
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sectionTab === 'pipelines'}
            onClick={() => setSectionTab('pipelines')}
            className={`px-1 py-2.5 text-left text-xs sm:text-[13px] font-semibold border-b-2 transition-colors whitespace-normal cursor-pointer -mb-px ${
              sectionTab === 'pipelines'
                ? 'border-[#083c6b] text-[#083c6b]'
                : 'border-transparent text-[#486174] hover:text-[#173044]'
            }`}
          >
            {t(
              lang,
              'Workforce Share, Pay & Executive Pipelines (2017–2025)',
              'Représentation, salaires et filières de direction (2017–2025)'
            )}
          </button>
        </div>
        <div className="pb-2 text-[11px] text-[#486174] shrink-0">
          {t(lang, 'Verified official federal datasets', 'Données officielles fédérales vérifiées')}
        </div>
      </div>

      {/* TAB 1: HISTORIC EMPLOYEE SURVEY & MULTI-DATASET EXPLORER */}
      {sectionTab === 'historic' && (
        <HistoricSurveyPanel
          snapshot={snapshot}
          lang={lang}
          onOpenDepartment={onOpenDepartment}
        />
      )}

      {/* TAB 2: REPRESENTATION, PAY & EXECUTIVE PIPELINES (ALL VISUALIZED — ZERO DRY TABLES) */}
      {sectionTab === 'pipelines' && (
        <div className="space-y-6">
          {/* Section 1: 2017-2025 Representation vs Canadian Labour Market Benchmark */}
          <section className="gc-card overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#d3e1ed] bg-[#f1f6f9] flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#173044]">
                  {t(
                    lang,
                    '2017–2025 Workforce Share vs. Canadian Labour Market Benchmark',
                    'Part de l’effectif (2017–2025) c. marché du travail canadien'
                  )}
                </h2>
                <p className="mt-0.5 text-xs text-[#486174]">
                  {t(
                    lang,
                    'Track how representation changed over 9 years compared to Canada’s labour market availability. Click any year to sync the timeline.',
                    'Suivez l’évolution sur 9 ans par rapport à la disponibilité sur le marché du travail. Cliquez sur une année pour synchroniser.'
                  )}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full lg:w-auto lg:shrink-0">
                <select
                  aria-label={t(lang, 'Select department timeline', 'Choisir un ministère')}
                  value={scopeDeptId}
                  onChange={(e) => setScopeDeptId(e.target.value)}
                  className="w-full sm:w-auto sm:max-w-[260px] h-9 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md"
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

                <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-[#eaf3fb] border border-[#b9cad8] rounded-md">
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
                          ? 'bg-[#2D6099] text-white font-semibold shadow-xs'
                          : 'text-[#173044] hover:bg-white/70'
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
                        <line x1={rPad.left} y1={y} x2={rPad.left + rPlotW} y2={y} stroke="#d3e1ed" />
                        <text x={rPad.left - 8} y={y + 3.5} textAnchor="end" className="fill-[#486174] text-[10px] font-mono">
                          {v.toFixed(0)}%
                        </text>
                      </g>
                    );
                  })}

                  {activeYear >= firstYr && activeYear <= lastYr && (
                    <line
                      x1={rxScale(activeYear)}
                      y1={rPad.top}
                      x2={rxScale(activeYear)}
                      y2={rPad.top + rPlotH}
                      stroke="#173044"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                      opacity="0.45"
                    />
                  )}

                  {wfaPath && (
                    <path d={wfaPath} fill="none" stroke="#486174" strokeWidth="2" strokeDasharray="5 4" />
                  )}
                  {repPath && <path d={repPath} fill="none" stroke="#2D6099" strokeWidth="2.5" />}

                  {plottedSeries.map((pt) => {
                    const cx = rxScale(pt.year);
                    return (
                      <g key={pt.year} className="cursor-pointer" onClick={() => onSelectYear(pt.year)}>
                        <text
                          x={cx}
                          y={rPad.top + rPlotH + 18}
                          textAnchor="middle"
                          className={`text-[10px] font-mono ${
                            pt.year === activeYear ? 'fill-[#173044] font-bold' : 'fill-[#486174]'
                          }`}
                        >
                          {pt.year}
                        </text>
                        {pt.rep !== null && (
                          <circle
                            cx={cx}
                            cy={ryScale(pt.rep)}
                            r={pt.year === activeYear ? 5.5 : 3.5}
                            fill={pt.year === activeYear ? '#2D6099' : '#FFFFFF'}
                            stroke="#2D6099"
                            strokeWidth="2"
                          />
                        )}
                        {pt.wfa !== null && (
                          <circle cx={cx} cy={ryScale(pt.wfa)} r={pt.year === activeYear ? 4.5 : 2.5} fill="#486174" />
                        )}
                      </g>
                    );
                  })}
                </svg>

                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[#486174]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 h-0.5 bg-[#2D6099] inline-block" aria-hidden="true" />
                    {t(lang, 'Workforce Share (%)', 'Part de l’effectif (%)')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 h-0.5 border-t-2 border-dashed border-[#486174] inline-block" aria-hidden="true" />
                    {t(lang, 'Canadian Labour Market Benchmark (%)', 'Repère du marché du travail canadien (%)')}
                  </span>
                </div>
              </div>

              <div className="border-t lg:border-t-0 lg:border-l border-[#d3e1ed] pt-4 lg:pt-0 lg:pl-5 space-y-3">
                <div className="text-xs font-medium text-[#486174]">
                  {t(lang, `Selected Year Snapshot (${activeYear})`, `Aperçu (${activeYear})`)}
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
                        <div className="text-[#486174]">{t(lang, 'Workforce Share', 'Part de l’effectif')}</div>
                        <div className="font-mono text-2xl font-semibold text-[#173044] tabular-nums">
                          {cur?.rep !== null && cur?.rep !== undefined ? `${cur.rep}%` : '—'}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#d3e1ed]">
                        <div>
                          <div className="text-[#486174]">{t(lang, 'Labour Market', 'Marché du travail')}</div>
                          <div className="font-mono text-sm font-semibold text-[#173044] tabular-nums">
                            {cur?.wfa !== null && cur?.wfa !== undefined ? `${cur.wfa}%` : 'n/a'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#486174]">{t(lang, 'Gap', 'Écart')}</div>
                          <div
                            className={`font-mono text-sm font-semibold tabular-nums ${
                              gap !== null && gap < 0 ? 'text-[#9c3442]' : 'text-[#0a5795]'
                            }`}
                          >
                            {gap !== null ? `${gap > 0 ? '+' : ''}${gap} pts` : '—'}
                          </div>
                        </div>
                      </div>
                      {delta !== null && first && (
                        <div className="pt-2 border-t border-[#d3e1ed] text-[#486174]">
                          {t(
                            lang,
                            `Change since ${first.year}: ${delta > 0 ? '+' : ''}${delta} percentage points.`,
                            `Évolution depuis ${first.year} : ${delta > 0 ? '+' : ''}${delta} points.`
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </section>

          {/* Section 2: Where Bias Strikes in Hiring (9 Stages) & Executive Glass Ceiling Visual Bars */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {stagesVm && stagesNonVm && (
              <section className="gc-card overflow-hidden">
                <div className="p-4 border-b border-[#d8e6f1] bg-[#f7fafd]">
                  <h3 className="font-display text-base font-bold text-[#153b59]">
                    {t(
                      lang,
                      'Where Bias Strikes in the Hiring Process (2025 Hiring Fairness Survey)',
                      'Où les préjugés frappent lors de l’embauche (Sondage sur l’embauche 2025)'
                    )}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#486174]">
                    {t(
                      lang,
                      'Interviews show the widest gap—41% of racialized candidates report bias at the interview stage vs. 31% of non-racialized candidates (+10 points).',
                      'L’entrevue présente le plus grand écart : 41 % des candidats racisés y signalent des préjugés contre 31 % des autres candidats (+10 points).'
                    )}
                  </p>
                </div>
                <div className="p-4 space-y-2.5">
                  {stageRows.map((st) => {
                    const vmV = stagesVm[st.key] ?? 0;
                    const nonV = stagesNonVm[st.key] ?? 0;
                    const gap = vmV - nonV;
                    return (
                      <div key={st.key} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#173044]">{lang === 'fr' ? st.fr : st.en}</span>
                          <span className="font-mono text-[11px] tabular-nums text-[#486174]">
                            <strong className="text-[#b23844]">{vmV}%</strong> vs {nonV}%{' '}
                            {gap > 0 && <span className="text-[#b23844]">(+{gap})</span>}
                          </span>
                        </div>
                        <div className="relative h-2.5 bg-[#eaf3fb] rounded-xs">
                          <div
                            className="absolute top-0 bottom-0 left-0 bg-[#9fb7cc] rounded-xs"
                            style={{ width: `${Math.min(100, (nonV / 50) * 100)}%` }}
                          />
                          <div
                            className="absolute top-0.5 bottom-0.5 left-0 bg-[#b23844]/90 rounded-xs"
                            style={{ width: `${Math.min(100, (vmV / 50) * 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  <div className="flex items-center gap-4 pt-2 border-t border-[#e3edf6] text-[11px] text-[#486174]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-2 bg-[#b23844]/90 rounded-xs inline-block" aria-hidden="true" />
                      {t(lang, 'Racialized Candidates', 'Candidats racisés')}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-2 bg-[#9fb7cc] rounded-xs inline-block" aria-hidden="true" />
                      {t(lang, 'Non-Racialized Candidates', 'Candidats non racisés')}
                    </span>
                  </div>
                </div>
              </section>
            )}

            {/* VISUALIZED Executive Glass Ceiling (replaces raw HTML table) */}
            {racExecSubs.length > 0 && (
              <section className="gc-card overflow-hidden">
                <div className="p-4 border-b border-[#d8e6f1] bg-[#f7fafd]">
                  <h3 className="font-display text-base font-bold text-[#153b59]">
                    {t(
                      lang,
                      'Executive Glass Ceiling by Racialized Subgroup (2025)',
                      'Plafond de verre des cadres par sous-groupe racisé (2025)'
                    )}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#486174]">
                    {t(
                      lang,
                      'Compare each community’s share of all federal jobs (light blue bar) against its share of executive jobs (dark bar). A shorter executive bar signals an advancement bottleneck.',
                      'Comparez la part de chaque communauté dans l’effectif global (barre pâle) à sa part chez les cadres (barre foncée).'
                    )}
                  </p>
                </div>
                <div className="p-4 space-y-2.5">
                  {(() => {
                    const visible = racExecSubs.slice(0, 9);
                    const maxPct = Math.max(
                      ...visible.flatMap((r) => [r.workforceShare ?? 0, r.execShare ?? 0]),
                      5.5
                    );
                    return visible.map((row) => {
                      const wf = row.workforceShare ?? 0;
                      const ex = row.execShare ?? 0;
                      const lowRatio = (row.ratio ?? 1) < 0.75;
                      return (
                        <div key={row.groupEn} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#173044] truncate">
                              {lang === 'fr' ? row.groupFr : row.groupEn}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums whitespace-nowrap text-[#486174]">
                              {wf}% {t(lang, 'staff', 'eff.')} →{' '}
                              <strong className={lowRatio ? 'text-[#9c3442]' : 'text-[#083c6b]'}>
                                {ex}% {t(lang, 'execs', 'cadres')}
                              </strong>{' '}
                              <span className={lowRatio ? 'text-[#9c3442]' : 'text-[#486174]'}>
                                ({row.ratio != null ? `${row.ratio.toFixed(2)}×` : '—'})
                              </span>
                            </span>
                          </div>
                          <div className="space-y-1">
                            <div className="h-2 bg-[#f1f6f9] rounded-xs overflow-hidden">
                              <div
                                className="h-full bg-[#9fb7cc] rounded-xs"
                                style={{ width: `${Math.min(100, (wf / maxPct) * 100)}%` }}
                              />
                            </div>
                            <div className="h-2 bg-[#f1f6f9] rounded-xs overflow-hidden">
                              <div
                                className={`h-full rounded-xs ${lowRatio ? 'bg-[#B23844]' : 'bg-[#083c6b]'}`}
                                style={{ width: `${Math.min(100, (ex / maxPct) * 100)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                  <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#e3edf6] text-[11px] text-[#486174]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-2 bg-[#9fb7cc] rounded-xs inline-block" aria-hidden="true" />
                      {t(lang, 'Workforce share (%)', 'Part de l’effectif (%)')}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-2 bg-[#B23844] rounded-xs inline-block" aria-hidden="true" />
                      {t(lang, 'Executive share (<0.75× ratio)', 'Part des cadres (<0,75×)')}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-2 bg-[#083c6b] rounded-xs inline-block" aria-hidden="true" />
                      {t(lang, 'Executive share (near parity)', 'Part des cadres (proche parité)')}
                    </span>
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* Section 3: Median Salaries & Visualized Pay-Band Concentration */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="gc-card overflow-hidden">
              <div className="p-4 border-b border-[#d3e1ed] bg-[#f1f6f9]">
                <h3 className="font-display text-base font-bold text-[#173044]">
                  {t(lang, 'Median Annual Salary by Group (2017–2025)', 'Salaire annuel médian par groupe (2017–2025)')}
                </h3>
                <p className="mt-0.5 text-xs text-[#486174]">
                  {t(
                    lang,
                    'Black and Indigenous employees remain near the bottom of median annual earnings every single year from 2017 through 2025.',
                    'Les employés noirs et autochtones demeurent au bas des salaires médians chaque année de 2017 à 2025.'
                  )}
                </p>
              </div>
              <div className="p-4">
                <svg viewBox={`0 0 ${rW} ${rH}`} className="w-full h-auto" role="img" aria-label="Median salary trendlines 2017 to 2025">
                  {[65000, 75000, 85000, 95000].map((val) => {
                    const y = syScale(val);
                    return (
                      <g key={val}>
                        <line x1={rPad.left} y1={y} x2={rPad.left + rPlotW} y2={y} stroke="#d3e1ed" />
                        <text x={rPad.left - 6} y={y + 3.5} textAnchor="end" className="fill-[#486174] text-[10px] font-mono">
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
                    stroke="#173044"
                    strokeDasharray="3 3"
                    opacity="0.4"
                  />
                  {SALARY_SERIES.map((ser) => {
                    const dPath = salRows
                      .filter((r) => r[ser.key] !== null)
                      .map(
                        (r, idx) =>
                          `${idx === 0 ? 'M' : 'L'} ${sxScale(r.year).toFixed(1)} ${syScale(r[ser.key]!).toFixed(1)}`
                      )
                      .join(' ');
                    return (
                      <path
                        key={ser.key}
                        d={dPath}
                        fill="none"
                        stroke={ser.color}
                        strokeWidth={ser.key === 'black' || ser.key === 'all' ? 2.4 : 1.8}
                        strokeDasharray={ser.dash}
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
                        r.year === activeYear ? 'fill-[#173044] font-bold' : 'fill-[#486174]'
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
                      <div key={ser.key} className="flex items-center justify-between gap-1.5 border-b border-[#d3e1ed] pb-1">
                        <span className="inline-flex items-center gap-1.5 truncate text-[#173044]">
                          <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: ser.color }} />
                          <span className="truncate">{lang === 'fr' ? ser.fr : ser.en}</span>
                        </span>
                        <span className="font-mono font-semibold text-[#173044] tabular-nums">
                          {v ? `$${(v / 1000).toFixed(1)}k` : '—'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* VISUALIZED Pay Band Concentration (Diverging centered at 1.00 — replaces dry table) */}
            <section className="gc-card overflow-hidden">
              <div className="p-4 border-b border-[#d3e1ed] bg-[#f1f6f9] space-y-2.5">
                <div>
                  <h3 className="font-display text-base font-bold text-[#173044]">
                    {t(lang, `Who Reaches Top Pay Bands? (${diYear})`, `Qui atteint les tranches salariales supérieures ? (${diYear})`)}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#486174]">
                    {t(
                      lang,
                      '1.00 = equal share. Bars leaning right in the bottom pay tier and left in the top tier show concentration in lower-paid jobs.',
                      '1,00 = part égale. Les barres à droite en bas et à gauche en haut montrent une concentration dans les emplois moins rémunérés.'
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {PAY_DI_GROUPS.map((grp) => (
                    <button
                      key={grp.key}
                      type="button"
                      onClick={() => setPayBandGroup(grp.key)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap cursor-pointer ${
                        payBandGroup === grp.key
                          ? 'bg-[#083c6b] text-white border-[#083c6b]'
                          : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
                      }`}
                    >
                      {lang === 'fr' ? grp.fr : grp.en}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-4 space-y-3.5">
                <div className="flex items-center justify-between text-[11px] text-[#486174] border-b border-[#e3edf6] pb-1.5">
                  <span>{t(lang, '← Under-represented (<1.00)', '← Sous-représenté (<1,00)')}</span>
                  <span className="font-semibold text-[#173044]">{t(lang, '1.00 Equal share', '1,00 Part égale')}</span>
                  <span>{t(lang, 'Over-represented (>1.00) →', 'Sur-représenté (>1,00) →')}</span>
                </div>

                {diSlice.map((row) => {
                  const val = row[payBandGroup];
                  const isBottom = row.quintileLabel.includes('Bottom');
                  const isTop = row.quintileLabel.includes('Top');
                  const qLabel = lang === 'fr' ? (QUINTILE_FR[row.quintileLabel] || row.quintileLabel) : row.quintileLabel;
                  const diff = val !== null ? val - 1 : 0;
                  // Map [0.4 .. 1.6] onto [0% .. 100%] centered at 50%
                  const clampPct = (x: number) => Math.max(0, Math.min(100, ((x - 0.4) / 1.2) * 100));
                  const barLeft = val !== null ? Math.min(50, clampPct(val)) : 50;
                  const barWidth = val !== null ? Math.abs(clampPct(val) - 50) : 0;
                  const alertTone =
                    val !== null && ((isBottom && val >= 1.1) || (isTop && val <= 0.9));

                  return (
                    <div key={row.quintileLabel} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <div>
                          <span className="font-semibold text-[#173044]">{qLabel}</span>
                          <span className="ml-2 text-[11px] text-[#486174]">{row.quintile}</span>
                        </div>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            alertTone ? 'text-[#9c3442]' : 'text-[#0a5795]'
                          }`}
                        >
                          {val !== null ? `${val.toFixed(2)}×` : '—'}
                        </span>
                      </div>
                      <div className="relative h-4 bg-[#f1f6f9] border border-[#d3e1ed] rounded-xs">
                        {/* Center parity line */}
                        <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-[#173044]/60" />
                        {val !== null && (
                          <div
                            className={`absolute top-0.5 bottom-0.5 rounded-xs ${
                              alertTone ? 'bg-[#B23844]' : diff >= 0 ? 'bg-[#2D6099]' : 'bg-[#6c8496]'
                            }`}
                            style={{ left: `${barLeft}%`, width: `${Math.max(1.5, barWidth)}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Section 4: Youth Student Hiring, Retention Risk & Austerity Context */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Federal Student Hiring Pipeline */}
            <section className="gc-card p-4 space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#153b59]">
                  {t(lang, 'Federal Student Hiring (2024–2026)', 'Embauche étudiante fédérale (2024–2026)')}
                </h3>
                <p className="mt-0.5 text-xs text-[#486174]">
                  {t(
                    lang,
                    'External student appointments dropped 20.4% in one year, with equity shares falling across every group.',
                    'Les embauches étudiantes ont chuté de 20,4 % en un an, avec un recul dans tous les groupes.'
                  )}
                </p>
              </div>
              <div className="space-y-2 text-xs">
                {[
                  { grp: 'All external appointments', en: 'All Students', fr: 'Tous les étudiants' },
                  { grp: 'Women', en: 'Women', fr: 'Femmes' },
                  { grp: 'Members of visible minorities', en: 'Racialized', fr: 'Racisés' },
                  { grp: 'Persons with disabilities', en: 'Disabilities', fr: 'Handicap' },
                  { grp: 'Indigenous Peoples', en: 'Indigenous', fr: 'Autochtones' },
                ].map(({ grp, en, fr }) => {
                  const y24 = fswepRows.find((r) => r.fiscalYear === '2024-2025' && r.groupEn === grp);
                  const y25 = fswepRows.find((r) => r.fiscalYear === '2025-2026' && r.groupEn === grp);
                  if (!y24 || !y25) return null;
                  const diff =
                    grp === 'All external appointments'
                      ? `${Math.round((((y25.appointments ?? 0) - (y24.appointments ?? 1)) / (y24.appointments ?? 1)) * 100)}%`
                      : `${((y25.sharePct ?? 0) - (y24.sharePct ?? 0)).toFixed(1)} pts`;
                  return (
                    <div key={grp} className="flex items-center justify-between gap-2 border-b border-[#e3edf6] pb-1.5">
                      <span className="text-[#173044] font-medium whitespace-nowrap">{lang === 'fr' ? fr : en}</span>
                      <span className="font-mono text-[11px] tabular-nums whitespace-nowrap">
                        {grp === 'All external appointments'
                          ? `${y24.appointments?.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')} → ${y25.appointments?.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')}`
                          : `${y24.sharePct}% → ${y25.sharePct}%`}{' '}
                        <strong className="text-[#b23844]">({diff})</strong>
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Women Intersectional Intention to Leave (FR localized!) */}
            <section className="gc-card p-4 space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#153b59]">
                  {t(lang, 'Retention Risk: Women Planning to Leave (2 Years)', 'Risque de départ : femmes envisageant de quitter (2 ans)')}
                </h3>
                <p className="mt-0.5 text-xs text-[#486174]">
                  {t(
                    lang,
                    '2024 Federal Employee Survey share intending to leave their current job within two years.',
                    'Part au Sondage fédéral 2024 ayant l’intention de quitter son poste dans les deux ans.'
                  )}
                </p>
              </div>
              <div className="space-y-2.5 text-xs">
                {womenLeave.map((w) => (
                  <div key={w.groupEn} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#173044]">
                        {lang === 'fr' ? (WOMEN_LEAVE_FR[w.groupEn] || w.groupEn) : w.groupEn}
                      </span>
                      <span className="font-mono font-semibold text-[#b23844] tabular-nums">{w.yesPct}%</span>
                    </div>
                    <div className="h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                      <div className="h-full bg-[#b23844]/90 rounded-xs" style={{ width: `${w.yesPct ?? 0}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Equity Under Austerity Headcount */}
            <section className="gc-card p-4 space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#153b59]">
                  {t(lang, 'Workforce Size Under Budget Restraint (2017–2025)', 'Effectif en période de compressions (2017–2025)')}
                </h3>
                <p className="mt-0.5 text-xs text-[#486174]">
                  {t(
                    lang,
                    'After adding +38k staff from 2021 to 2024, core federal headcount stalled (+0.2% in 2025)—a critical test for holding equity gains.',
                    'Après une hausse de +38 k entre 2021 et 2024, l’effectif fédéral a stagné en 2025 (+0,2 %) — un test décisif pour l’équité.'
                  )}
                </p>
              </div>
              <div className="space-y-1.5 text-xs font-mono tabular-nums">
                {austerityRows.slice(-5).map((r) => {
                  const maxEmp = Math.max(...austerityRows.map((x) => x.allEmployees ?? 0), 1);
                  return (
                    <div key={r.year} className="flex items-center gap-2">
                      <span className="w-10 text-[#486174]">{r.year}</span>
                      <div className="flex-1 h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                        <div
                          className="h-full bg-[#2D6099] rounded-xs"
                          style={{ width: `${Math.round(((r.allEmployees ?? 0) / maxEmp) * 100)}%` }}
                        />
                      </div>
                      <span className="w-16 text-right text-[#173044] font-medium">
                        {r.allEmployees ? `${(r.allEmployees / 1000).toFixed(1)}k` : '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Section 5: VISUALIZED Executive Tiers & 2025 Career Flows (replaces dry HTML tables) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Visual Executive Ladder (Level 1 → Level 5) */}
            <section className="gc-card overflow-hidden">
              <div className="p-4 border-b border-[#d3e1ed] bg-[#f1f6f9]">
                <h3 className="font-display text-base font-bold text-[#173044]">
                  {t(
                    lang,
                    'Executive Ladder: Level 1 Director to Level 5 Senior ADM (2025)',
                    'Échelle de direction : Niveau 1 directeur au Niveau 5 sous-ministre adjoint (2025)'
                  )}
                </h3>
                <p className="mt-0.5 text-xs text-[#486174]">
                  {t(
                    lang,
                    'See how each equity group’s share changes moving up the five federal executive ranks (March 31, 2025).',
                    'Voyez comment la part de chaque groupe évolue du niveau 1 au niveau 5 de direction (31 mars 2025).'
                  )}
                </p>
              </div>
              <div className="p-4 space-y-4">
                {flowGroups.map((g) => {
                  const arr = exLevels?.[g.key] || [];
                  const maxVal = g.key === 'w' ? 65 : 22;
                  return (
                    <div key={g.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#173044]">{lang === 'fr' ? g.fr : g.en}</span>
                        <span className="font-mono text-[11px] font-bold text-[#083c6b] tabular-nums">
                          {t(lang, 'All Execs:', 'Tous cadres :')}{' '}
                          {arr[5] !== null && arr[5] !== undefined ? `${arr[5]}%` : '—'}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {[0, 1, 2, 3, 4].map((idx) => {
                          const v = arr[idx];
                          return (
                            <div key={idx} className="p-1.5 bg-[#fafcfe] border border-[#d3e1ed] rounded-sm space-y-1">
                              <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                                <span className="text-[#486174]">{lang === 'fr' ? exLabels[idx].fr : exLabels[idx].en}</span>
                                <span className="font-bold text-[#173044]">{v != null ? `${v}%` : '—'}</span>
                              </div>
                              <div className="h-1.5 bg-[#eaf3fb] rounded-xs overflow-hidden">
                                <div
                                  className="h-full rounded-xs"
                                  style={{
                                    width: `${v != null ? Math.min(100, (v / maxVal) * 100) : 0}%`,
                                    backgroundColor: g.color,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Visual 2025 Hires, Promotions & Departures vs Workforce Share */}
            <section className="gc-card overflow-hidden">
              <div className="p-4 border-b border-[#d3e1ed] bg-[#f1f6f9]">
                <h3 className="font-display text-base font-bold text-[#173044]">
                  {t(lang, '2025 Career Flows: Hires, Promotions & Departures', 'Flux de carrière 2025 : embauches, promotions et départs')}
                </h3>
                <p className="mt-0.5 text-xs text-[#486174]">
                  {t(
                    lang,
                    'Compare each group’s share of hires, promotions, and departures against the dashed workforce-share line.',
                    'Comparez la part des embauches, promotions et départs au repère en pointillé de l’effectif global.'
                  )}
                </p>
              </div>
              <div className="p-4 space-y-4">
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#486174]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-2 bg-[#2D6099] rounded-xs inline-block" aria-hidden="true" />
                    {t(lang, 'Hires', 'Embauches')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-2 bg-[#083c6b] rounded-xs inline-block" aria-hidden="true" />
                    {t(lang, 'Promotions', 'Promotions')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-2 bg-[#B23844] rounded-xs inline-block" aria-hidden="true" />
                    {t(lang, 'Departures', 'Départs')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 border-t-2 border-dashed border-[#173044] inline-block" aria-hidden="true" />
                    {t(lang, 'Workforce share', 'Part effectif')}
                  </span>
                </div>

                {flowGroups.map((g) => {
                  const row = flow25?.[g.key];
                  if (!row) return null;
                  const maxScale = Math.max(row.rep, row.h, row.p, row.s) * 1.22;
                  const toPct = (v: number) => Math.min(100, (v / Math.max(1, maxScale)) * 100);
                  return (
                    <div key={g.key} className="space-y-1.5 border-b border-[#e3edf6] pb-3 last:border-b-0 last:pb-0">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#173044]">{lang === 'fr' ? g.fr : g.en}</span>
                        <span className="font-mono text-[11px] text-[#486174] tabular-nums">
                          {t(lang, `Workforce ${row.rep}%`, `Effectif ${row.rep}%`)}
                        </span>
                      </div>
                      <div className="relative space-y-1">
                        {/* Vertical dashed benchmark line at workforce share */}
                        <div
                          className="absolute top-0 bottom-0 border-l-2 border-dashed border-[#173044]/60 pointer-events-none z-10"
                          style={{ left: `${toPct(row.rep)}%` }}
                        />
                        {[
                          { label: t(lang, 'Hires', 'Emb.'), v: row.h, bg: '#2D6099' },
                          { label: t(lang, 'Promos', 'Prom.'), v: row.p, bg: '#083c6b' },
                          { label: t(lang, 'Exits', 'Dép.'), v: row.s, bg: '#B23844' },
                        ].map((bar) => (
                          <div key={bar.label} className="flex items-center gap-2 text-[11px]">
                            <span className="w-12 text-[#486174] shrink-0">{bar.label}</span>
                            <div className="flex-1 h-2 bg-[#f1f6f9] rounded-xs overflow-hidden">
                              <div
                                className="h-full rounded-xs"
                                style={{ width: `${toPct(bar.v)}%`, backgroundColor: bar.bg }}
                              />
                            </div>
                            <span className="w-11 text-right font-mono font-semibold text-[#173044] tabular-nums shrink-0">
                              {bar.v}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
