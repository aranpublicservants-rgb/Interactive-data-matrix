import { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Sliders, TrendingDown, TrendingUp } from 'lucide-react';
import {
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityGroupKey,
  Language,
  PolicyLevers,
} from '../types/equity';
import {
  DEFAULT_POLICY_LEVERS,
  POLICY_PRESETS,
  computeDepartmentBarrierProfiles,
  simulateEquityScenario,
} from '../utils/predictive';
import { IDENTITY_GROUPS, formatPct, formatPP, getGroupLabel, t } from '../utils/i18n';

interface PredictiveLabViewProps {
  snapshot: GcEquitySnapshot;
  departments: DepartmentRecord[];
  identityGroup: IdentityGroupKey;
  year: number;
  lang: Language;
  onOpenDepartment: (deptId: string) => void;
}

type ForecastMetricLens = 'disc' | 'bias' | 'recourse' | 'rep';

export function PredictiveLabView({
  snapshot,
  departments,
  identityGroup,
  year,
  lang,
  onOpenDepartment,
}: PredictiveLabViewProps) {
  const [scopeDeptId, setScopeDeptId] = useState<string>('ALL');
  // Local group selector synced smoothly whenever global group changes, allowing direct exploration inside the lab
  const [simGroup, setSimGroup] = useState<IdentityGroupKey>(
    identityGroup === 'all' ? 'black' : identityGroup
  );
  const [levers, setLevers] = useState<PolicyLevers>(POLICY_PRESETS[4].levers);
  const [activePresetId, setActivePresetId] = useState<string>('evidence_reforms');
  const [metricLens, setMetricLens] = useState<ForecastMetricLens>('disc');
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);

  useEffect(() => {
    setSimGroup(identityGroup);
  }, [identityGroup]);

  const scopeDept = useMemo(
    () =>
      scopeDeptId === 'ALL'
        ? null
        : snapshot.departments.find((d) => d.id === scopeDeptId) || null,
    [snapshot.departments, scopeDeptId]
  );

  const simulation = useMemo(
    () => simulateEquityScenario(snapshot, simGroup, levers, scopeDept),
    [snapshot, simGroup, levers, scopeDept]
  );

  // Side-by-side comparison across all 6 named scenarios for the current organization & group
  const allScenariosComparison = useMemo(
    () =>
      POLICY_PRESETS.map((preset) => {
        const res = simulateEquityScenario(snapshot, simGroup, preset.levers, scopeDept);
        const p30 = res.points.find((p) => p.year === 2030)!;
        return {
          preset,
          p30,
          summary: res.summary2030,
        };
      }),
    [snapshot, simGroup, scopeDept]
  );

  const barrierProfiles = useMemo(
    () => computeDepartmentBarrierProfiles(departments, simGroup, year),
    [departments, simGroup, year]
  );

  const applyPreset = (presetId: string) => {
    const found = POLICY_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(presetId);
    setLevers({ ...found.levers });
  };

  const updateLever = <K extends keyof PolicyLevers>(key: K, val: number) => {
    setActivePresetId('custom');
    setLevers((prev) => ({ ...prev, [key]: val }));
  };

  const resetLevers = () => {
    setActivePresetId('baseline');
    setLevers({ ...DEFAULT_POLICY_LEVERS });
  };

  const formatParity = (val: number | 'achieved' | 'beyond_2050' | null) => {
    if (val === 'achieved') return t(lang, 'Met in 2025', 'Atteinte en 2025');
    if (val === 'beyond_2050') return t(lang, 'After 2050', 'Après 2050');
    if (val === null) return t(lang, 'Not tracked yet', 'Non mesuré');
    return String(val);
  };

  // SVG Chart Geometry (2017–2035)
  const svgW = 780;
  const svgH = 330;
  const pad = { top: 24, right: 32, bottom: 40, left: 54 };
  const plotW = svgW - pad.left - pad.right;
  const plotH = svgH - pad.top - pad.bottom;

  const pts = simulation.points;
  const p2025 = pts.find((p) => p.year === 2025)!;
  const p2030 = pts.find((p) => p.year === 2030)!;
  const minYr = 2017;
  const maxYr = 2035;

  const getSeriesVal = (
    pt: (typeof pts)[number],
    variant: 'baseline' | 'scenario'
  ): number => {
    if (metricLens === 'rep') return variant === 'baseline' ? pt.baselineRep : pt.scenarioRep;
    if (metricLens === 'disc') return variant === 'baseline' ? pt.baselineDisc : pt.scenarioDisc;
    if (metricLens === 'bias') return variant === 'baseline' ? pt.baselineBias : pt.scenarioBias;
    return variant === 'baseline' ? pt.baselineRecourse : pt.scenarioRecourse;
  };

  const allYVals: number[] = [];
  pts.forEach((p) => {
    allYVals.push(getSeriesVal(p, 'baseline'), getSeriesVal(p, 'scenario'));
    if (metricLens === 'rep') {
      allYVals.push(p.lower95, p.upper95);
      if (p.wfaBenchmark !== null) allYVals.push(p.wfaBenchmark);
    }
  });
  const rawMinY = Math.min(...allYVals);
  const rawMaxY = Math.max(...allYVals);
  const spanY = Math.max(5, rawMaxY - rawMinY);
  const minY = Math.max(0, rawMinY - spanY * 0.16);
  const maxY = rawMaxY + spanY * 0.16;

  const sx = (yr: number) => pad.left + ((yr - minYr) / (maxYr - minYr)) * plotW;
  const sy = (v: number) => pad.top + plotH - ((v - minY) / Math.max(1, maxY - minY)) * plotH;

  const buildPath = (coords: Array<{ x: number; y: number }>) =>
    coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  const histPts = pts.filter((p) => !p.isForecast);
  const forePts = pts.filter((p) => p.year >= 2025);

  const histPath = buildPath(histPts.map((p) => ({ x: sx(p.year), y: sy(getSeriesVal(p, 'baseline')) })));
  const basePath = buildPath(forePts.map((p) => ({ x: sx(p.year), y: sy(getSeriesVal(p, 'baseline')) })));
  const scenPath = buildPath(forePts.map((p) => ({ x: sx(p.year), y: sy(getSeriesVal(p, 'scenario')) })));

  // Difference shading between baseline and scenario curves (2025–2035) so changes pop unmistakably
  const deltaFillPath = `${buildPath(
    forePts.map((p) => ({ x: sx(p.year), y: sy(getSeriesVal(p, 'scenario')) }))
  )} ${forePts
    .slice()
    .reverse()
    .map((p) => `L ${sx(p.year).toFixed(1)} ${sy(getSeriesVal(p, 'baseline')).toFixed(1)}`)
    .join(' ')} Z`;

  const band95Path =
    metricLens === 'rep'
      ? `${buildPath(forePts.map((p) => ({ x: sx(p.year), y: sy(p.upper95) })))} ${forePts
          .slice()
          .reverse()
          .map((p) => `L ${sx(p.year).toFixed(1)} ${sy(p.lower95).toFixed(1)}`)
          .join(' ')} Z`
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => minY + f * (maxY - minY));
  const xTickYears = [2017, 2019, 2021, 2023, 2025, 2027, 2030, 2033, 2035];
  const hoveredPt = pts.find((p) => p.year === hoveredYear) || p2030;

  const wfaBench = pts[0]?.wfaBenchmark ?? null;
  const scenarioIsImprovement =
    metricLens === 'disc' || metricLens === 'bias'
      ? getSeriesVal(p2030, 'scenario') <= getSeriesVal(p2030, 'baseline')
      : getSeriesVal(p2030, 'scenario') >= getSeriesVal(p2030, 'baseline');

  const activePresetMeta = POLICY_PRESETS.find((p) => p.id === activePresetId);

  const outcomeTiles: Array<{
    id: ForecastMetricLens;
    titleEn: string;
    titleFr: string;
    nowVal: number;
    base2030: number;
    scen2030: number;
    delta: number;
    lowerIsBetter: boolean;
    maxScale: number;
    noteEn?: string;
    noteFr?: string;
  }> = [
    {
      id: 'disc',
      titleEn: 'Workplace Discrimination',
      titleFr: 'Discrimination au travail',
      nowVal: p2025.baselineDisc,
      base2030: p2030.baselineDisc,
      scen2030: p2030.scenarioDisc,
      delta: simulation.summary2030.discDeltaPP,
      lowerIsBetter: true,
      maxScale: 35,
    },
    {
      id: 'bias',
      titleEn: 'Bias in Hiring',
      titleFr: 'Préjugés à l’embauche',
      nowVal: p2025.baselineBias,
      base2030: p2030.baselineBias,
      scen2030: p2030.scenarioBias,
      delta: simulation.summary2030.biasDeltaPP,
      lowerIsBetter: true,
      maxScale: 40,
    },
    {
      id: 'recourse',
      titleEn: 'Feel Safe Filing a Complaint',
      titleFr: 'Confiance pour porter plainte',
      nowVal: p2025.baselineRecourse,
      base2030: p2030.baselineRecourse,
      scen2030: p2030.scenarioRecourse,
      delta: simulation.summary2030.recourseDeltaPP,
      lowerIsBetter: false,
      maxScale: 95,
    },
    {
      id: 'rep',
      titleEn:
        simGroup === 'all' || simGroup === 'lgbt'
          ? 'Racialized Workforce Share'
          : `${getGroupLabel(simGroup, 'en', true)} Workforce Share`,
      titleFr:
        simGroup === 'all' || simGroup === 'lgbt'
          ? 'Part des employés racisés'
          : `Part de l’effectif (${getGroupLabel(simGroup, 'fr', true)})`,
      nowVal: p2025.baselineRep,
      base2030: p2030.baselineRep,
      scen2030: p2030.scenarioRep,
      delta: simulation.summary2030.repDeltaPP,
      lowerIsBetter: false,
      maxScale: Math.max(35, Math.ceil(Math.max(p2030.baselineRep, p2030.scenarioRep) * 1.25)),
      noteEn:
        simGroup === 'lgbt'
          ? 'Using Racialized headcount proxy (2SLGBTQIA+ headcount not yet published)'
          : undefined,
      noteFr:
        simGroup === 'lgbt'
          ? 'Effectif annuel 2ELGBTQIA+ non encore publié (repère racisés)'
          : undefined,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Main Predictive Policy Simulator */}
      <section className="gc-card-accent overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#c6deee] space-y-4 bg-[#f7fafd]/70">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#245E94]">
                <Sliders className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {t(
                    lang,
                    'Illustrative Policy Sensitivity Simulator (2017–2035 · Not an Official Forecast)',
                    'Simulateur de sensibilité indicatif (2017–2035 · Non une prévision officielle)'
                  )}
                </span>
              </div>
              <h2 className="mt-0.5 font-display text-base sm:text-lg font-bold text-[#173044]">
                {lang === 'fr' ? simulation.scopeLabelFr : simulation.scopeLabel} ·{' '}
                {getGroupLabel(simGroup, lang)}
              </h2>
              <p className="mt-1 text-xs text-[#486174] max-w-3xl leading-relaxed">
                {t(
                  lang,
                  'Illustrative what-if sensitivity model anchored to 2017–2025 TBS EE slopes, 2024 PSES baselines, and 2025 SNPS baselines. Every 2030 figure shows an uncertainty band reflecting model assumptions—not a deterministic official forecast.',
                  'Modèle de sensibilité indicatif ancré aux tendances SCT 2017–2025, au SAFF 2024 et au SDNP 2025. Chaque valeur 2030 affiche une fourchette d’incertitude liée aux hypothèses — et non une prévision officielle.'
                )}
              </p>
            </div>

            {/* Scope & Group Selectors right inside Predictive Lab */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center gap-2.5 w-full lg:w-auto lg:shrink-0">
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-1.5 min-w-0">
                <label htmlFor="predict-group" className="text-xs font-medium text-[#486174] whitespace-nowrap">
                  {t(lang, 'Group:', 'Groupe :')}
                </label>
                <select
                  id="predict-group"
                  value={simGroup}
                  onChange={(e) => setSimGroup(e.target.value as IdentityGroupKey)}
                  className="w-full sm:w-auto min-w-0 h-9 px-2.5 text-xs font-semibold text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:border-[#245E94] focus:outline-none"
                >
                  {IDENTITY_GROUPS.map((g) => (
                    <option key={g.key} value={g.key}>
                      {lang === 'fr' ? g.fr : g.en}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-1.5 min-w-0">
                <label htmlFor="predict-scope" className="text-xs font-medium text-[#486174] whitespace-nowrap">
                  {t(lang, 'Organization:', 'Organisation :')}
                </label>
                <select
                  id="predict-scope"
                  value={scopeDeptId}
                  onChange={(e) => setScopeDeptId(e.target.value)}
                  className="w-full sm:w-auto lg:max-w-[250px] min-w-0 h-9 px-2.5 text-xs font-semibold text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:border-[#245E94] focus:outline-none"
                >
                  <option value="ALL">
                    {t(lang, 'All 75 Federal Organizations (Overall)', 'Toutes les 75 organisations (Global)')}
                  </option>
                  {snapshot.departments
                    .slice()
                    .sort((a, b) => (b.employees ?? 0) - (a.employees ?? 0))
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {lang === 'fr' ? d.nameFr : d.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          </div>

          {/* 6 Named Policy Scenarios */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#153b59] mr-0.5">
                {t(lang, 'Choose a scenario:', 'Choisir un scénario :')}
              </span>
              {POLICY_PRESETS.map((preset) => {
                const active = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-preset-id={preset.id}
                    onClick={() => applyPreset(preset.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#245E94] text-white border-[#245E94]'
                        : 'bg-white text-[#173044] border-[#b9cad8] hover:border-[#245E94] hover:bg-[#eaf3fb]'
                    }`}
                  >
                    {lang === 'fr' ? preset.fr : preset.en}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={resetLevers}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#486174] hover:text-[#153b59] rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'Reset to Status Quo', 'Réinitialiser')}</span>
              </button>
            </div>
            <p className="text-xs text-[#486174]">
              <strong className="text-[#153b59]">
                {activePresetMeta
                  ? lang === 'fr'
                    ? `${activePresetMeta.fr} : `
                    : `${activePresetMeta.en}: `
                  : t(lang, 'Custom policy mix: ', 'Scénario personnalisé : ')}
              </strong>
              {activePresetMeta
                ? lang === 'fr'
                  ? activePresetMeta.descriptionFr
                  : activePresetMeta.descriptionEn
                : t(
                    lang,
                    'You adjusted the sliders manually. Every chart and 2030 projection updates in real time.',
                    'Vous avez ajusté les curseurs manuellement. Chaque graphique et projection 2030 se met à jour instantanément.'
                  )}
            </p>
          </div>
        </div>

        {/* Two-Column Interactive Workspace: 5 Policy Levers (Left) + Synchronized 4-Outcome & Chart Stage (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#c6deee]">
          {/* Left: 5 Calibrated Policy Levers */}
          <div className="lg:col-span-4 p-4 sm:p-5 bg-[#f7fafd] space-y-4">
            <div className="text-xs font-bold uppercase tracking-wide text-[#153b59]">
              {t(lang, 'Adjust Policy & Budget Levers (2026–2030)', 'Ajuster les leviers (2026–2030)')}
            </div>

            {/* Lever 1: Hiring Pace / Austerity */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="lever-hiring" className="font-semibold text-[#173044]">
                  {t(lang, 'Hiring Budget vs. Cutbacks', 'Budget d’embauche ou compressions')}
                </label>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    levers.hiringPacePct < 0
                      ? 'text-[#9c3442]'
                      : levers.hiringPacePct > 0
                      ? 'text-[#0a5795]'
                      : 'text-[#486174]'
                  }`}
                >
                  {levers.hiringPacePct > 0 ? '+' : ''}
                  {levers.hiringPacePct}%
                </span>
              </div>
              <input
                id="lever-hiring"
                type="range"
                min={-40}
                max={30}
                step={5}
                value={levers.hiringPacePct}
                onChange={(e) => updateLever('hiringPacePct', Number(e.target.value))}
                className="w-full accent-[#2D6099] cursor-pointer"
              />
              <p className="text-[11px] text-[#486174] leading-snug">
                {t(
                  lang,
                  'Negative values model hiring freezes (like the -20% to -36% student hiring drops); positive values model renewed hiring.',
                  'Les valeurs négatives simulent un gel d’embauche; les valeurs positives simulent une relance.'
                )}
              </p>
            </div>

            {/* Lever 2: Bias Training & Structured Interviews */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="lever-bias" className="font-semibold text-[#173044]">
                  {t(lang, 'Structured Interviews & Bias Training', 'Entrevues structurées et formation')}
                </label>
                <span className="font-mono font-bold text-[#245E94] tabular-nums">
                  {levers.biasTrainingPct}%
                </span>
              </div>
              <input
                id="lever-bias"
                type="range"
                min={0}
                max={100}
                step={5}
                value={levers.biasTrainingPct}
                onChange={(e) => updateLever('biasTrainingPct', Number(e.target.value))}
                className="w-full accent-[#245E94] cursor-pointer"
              />
              <p className="text-[11px] text-[#486174] leading-snug">
                {t(
                  lang,
                  'Based on federal Call to Action results: departments using structured bias training reported 6.6 percentage points less hiring bias.',
                  'Selon les résultats de l’Appel à l’action : -6,6 points de préjugés en embauche dans les organismes formés.'
                )}
              </p>
            </div>

            {/* Lever 3: Workplace Accommodations & Self-ID */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="lever-dta" className="font-semibold text-[#173044]">
                  {t(lang, 'Faster Workplace Accommodations', 'Mesures d’adaptation plus rapides')}
                </label>
                <span className="font-mono font-bold text-[#245E94] tabular-nums">
                  {levers.accommodationReformPct}%
                </span>
              </div>
              <input
                id="lever-dta"
                type="range"
                min={0}
                max={100}
                step={5}
                value={levers.accommodationReformPct}
                onChange={(e) => updateLever('accommodationReformPct', Number(e.target.value))}
                className="w-full accent-[#245E94] cursor-pointer"
              />
              <p className="text-[11px] text-[#486174] leading-snug">
                {t(
                  lang,
                  'Model faster approvals and portable accessibility passports. This is a scenario assumption.',
                  'Modélisez des approbations plus rapides et un passeport d’accessibilité transférable. Il s’agit d’une hypothèse.'
                )}
              </p>
            </div>

            {/* Lever 4: Independent Safe Recourse */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="lever-recourse" className="font-semibold text-[#173044]">
                  {t(lang, 'Independent Safe Complaint Offices', 'Bureaux de plainte indépendants et sûrs')}
                </label>
                <span className="font-mono font-bold text-[#245E94] tabular-nums">
                  {levers.safeRecourseReformPct}%
                </span>
              </div>
              <input
                id="lever-recourse"
                type="range"
                min={0}
                max={100}
                step={5}
                value={levers.safeRecourseReformPct}
                onChange={(e) => updateLever('safeRecourseReformPct', Number(e.target.value))}
                className="w-full accent-[#245E94] cursor-pointer"
              />
              <p className="text-[11px] text-[#486174] leading-snug">
                {t(
                  lang,
                  'Tackles the top reasons employees stay silent: believing nothing will change (62%) or fearing career retaliation (45%).',
                  'Cible les causes principales du silence : croire que rien ne changera (62 %) ou craindre des représailles (45 %).'
                )}
              </p>
            </div>

            {/* Lever 5: Leadership Sponsorship */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="lever-exec" className="font-semibold text-[#173044]">
                  {t(lang, 'Leadership Sponsorship & Promotions', 'Parrainage vers la direction et promotions')}
                </label>
                <span className="font-mono font-bold text-[#245E94] tabular-nums">
                  {levers.execSponsorshipPct}%
                </span>
              </div>
              <input
                id="lever-exec"
                type="range"
                min={0}
                max={100}
                step={5}
                value={levers.execSponsorshipPct}
                onChange={(e) => updateLever('execSponsorshipPct', Number(e.target.value))}
                className="w-full accent-[#245E94] cursor-pointer"
              />
              <p className="text-[11px] text-[#486174] leading-snug">
                {t(
                  lang,
                  'Opens senior management pipelines to narrow the $12,100 Black and $4,200 Indigenous median annual pay gaps.',
                  'Ouvre l’accès aux postes de direction pour réduire les écarts salariaux médians.'
                )}
              </p>
            </div>

            {/* Plain-Language Model Calibration Note */}
            <div className="pt-3 border-t border-[#c6deee] text-[11px] text-[#486174] space-y-1">
              <div className="font-semibold text-[#153b59]">
                {t(lang, 'How these projections are calculated', 'Comment ces projections sont calculées')}
              </div>
              <p className="leading-relaxed">
                {t(
                  lang,
                  `Workforce growth is anchored to the actual 2017–2025 pace (${simulation.historicalSlopePerYear > 0 ? '+' : ''}${simulation.historicalSlopePerYear} percentage points/year). Reform effects phase in steadily from 2026 to 2030 using measured differences across federal departments.`,
                  `La croissance suit le rythme réel 2017–2025 (${simulation.historicalSlopePerYear > 0 ? '+' : ''}${simulation.historicalSlopePerYear} point/an) et les réformes se déploient graduellement de 2026 à 2030.`
                )}
              </p>
            </div>
          </div>

          {/* Right: Live 4-Outcome Comparison + 2017–2035 Trajectory Chart + Plain-Language Verdict */}
          <div className="lg:col-span-8 p-4 sm:p-5 space-y-5 bg-white">
            {/* Synchronized 4-Outcome Live Comparison Cards (Click any card to inspect its 2017-2035 curve) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#153b59]">
                  {t(
                    lang,
                    'Illustrative 2030 Sensitivity Estimates & Uncertainty Ranges (Click Any Card to Graph Below)',
                    'Estimations indicatives 2030 et fourchettes d’incertitude (cliquez une carte pour tracer la courbe)'
                  )}
                </div>
                <span className="text-[11px] text-[#486174]">
                  {t(lang, 'Comparing 2030 Scenario vs. 2030 Status Quo', 'Scénario 2030 c. statu quo 2030')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                {outcomeTiles.map((tile) => {
                  const active = metricLens === tile.id;
                  const improved = tile.lowerIsBetter ? tile.delta <= -0.1 : tile.delta >= 0.1;
                  const worsened = tile.lowerIsBetter ? tile.delta >= 0.1 : tile.delta <= -0.1;
                  const deltaColor = improved
                    ? 'text-[#0a5795]'
                    : worsened
                    ? 'text-[#9c3442]'
                    : 'text-[#486174]';
                  const barColor = improved ? '#2D6099' : worsened ? '#B23844' : '#486174';
                  const halfBand =
                    tile.id === 'rep'
                      ? Math.max(0.8, Number(((p2030.upper95 - p2030.lower95) / 2).toFixed(1)))
                      : tile.id === 'disc'
                      ? 1.5
                      : tile.id === 'bias'
                      ? 2.0
                      : 2.5;
                  const bandLow = Math.max(0, Number((tile.scen2030 - halfBand).toFixed(1)));
                  const bandHigh = Math.min(100, Number((tile.scen2030 + halfBand).toFixed(1)));
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      data-outcome-lens={tile.id}
                      onClick={() => setMetricLens(tile.id)}
                      className={`text-left p-3 rounded-md border transition-colors cursor-pointer space-y-2 ${
                        active
                          ? 'bg-[#eaf3fb] border-[#2D6099] ring-1 ring-[#2D6099]'
                          : 'bg-white border-[#d3e1ed] hover:border-[#2D6099]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold text-[#153b59] leading-tight">
                        {lang === 'fr' ? tile.titleFr : tile.titleEn}
                      </div>
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="font-mono text-lg font-bold text-[#173044] tabular-nums">
                          {formatPct(tile.scen2030, lang, 1)}
                        </span>
                        <span className={`font-mono text-xs font-bold tabular-nums inline-flex items-center gap-0.5 ${deltaColor}`}>
                          {tile.delta < 0 ? (
                            <TrendingDown className="w-3 h-3" aria-hidden="true" />
                          ) : tile.delta > 0 ? (
                            <TrendingUp className="w-3 h-3" aria-hidden="true" />
                          ) : null}
                          {formatPP(tile.delta, lang, 1)}
                        </span>
                      </div>

                      <div className="text-[10px] font-mono text-[#486174] tabular-nums">
                        {t(lang, 'Sensitivity range:', 'Fourchette :')} [{formatPct(bandLow, lang, 1)}–{formatPct(bandHigh, lang, 1)}]
                      </div>

                      {/* Dual comparison bar: Status Quo vs Your Scenario */}
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-[10px] text-[#486174]">
                          <span className="w-14 shrink-0">{t(lang, 'Status quo', 'Statu quo')}</span>
                          <div className="flex-1 h-1.5 bg-[#e2eff9] rounded-xs overflow-hidden">
                            <div
                              className="h-full bg-[#7c96ab] rounded-xs transition-all duration-200"
                              style={{ width: `${Math.min(100, (tile.base2030 / tile.maxScale) * 100)}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums w-11 text-right">{formatPct(tile.base2030, lang, 1)}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#173044]">
                          <span className="w-14 shrink-0">{t(lang, 'Scenario', 'Scénario')}</span>
                          <div className="flex-1 h-1.5 bg-[#e2eff9] rounded-xs overflow-hidden">
                            <div
                              className="h-full rounded-xs transition-all duration-200"
                              style={{
                                width: `${Math.min(100, (tile.scen2030 / tile.maxScale) * 100)}%`,
                                backgroundColor: barColor,
                              }}
                            />
                          </div>
                          <span className="font-mono tabular-nums w-11 text-right">{formatPct(tile.scen2030, lang, 1)}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Trajectory Chart Header & Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#e2eff9]">
              <div className="text-xs font-bold text-[#173044]">
                {metricLens === 'disc'
                  ? t(lang, 'Workplace Discrimination Rate (2017–2035)', 'Taux de discrimination au travail (2017–2035)')
                  : metricLens === 'bias'
                  ? t(lang, 'Experienced Bias in Hiring (2017–2035)', 'Préjugés lors de l’embauche (2017–2035)')
                  : metricLens === 'recourse'
                  ? t(lang, 'Feel Safe Filing a Formal Complaint (2017–2035)', 'Se sentir en sécurité pour porter plainte (2017–2035)')
                  : t(lang, 'Workforce Share vs. Canadian Labour Market (2017–2035)', 'Part de l’effectif c. marché du travail (2017–2035)')}
              </div>

              <div className="flex flex-wrap items-center gap-3.5 text-[11px] font-medium text-[#486174]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-0.5 bg-[#173044] inline-block" />
                  {t(lang, 'Historical (2017–25)', 'Historique (2017–25)')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-0.5 border-t-2 border-dashed border-[#7a91a3] inline-block" />
                  {t(lang, 'Status Quo', 'Statu quo')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-3.5 h-0.5 inline-block ${
                      scenarioIsImprovement ? 'bg-[#2D6099]' : 'bg-[#B23844]'
                    }`}
                  />
                  {t(lang, 'Your Scenario', 'Votre scénario')}
                </span>
              </div>
            </div>

            {/* Interactive SVG Forecast Trajectory Chart */}
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto max-h-[330px] select-none"
              role="img"
              aria-label={t(lang, 'Predictive 2017 to 2035 equity trajectory chart', 'Graphique prédictif 2017 à 2035')}
            >
              {/* Forecast region gentle sky tint */}
              <rect
                x={sx(2025)}
                y={pad.top}
                width={sx(2035) - sx(2025)}
                height={plotH}
                fill="#eaf3fb"
                fillOpacity="0.45"
              />

              {/* Horizontal grid & Y ticks */}
              {yTicks.map((tv, idx) => {
                const cy = sy(tv);
                return (
                  <g key={`yt-${idx}`}>
                    <line
                      x1={pad.left}
                      y1={cy}
                      x2={pad.left + plotW}
                      y2={cy}
                      stroke="#dce9f4"
                      strokeWidth="1"
                    />
                    <text
                      x={pad.left - 8}
                      y={cy + 3.5}
                      textAnchor="end"
                      className="fill-[#486174] text-[10px] font-mono"
                    >
                      {tv.toFixed(1)}%
                    </text>
                  </g>
                );
              })}

              {/* X-axis year ticks */}
              {xTickYears.map((yr) => (
                <g key={yr}>
                  <line
                    x1={sx(yr)}
                    y1={pad.top + plotH}
                    x2={sx(yr)}
                    y2={pad.top + plotH + 4}
                    stroke="#8aa3b8"
                  />
                  <text
                    x={sx(yr)}
                    y={pad.top + plotH + 17}
                    textAnchor="middle"
                    className={`text-[10px] font-mono ${
                      yr === 2025 ? 'fill-[#153b59] font-bold' : 'fill-[#486174]'
                    }`}
                  >
                    {yr}
                  </text>
                </g>
              ))}

              {/* 2025 Present Vertical Divider */}
              <line
                x1={sx(2025)}
                y1={pad.top}
                x2={sx(2025)}
                y2={pad.top + plotH}
                stroke="#245E94"
                strokeWidth="1.2"
                strokeDasharray="4 3"
                opacity="0.7"
              />
              <text
                x={sx(2025) + 6}
                y={pad.top + 12}
                className="fill-[#245E94] text-[10px] font-semibold"
              >
                {t(lang, 'Projected (2026–2035) →', 'Projection (2026–2035) →')}
              </text>

              {/* 95% expected range band for Workforce Share */}
              {metricLens === 'rep' && band95Path && (
                <path d={band95Path} fill="#93b4d0" fillOpacity="0.2" />
              )}

              {/* Highlighted gap fill between Status Quo and Your Scenario */}
              <path
                d={deltaFillPath}
                fill={scenarioIsImprovement ? '#2D6099' : '#B23844'}
                fillOpacity="0.14"
              />

              {/* Canadian Labour Market Benchmark line */}
              {metricLens === 'rep' && wfaBench !== null && simGroup !== 'lgbt' && (
                <g>
                  <line
                    x1={pad.left}
                    y1={sy(wfaBench)}
                    x2={pad.left + plotW}
                    y2={sy(wfaBench)}
                    stroke="#083c6b"
                    strokeWidth="1.4"
                    strokeDasharray="6 4"
                  />
                  <text
                    x={pad.left + plotW - 4}
                    y={sy(wfaBench) - 5}
                    textAnchor="end"
                    className="fill-[#083c6b] text-[10px] font-semibold"
                  >
                    {t(lang, `Canadian Labour Market Benchmark: ${wfaBench}%`, `Repère du marché du travail : ${wfaBench} %`)}
                  </text>
                </g>
              )}

              {/* Historical path (2017–2025) */}
              <path d={histPath} fill="none" stroke="#173044" strokeWidth="2.6" />

              {/* Baseline Status Quo forecast (2025–2035) */}
              <path
                d={basePath}
                fill="none"
                stroke="#7a91a3"
                strokeWidth="2.1"
                strokeDasharray="5 4"
              />

              {/* Policy Scenario forecast (2025–2035) */}
              <path
                d={scenPath}
                fill="none"
                stroke={scenarioIsImprovement ? '#2D6099' : '#B23844'}
                strokeWidth="3"
              />

              {/* Interactive Hover Targets per year */}
              {pts.map((p) => {
                const cx = sx(p.year);
                const cyScen = sy(getSeriesVal(p, 'scenario'));
                const cyBase = sy(getSeriesVal(p, 'baseline'));
                const isHov = hoveredPt.year === p.year;
                return (
                  <g
                    key={p.year}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredYear(p.year)}
                    onMouseLeave={() => setHoveredYear(null)}
                  >
                    <rect
                      x={cx - 14}
                      y={pad.top}
                      width={28}
                      height={plotH}
                      fill="transparent"
                    />
                    {isHov && (
                      <line
                        x1={cx}
                        y1={pad.top}
                        x2={cx}
                        y2={pad.top + plotH}
                        stroke="#7a91a3"
                        strokeWidth="1"
                      />
                    )}
                    <circle cx={cx} cy={cyBase} r={isHov ? 4 : 2.3} fill="#7a91a3" />
                    <circle
                      cx={cx}
                      cy={cyScen}
                      r={isHov ? 5.4 : 3.2}
                      fill={
                        p.isForecast
                          ? scenarioIsImprovement
                            ? '#2D6099'
                            : '#B23844'
                          : '#173044'
                      }
                      stroke="#FFFFFF"
                      strokeWidth="1.3"
                    />
                  </g>
                );
              })}
            </svg>

            {/* Live Year Readout Bar */}
            <div className="px-3.5 py-2.5 bg-[#eaf3fb]/65 border border-[#d3e1ed] rounded-md flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-semibold text-[#173044]">
                {hoveredPt.year}{' '}
                <span className="font-normal text-[#486174]">
                  (
                  {hoveredPt.isForecast
                    ? t(lang, 'Projected', 'Projeté')
                    : t(lang, 'Published Federal Data', 'Données fédérales publiées')}
                  )
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-[#173044]">
                <span>
                  {t(lang, 'Status Quo:', 'Statu quo :')}{' '}
                  <strong>{getSeriesVal(hoveredPt, 'baseline')}%</strong>
                </span>
                <span>
                  {t(lang, 'Your Scenario:', 'Votre scénario :')}{' '}
                  <strong className={scenarioIsImprovement ? 'text-[#0a5795]' : 'text-[#9c3442]'}>
                    {getSeriesVal(hoveredPt, 'scenario')}%
                  </strong>
                </span>
                {metricLens === 'rep' && hoveredPt.isForecast && (
                  <span className="text-[#486174]">
                    {t(lang, 'Expected range:', 'Fourchette :')} {hoveredPt.lower95}%–{hoveredPt.upper95}%
                  </span>
                )}
              </div>
            </div>

            {/* Secondary Financial & Parity Impact Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-md border border-[#d3e1ed] bg-white">
                <div className="text-[11px] text-[#486174]">
                  {t(lang, 'Projected Labour Market Parity Year', 'Année prévue de parité')}
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-[#173044] tabular-nums">
                  {formatParity(simulation.scenarioParityYear)}
                </div>
                <div className="text-[11px] text-[#486174]">
                  {t(lang, 'Status quo:', 'Statu quo :')} {formatParity(simulation.baselineParityYear)}
                </div>
              </div>

              <div className="p-3 rounded-md border border-[#d3e1ed] bg-white">
                <div className="text-[11px] text-[#486174]">
                  {t(lang, 'Estimated Claims & Investigation Savings', 'Économies estimées sur les litiges')}
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-[#0a5795] tabular-nums">
                  ${simulation.summary2030.estimatedClaimsAvoidedM.toFixed(1)}M / {t(lang, 'year', 'an')}
                </div>
                <div className="text-[11px] text-[#486174]">
                  {t(lang, 'Based on $13.9M annual workplace claims', 'Selon 13,9 M$/an en réclamations')}
                </div>
              </div>

              <div className="p-3 rounded-md border border-[#d3e1ed] bg-white">
                <div className="text-[11px] text-[#486174]">
                  {t(lang, 'Estimated Annual Pay Gap Narrowed', 'Réduction estimée de l’écart salarial')}
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-[#2D6099] tabular-nums">
                  ${simulation.summary2030.estimatedSalaryGapReducedCad.toLocaleString()}
                </div>
                <div className="text-[11px] text-[#486174]">
                  {t(lang, 'Per employee median annual earnings', 'Sur le salaire médian annuel')}
                </div>
              </div>
            </div>

            {/* Plain-Language Scenario Verdict */}
            <div className="p-4 rounded-md bg-[#eaf3fb]/60 border border-[#c6deee] space-y-2">
              <div className="text-xs font-bold text-[#153b59]">
                {t(lang, 'Plain-Language Conclusion for This Scenario', 'Conclusion en langage clair pour ce scénario')}
              </div>
              <p className="text-xs sm:text-[13px] font-semibold text-[#173044] leading-relaxed">
                {lang === 'fr' ? simulation.verdictFr : simulation.verdictEn}
              </p>
              <ul className="space-y-1.5 pt-1 text-xs text-[#486174] list-disc pl-4">
                {(lang === 'fr' ? simulation.plainBulletsFr : simulation.plainBulletsEn).map(
                  (bullet, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {bullet}
                    </li>
                  )
                )}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Side-by-Side Comparison of All 6 Scenarios (2030 Outcomes) */}
      <section className="gc-card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#c6deee]">
          <h3 className="font-display text-base font-bold text-[#173044]">
            {t(
              lang,
              `Compare All 6 Scenarios Side by Side for 2030 (${getGroupLabel(simGroup, 'en')})`,
              `Comparer les 6 scénarios côte à côte pour 2030 (${getGroupLabel(simGroup, 'fr')})`
            )}
          </h3>
          <p className="mt-0.5 text-xs text-[#486174]">
            {t(
              lang,
              'Click any scenario row below to load it into the simulator above. Notice how even during a hiring freeze, workplace reforms still lower discrimination and raise confidence in safe complaints.',
              'Cliquez sur n’importe quel scénario ci-dessous pour le charger dans le simulateur. Remarquez que même durant un gel d’embauche, les réformes réduisent la discrimination.'
            )}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-[#eaf3fb]/70 border-b border-[#c6deee] text-[#153b59]">
              <tr>
                <th className="text-left py-2.5 px-4 font-semibold">{t(lang, 'Policy Scenario', 'Scénario')}</th>
                <th className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">{t(lang, '2030 Discrimination', 'Discrimination 2030')}</th>
                <th className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">{t(lang, '2030 Hiring Bias', 'Préjugés 2030')}</th>
                <th className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">{t(lang, '2030 Safe Complaints', 'Plaintes sûres 2030')}</th>
                <th className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">{t(lang, '2030 Workforce Share', 'Effectif 2030')}</th>
                <th className="text-right py-2.5 px-4 font-semibold whitespace-nowrap">{t(lang, 'Est. Annual Savings', 'Économies est.')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2eff9] font-mono tabular-nums">
              {allScenariosComparison.map(({ preset, p30, summary }) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <tr
                    key={preset.id}
                    onClick={() => applyPreset(preset.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#eaf3fb]' : 'hover:bg-[#f7fafd]'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-sans">
                      <div className="font-semibold text-[#173044]">
                        {lang === 'fr' ? preset.fr : preset.en}
                      </div>
                      <div className="text-[11px] text-[#486174] line-clamp-1">
                        {lang === 'fr' ? preset.descriptionFr : preset.descriptionEn}
                      </div>
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold ${
                        summary.discDeltaPP < -0.5
                          ? 'text-[#0a5795]'
                          : summary.discDeltaPP > 0.3
                          ? 'text-[#9c3442]'
                          : 'text-[#173044]'
                      }`}
                    >
                      {p30.scenarioDisc}%
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold ${
                        summary.biasDeltaPP < -0.5
                          ? 'text-[#0a5795]'
                          : summary.biasDeltaPP > 0.3
                          ? 'text-[#9c3442]'
                          : 'text-[#173044]'
                      }`}
                    >
                      {p30.scenarioBias}%
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold ${
                        summary.recourseDeltaPP > 1
                          ? 'text-[#0a5795]'
                          : summary.recourseDeltaPP < -0.5
                          ? 'text-[#9c3442]'
                          : 'text-[#173044]'
                      }`}
                    >
                      {p30.scenarioRecourse}%
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#173044]">{p30.scenarioRep}%</td>
                    <td className="py-2.5 px-4 text-right font-semibold text-[#0a5795]">
                      ${summary.estimatedClaimsAvoidedM.toFixed(1)}M
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: Compound Barrier Exposure Matrix */}
      <section className="gc-card-alert overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#d3e1ed]">
          <h3 className="font-display text-base font-bold text-[#173044]">
            {t(
              lang,
              'Organizations Facing Multiple Overlapping Barriers at Once',
              'Organisations confrontées à plusieurs obstacles simultanés'
            )}
          </h3>
          <p className="mt-0.5 text-xs text-[#486174] max-w-3xl">
            {t(
              lang,
              'Counts how many of the five selected indicators are elevated inside each organization right now, plus projected 2030 discrimination if current 2019–2024 trends continue unchanged. Click any row to open its full profile.',
              'Compte combien des cinq indicateurs sélectionnés sont élevés dans chaque organisation et projette la discrimination en 2030 si rien ne change.'
            )}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#eaf3fb]/70 border-b border-[#d3e1ed] text-[#173044]">
              <tr>
                <th className="text-left py-2.5 px-4 font-semibold">{t(lang, 'Organization', 'Organisation')}</th>
                <th className="text-center py-2.5 px-2 font-semibold">{t(lang, 'Alerts Firing', 'Signaux actifs')}</th>
                <th className="text-right py-2.5 px-2.5 font-semibold">{t(lang, 'Discrimination', 'Discrimination')}</th>
                <th className="text-right py-2.5 px-2.5 font-semibold">{t(lang, 'Hiring Bias', 'Préjugés embauche')}</th>
                <th className="text-right py-2.5 px-2.5 font-semibold">{t(lang, 'Safe Complaints', 'Plaintes sûres')}</th>
                <th className="text-right py-2.5 px-2.5 font-semibold">{t(lang, 'Worst Branch Gap', 'Pire écart dir.')}</th>
                <th className="text-right py-2.5 px-2.5 font-semibold">{t(lang, 'Accommodation comparison on hold', 'Comparaison sur l’adaptation suspendue')}</th>
                <th className="text-right py-2.5 px-4 font-semibold">{t(lang, '2030 Est. Discr.', 'Est. 2030 Discr.')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eaf3fb] font-mono tabular-nums">
              {barrierProfiles.slice(0, 20).map((row) => (
                <tr
                  key={row.deptId}
                  onClick={() => onOpenDepartment(row.deptId)}
                  className="hover:bg-[#f1f6f9] cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4 font-sans">
                    <div className="font-semibold text-[#173044]">
                      {lang === 'fr' ? row.nameFr : row.name}
                    </div>
                    <div className="text-[11px] text-[#486174]">
                      {row.sector} · {row.employees.toLocaleString()} {t(lang, 'employees', 'employés')}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    <span
                      className={`font-bold ${
                        row.activeLayersCount >= 4
                          ? 'text-[#9c3442]'
                          : row.activeLayersCount >= 2
                          ? 'text-[#0a5795]'
                          : 'text-[#486174]'
                      }`}
                    >
                      {row.activeLayersCount} / {row.totalMeasuredLayers}
                    </span>
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-right ${
                      row.flags.highDiscrimination ? 'text-[#9c3442] font-bold' : 'text-[#173044]'
                    }`}
                  >
                    {row.values.q65 !== null ? `${row.values.q65}%` : '—'}
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-right ${
                      row.flags.highHiringBias ? 'text-[#9c3442] font-bold' : 'text-[#173044]'
                    }`}
                  >
                    {row.values.sta14a !== null ? `${row.values.sta14a}%` : '—'}
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-right ${
                      row.flags.lowRecourseSafety ? 'text-[#9c3442] font-bold' : 'text-[#173044]'
                    }`}
                  >
                    {row.values.q42 !== null ? `${row.values.q42}%` : '—'}
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-right ${
                      row.flags.severeBranchSpike ? 'text-[#9c3442] font-bold' : 'text-[#173044]'
                    }`}
                  >
                    {row.values.branchMaxGap !== null ? `+${row.values.branchMaxGap} pts` : '—'}
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-right ${
                      row.flags.steepAccommodationGap ? 'text-[#9c3442] font-bold' : 'text-[#173044]'
                    }`}
                  >
                    {t(lang, 'Under review', 'En cours de vérification')}
                  </td>
                  <td className="py-2.5 px-4 text-right font-semibold text-[#173044]">
                    {row.projected2030Q65 !== null ? `${row.projected2030Q65}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
