import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Download } from 'lucide-react';
import { GcEquitySnapshot, Language } from '../types/equity';
import {
  fetchPartition,
  HistoricPsesBundlePartition,
  triggerCsvDownload,
} from '../utils/partitionLoader';
import {
  buildHistoricOrgTrendsCsv,
  buildSynchronizedTimeline,
  computeEquityGroupGap,
  computeOrgShiftRanking,
  summarizeMetricArc,
} from '../utils/historicTrends';
import { t } from '../utils/i18n';

interface HistoricSurveyPanelProps {
  snapshot: GcEquitySnapshot;
  lang: Language;
  onOpenDepartment?: (deptId: string) => void;
  compact?: boolean;
}

type HistoricLens = 'equity' | 'synced' | 'orgs' | 'gaps';

const EQUITY_LINE_COLORS: Record<
  string,
  { stroke: string; dash?: string; width: number }
> = {
  all: { stroke: '#173044', dash: '5 4', width: 2.2 },
  pwd: { stroke: '#9c3442', width: 2.8 },
  black: { stroke: '#c95b3c', width: 2.6 },
  ind: { stroke: '#0a5795', width: 2.5 },
  rac: { stroke: '#4d82b8', width: 2.2 },
  woman: { stroke: '#6c8496', dash: '3 3', width: 1.9 },
};

const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';

export function HistoricSurveyPanel({
  snapshot,
  lang,
  onOpenDepartment,
  compact = false,
}: HistoricSurveyPanelProps) {
  const [bundle, setBundle] = useState<HistoricPsesBundlePartition | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeLens, setActiveLens] = useState<HistoricLens>('equity');
  const [equityTopicId, setEquityTopicId] = useState<string>('discrimination');
  const [orgMetricId, setOrgMetricId] = useState<string>('discrimination');
  const [selectedOrgName, setSelectedOrgName] = useState<string>(
    'Employment and Social Development Canada'
  );
  const [hoveredSyncYear, setHoveredSyncYear] = useState<number>(2024);

  useEffect(() => {
    let active = true;
    fetchPartition<HistoricPsesBundlePartition>('historic-pses-bundle.json')
      .then((data) => {
        if (!active) return;
        setBundle(data);
        if (
          data.orgTrends2019to2024.length > 0 &&
          !data.orgTrends2019to2024.some((o) => o.orgEn === selectedOrgName)
        ) {
          setSelectedOrgName(data.orgTrends2019to2024[0].orgEn);
        }
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Unable to load historic survey data');
      });
    return () => {
      active = false;
    };
  }, []);

  const activeEquityTopic = useMemo(() => {
    if (!bundle) return null;
    return (
      bundle.equityGroupHistory.find((tp) => tp.id === equityTopicId) ||
      bundle.equityGroupHistory[0] ||
      null
    );
  }, [bundle, equityTopicId]);

  const syncedTimeline = useMemo(() => {
    if (!bundle) return [];
    return buildSynchronizedTimeline(snapshot, bundle);
  }, [snapshot, bundle]);

  const orgMetricsCatalog = useMemo(() => {
    if (!bundle) return [];
    const allowed = new Set([
      'discrimination',
      'harassment',
      'safeComplain',
      'fairPromotion',
      'respectDifferences',
      'treatedWithRespect',
      'feelingValued',
      'psychHealthy',
      'accommodationsSatisfied',
      'speakRacismSafe',
      'callToActionImpact',
    ]);
    return bundle.federalLongSpan.filter((m) => allowed.has(m.id));
  }, [bundle]);

  const activeOrgMetric = useMemo(() => {
    return (
      orgMetricsCatalog.find((m) => m.id === orgMetricId) ||
      orgMetricsCatalog[0] ||
      null
    );
  }, [orgMetricsCatalog, orgMetricId]);

  const orgRanking = useMemo(() => {
    if (!bundle || !activeOrgMetric) return null;
    return computeOrgShiftRanking(
      bundle.orgTrends2019to2024,
      activeOrgMetric.id,
      activeOrgMetric.direction,
      6
    );
  }, [bundle, activeOrgMetric]);

  const selectedOrgRow = useMemo(() => {
    if (!bundle) return null;
    return (
      bundle.orgTrends2019to2024.find((o) => o.orgEn === selectedOrgName) ||
      bundle.orgTrends2019to2024[0] ||
      null
    );
  }, [bundle, selectedOrgName]);

  if (loadError) {
    return (
      <div className="gc-card p-5 text-sm text-[#9c3442]">
        {t(
          lang,
          'Could not load the historic employee survey dataset right now.',
          'Impossible de charger l’historique du sondage auprès des fonctionnaires pour le moment.'
        )}
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="gc-card p-6 space-y-3" aria-busy="true">
        <div className="h-5 w-72 bg-[#eaf3fb] rounded" />
        <div className="h-4 w-full max-w-xl bg-[#f1f6f9] rounded" />
        <div className="h-56 w-full bg-[#f1f6f9] rounded" />
      </div>
    );
  }

  const lenses: Array<{ id: HistoricLens; en: string; fr: string }> = [
    { id: 'equity', en: 'By equity group (2017–2024)', fr: 'Par groupe d’équité (2017–2024)' },
    { id: 'synced', en: 'All datasets together (2017–2025)', fr: 'Tous les jeux de données (2017–2025)' },
    { id: 'orgs', en: 'By organization (70 orgs)', fr: 'Par organisation (70 org.)' },
    { id: 'gaps', en: 'Leaders vs. staff & frontline jobs', fr: 'Direction c. personnel et emplois' },
  ];

  // Key headline numbers from bundle
  const psychMetric = bundle.federalLongSpan.find((m) => m.id === 'psychHealthy');
  const promoMetric = bundle.federalLongSpan.find((m) => m.id === 'fairPromotion');
  const respectMetric = bundle.federalLongSpan.find((m) => m.id === 'respectDifferences');
  const psychArc = psychMetric ? summarizeMetricArc(psychMetric) : null;
  const promoArc = promoMetric ? summarizeMetricArc(promoMetric) : null;
  const respectArc = respectMetric ? summarizeMetricArc(respectMetric) : null;

  return (
    <div className="space-y-6">
      {/* Header + 4-lens switcher */}
      <section className="gc-card overflow-hidden">
        <div className="p-4 border-b border-[#d3e1ed] bg-[#f1f6f9] space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
            <div className="min-w-0 max-w-3xl">
              <div className="text-xs font-medium text-[#486174]">
                {t(
                  lang,
                  'Federal Employee Survey History (2011–2024) · Linked with Workforce, Pay & Staffing',
                  'Historique du Sondage auprès des fonctionnaires (2011–2024) · Croisé avec effectif, salaires et dotation'
                )}
              </div>
              <h2 className="mt-0.5 font-display text-lg sm:text-xl font-bold text-[#173044] text-balance">
                {t(
                  lang,
                  'How everyday workplace climate changed across the federal public service',
                  'Comment le climat de travail quotidien a évolué dans la fonction publique fédérale'
                )}
              </h2>
              <p className="mt-1 text-xs sm:text-[13px] text-[#486174] leading-relaxed">
                {t(
                  lang,
                  'Workplace climate improved noticeably during the 2020–2022 remote-work and hiring wave, then pulled back sharply in 2024 across psychological health, fair promotion, and respect — especially for equity-deserving groups.',
                  'Le climat de travail s’est nettement amélioré pendant la vague de télétravail et d’embauches de 2020–2022, avant de reculer fortement en 2024 pour la santé psychologique, les promotions équitables et le respect — surtout pour les groupes visés par l’équité.'
                )}
              </p>
            </div>

            {!compact && (
              <div className="grid grid-cols-3 gap-2 shrink-0">
                <div className="px-2.5 sm:px-3 py-2 bg-white border border-[#d3e1ed] rounded-lg">
                  <div className="text-[10px] sm:text-[11px] text-[#486174] truncate">
                    {t(lang, 'Healthy workplace', 'Milieu sain')}
                  </div>
                  <div className="font-mono text-xs sm:text-[15px] font-bold text-[#9c3442] tabular-nums whitespace-nowrap">
                    {psychArc?.peakValue ?? 68}%→{psychArc?.latestValue ?? 59}%
                  </div>
                  <div className="text-[10px] text-[#486174] tabular-nums">
                    {t(lang, '2022 to 2024', '2022 à 2024')}
                  </div>
                </div>
                <div className="px-2.5 sm:px-3 py-2 bg-white border border-[#d3e1ed] rounded-lg">
                  <div className="text-[10px] sm:text-[11px] text-[#486174] truncate">
                    {t(lang, 'Fair promotion', 'Promotions')}
                  </div>
                  <div className="font-mono text-xs sm:text-[15px] font-bold text-[#9c3442] tabular-nums whitespace-nowrap">
                    {promoArc?.peakValue ?? 60}%→{promoArc?.latestValue ?? 51}%
                  </div>
                  <div className="text-[10px] text-[#486174] tabular-nums">
                    {t(lang, '2022 to 2024', '2022 à 2024')}
                  </div>
                </div>
                <div className="px-2.5 sm:px-3 py-2 bg-white border border-[#d3e1ed] rounded-lg">
                  <div className="text-[10px] sm:text-[11px] text-[#486174] truncate">
                    {t(lang, 'Respects differences', 'Respect diff.')}
                  </div>
                  <div className="font-mono text-xs sm:text-[15px] font-bold text-[#9c3442] tabular-nums whitespace-nowrap">
                    {respectArc?.firstValue ?? 72}%→{respectArc?.latestValue ?? 69}%
                  </div>
                  <div className="text-[10px] text-[#486174] tabular-nums">
                    {t(lang, '2011 to 2024', '2011 à 2024')}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Segmented lens switcher */}
          <div
            role="tablist"
            aria-label={t(lang, 'Historic survey views', 'Vues historiques du sondage')}
            className="flex flex-wrap items-center gap-1.5"
          >
            {lenses.map((lens) => {
              const active = activeLens === lens.id;
              return (
                <button
                  key={lens.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveLens(lens.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#083c6b] text-white border-[#083c6b]'
                      : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
                  }`}
                >
                  {lang === 'fr' ? lens.fr : lens.en}
                </button>
              );
            })}
          </div>
        </div>

        {/* LENS 1: EQUITY GROUPS OVER TIME (2017–2024) */}
        {activeLens === 'equity' && activeEquityTopic && (
          <div className="p-4 sm:p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#173044]">
                  {lang === 'fr' ? activeEquityTopic.labelFr : activeEquityTopic.labelEn}
                </h3>
                <p className="mt-0.5 text-xs text-[#486174]">
                  {lang === 'fr' ? activeEquityTopic.noteFr : activeEquityTopic.noteEn}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {bundle.equityGroupHistory.map((tp) => {
                  const active = tp.id === activeEquityTopic.id;
                  const shortLabels: Record<string, { en: string; fr: string }> = {
                    discrimination: { en: 'Discrimination', fr: 'Discrimination' },
                    harassment: { en: 'Harassment', fr: 'Harcèlement' },
                    respectDifferences: { en: 'Respect', fr: 'Respect' },
                    fairPromotion: { en: 'Promotions', fr: 'Promotions' },
                    speakRacismSafe: { en: 'Speaking on racism', fr: 'Parler de racisme' },
                  };
                  const lbl = shortLabels[tp.id] || { en: tp.labelEn, fr: tp.labelFr };
                  return (
                    <button
                      key={tp.id}
                      type="button"
                      onClick={() => setEquityTopicId(tp.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#2D6099] text-white border-[#2D6099]'
                          : 'bg-[#f1f6f9] text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
                      }`}
                    >
                      {lang === 'fr' ? lbl.fr : lbl.en}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              {/* SVG Multi-line Chart */}
              <div className="lg:col-span-2">
                {(() => {
                  const years = [2017, 2019, 2020, 2022, 2024];
                  const activeYears = years.filter((yr) =>
                    activeEquityTopic.series.some((s) => s.values[String(yr)] !== null && s.values[String(yr)] !== undefined)
                  );
                  const allNums = activeEquityTopic.series.flatMap((s) =>
                    activeYears
                      .map((yr) => s.values[String(yr)])
                      .filter((v): v is number => v !== null && v !== undefined)
                  );
                  const minV = allNums.length ? Math.max(0, Math.floor((Math.min(...allNums) - 4) / 5) * 5) : 0;
                  const maxV = allNums.length ? Math.min(100, Math.ceil((Math.max(...allNums) + 5) / 5) * 5) : 100;

                  const w = 640;
                  const h = 300;
                  const pad = { top: 24, right: 28, bottom: 40, left: 46 };
                  const innerW = w - pad.left - pad.right;
                  const innerH = h - pad.top - pad.bottom;
                  const xAt = (idx: number) =>
                    pad.left + (activeYears.length <= 1 ? innerW / 2 : (idx / (activeYears.length - 1)) * innerW);
                  const yAt = (val: number) =>
                    pad.top + innerH - ((val - minV) / Math.max(1, maxV - minV)) * innerH;

                  const yTicks = Array.from({ length: 5 }, (_, i) => minV + ((maxV - minV) * i) / 4);
                  const showRecallBreak =
                    (activeEquityTopic.id === 'discrimination' || activeEquityTopic.id === 'harassment') &&
                    activeYears[0] === 2017 &&
                    activeYears.length > 1;

                  return (
                    <div className="space-y-3">
                      <svg
                        viewBox={`0 0 ${w} ${h}`}
                        role="img"
                        aria-label={lang === 'fr' ? activeEquityTopic.labelFr : activeEquityTopic.labelEn}
                        className="w-full h-auto block"
                        style={{ fontFamily: FONT_STACK }}
                      >
                        <rect
                          x={pad.left}
                          y={pad.top}
                          width={innerW}
                          height={innerH}
                          fill="#fafcfe"
                          stroke="#d3e1ed"
                          rx={4}
                        />
                        {yTicks.map((tv, i) => (
                          <g key={i}>
                            <line
                              x1={pad.left}
                              x2={pad.left + innerW}
                              y1={yAt(tv)}
                              y2={yAt(tv)}
                              stroke="#e5eff7"
                              strokeDasharray="2 3"
                            />
                            <text
                              x={pad.left - 8}
                              y={yAt(tv) + 4}
                              textAnchor="end"
                              fill="#486174"
                              fontSize="10.5"
                              style={{ fontVariantNumeric: 'tabular-nums' }}
                            >
                              {Math.round(tv)}%
                            </text>
                          </g>
                        ))}

                        {/* Subtle recall-window separator between 2017 (2-yr recall) and 2019+ (12-mo recall) */}
                        {showRecallBreak && (
                          <g>
                            <line
                              x1={(xAt(0) + xAt(1)) / 2}
                              x2={(xAt(0) + xAt(1)) / 2}
                              y1={pad.top}
                              y2={pad.top + innerH}
                              stroke="#b9cad8"
                              strokeDasharray="4 3"
                            />
                            <text
                              x={(xAt(0) + xAt(1)) / 2 + 5}
                              y={pad.top + 13}
                              fill="#486174"
                              fontSize="9.5"
                            >
                              {t(lang, '12-month window starts →', 'Fenêtre de 12 mois →')}
                            </text>
                          </g>
                        )}

                        {/* X-axis year ticks */}
                        {activeYears.map((yr, idx) => (
                          <g key={yr}>
                            <line
                              x1={xAt(idx)}
                              x2={xAt(idx)}
                              y1={pad.top + innerH}
                              y2={pad.top + innerH + 5}
                              stroke="#8aa4ba"
                            />
                            <text
                              x={xAt(idx)}
                              y={pad.top + innerH + 20}
                              textAnchor="middle"
                              fill={yr === 2024 ? '#083c6b' : '#486174'}
                              fontSize="11"
                              fontWeight={yr === 2024 ? '700' : '500'}
                              style={{ fontVariantNumeric: 'tabular-nums' }}
                            >
                              {yr}
                            </text>
                          </g>
                        ))}

                        {/* Series paths & dots */}
                        {activeEquityTopic.series.map((ser) => {
                          const style = EQUITY_LINE_COLORS[ser.groupId] || { stroke: '#2D6099', width: 2 };
                          const pts = activeYears
                            .map((yr, idx) => ({
                              yr,
                              x: xAt(idx),
                              v: ser.values[String(yr)],
                            }))
                            .filter((p): p is { yr: number; x: number; v: number } => p.v !== null && p.v !== undefined);

                          if (pts.length === 0) return null;

                          // Connect consecutive points cleanly; dashed connector if skipping an unpublished year
                          return (
                            <g key={ser.groupId}>
                              {pts.slice(0, -1).map((p, idx) => {
                                const next = pts[idx + 1];
                                const yrIdxA = activeYears.indexOf(p.yr);
                                const yrIdxB = activeYears.indexOf(next.yr);
                                const skipped = yrIdxB - yrIdxA > 1 || (showRecallBreak && p.yr === 2017);
                                return (
                                  <line
                                    key={`${ser.groupId}-${p.yr}`}
                                    x1={p.x}
                                    y1={yAt(p.v)}
                                    x2={next.x}
                                    y2={yAt(next.v)}
                                    stroke={style.stroke}
                                    strokeWidth={style.width}
                                    strokeDasharray={skipped ? '3 4' : style.dash}
                                    strokeOpacity={skipped ? 0.65 : 0.95}
                                  />
                                );
                              })}
                              {pts.map((p) => (
                                <g key={`${ser.groupId}-pt-${p.yr}`}>
                                  <circle
                                    cx={p.x}
                                    cy={yAt(p.v)}
                                    r={p.yr === 2024 ? 5 : 3.8}
                                    fill={p.yr === 2024 ? style.stroke : '#ffffff'}
                                    stroke={style.stroke}
                                    strokeWidth={2}
                                  >
                                    <title>
                                      {`${lang === 'fr' ? ser.labelFr : ser.labelEn} (${p.yr}): ${p.v}%`}
                                    </title>
                                  </circle>
                                </g>
                              ))}
                            </g>
                          );
                        })}
                      </svg>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#2d4d65]">
                        {activeEquityTopic.series.map((ser) => {
                          const style = EQUITY_LINE_COLORS[ser.groupId] || { stroke: '#2D6099', width: 2 };
                          return (
                            <span key={ser.groupId} className="inline-flex items-center gap-1.5">
                              <span
                                className="inline-block w-4 h-0.5"
                                style={{
                                  backgroundColor: style.dash ? 'transparent' : style.stroke,
                                  borderTop: style.dash ? `2px dashed ${style.stroke}` : undefined,
                                }}
                                aria-hidden="true"
                              />
                              <span>{lang === 'fr' ? ser.labelFr : ser.labelEn}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Right-side 2024 Comparison Bars */}
              <div className="border-t lg:border-t-0 lg:border-l border-[#d3e1ed] pt-4 lg:pt-0 lg:pl-5 space-y-3">
                <div className="text-xs font-semibold text-[#173044]">
                  {t(lang, 'Latest 2024 results vs. federal average', 'Résultats 2024 c. moyenne fédérale')}
                </div>
                <div className="space-y-3">
                  {activeEquityTopic.series.map((ser) => {
                    const v24 = ser.values['2024'];
                    const gap = ser.groupId === 'all' ? 0 : computeEquityGroupGap(activeEquityTopic, ser.groupId, 2024);
                    const style = EQUITY_LINE_COLORS[ser.groupId] || { stroke: '#2D6099', width: 2 };
                    const isWorse =
                      gap !== null &&
                      gap !== 0 &&
                      (activeEquityTopic.direction === 'lower_better' ? gap > 0 : gap < 0);
                    const maxBar = activeEquityTopic.direction === 'lower_better' ? 40 : 100;
                    return (
                      <div key={ser.groupId} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-[#173044] truncate">
                            {lang === 'fr' ? ser.labelFr : ser.labelEn}
                          </span>
                          <span className="font-mono font-semibold tabular-nums whitespace-nowrap text-[#173044]">
                            {v24 !== null && v24 !== undefined ? `${v24}%` : '—'}
                            {gap !== null && ser.groupId !== 'all' && (
                              <span className={`ml-1.5 text-[11px] ${isWorse ? 'text-[#9c3442]' : 'text-[#0a5795]'}`}>
                                ({gap > 0 ? '+' : ''}
                                {gap} pts)
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                          <div
                            className="h-full rounded-xs"
                            style={{
                              width: `${v24 !== null && v24 !== undefined ? Math.min(100, (v24 / maxBar) * 100) : 0}%`,
                              backgroundColor: style.stroke,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="pt-2 border-t border-[#d3e1ed] text-[11px] text-[#486174] leading-relaxed">
                  {t(
                    lang,
                    'Dotted segments mark years where a group aggregate was not separately published or where the survey recall window changed from 2 years (2017) to 12 months (2019 onward).',
                    'Les segments pointillés indiquent les années où un agrégat n’a pas été publié séparément ou lorsque la fenêtre du sondage est passée de 2 ans (2017) à 12 mois (depuis 2019).'
                  )}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* LENS 2: SYNCHRONIZED MULTI-DATASET TIMELINE (2017–2025) + 13-YEAR ANCHORS */}
        {activeLens === 'synced' && syncedTimeline.length > 0 && (
          <div className="p-4 sm:p-5 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#173044]">
                  {t(
                    lang,
                    'Four federal datasets lined up on one timeline (2017–2025)',
                    'Quatre jeux de données fédéraux alignés sur une même chronologie (2017–2025)'
                  )}
                </h3>
                <p className="mt-0.5 text-xs text-[#486174]">
                  {t(
                    lang,
                    'Click any year below to see how federal hiring growth, workforce diversity, pay gaps, and employee survey climate moved side by side.',
                    'Cliquez sur une année ci-dessous pour comparer en parallèle la taille de l’effectif, la représentation, les écarts salariaux et le climat de travail.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1 shrink-0">
                {syncedTimeline.map((pt) => (
                  <button
                    key={pt.year}
                    type="button"
                    onClick={() => setHoveredSyncYear(pt.year)}
                    className={`px-2 py-1 text-xs font-mono font-semibold rounded border tabular-nums cursor-pointer ${
                      hoveredSyncYear === pt.year
                        ? 'bg-[#083c6b] text-white border-[#083c6b]'
                        : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:bg-[#eaf3fb]'
                    }`}
                  >
                    {pt.year}
                  </button>
                ))}
              </div>
            </div>

            {/* Selected Year Unified Readout Strip */}
            {(() => {
              const activePt = syncedTimeline.find((p) => p.year === hoveredSyncYear) || syncedTimeline[syncedTimeline.length - 1];
              return (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 bg-[#f1f6f9] border border-[#d3e1ed] rounded-lg">
                  <div>
                    <div className="text-[11px] text-[#486174]">
                      {t(lang, `Core workforce (${activePt.year})`, `Effectif central (${activePt.year})`)}
                    </div>
                    <div className="font-mono text-lg font-bold text-[#173044] tabular-nums">
                      {activePt.headcount ? `${(activePt.headcount / 1000).toFixed(1)}k` : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#486174]">
                      {t(lang, 'Racialized / Indigenous / Disability', 'Racisés / Autoch. / Handicap')}
                    </div>
                    <div className="font-mono text-base font-bold text-[#0a5795] tabular-nums">
                      {activePt.racializedRepPct ?? '—'}% / {activePt.indigenousRepPct ?? '—'}% / {activePt.disabilityRepPct ?? '—'}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#486174]">
                      {t(lang, 'Black vs. Non-Racialized pay gap', 'Écart salarial (Noirs c. non-racisés)')}
                    </div>
                    <div className="font-mono text-lg font-bold text-[#9c3442] tabular-nums">
                      {activePt.blackSalaryGapDollars !== null
                        ? `-$${activePt.blackSalaryGapDollars.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')}`
                        : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#486174]">
                      {t(lang, 'Healthy workplace / Discrimination', 'Milieu sain / Discrimination')}
                    </div>
                    <div className="font-mono text-base font-bold text-[#173044] tabular-nums">
                      {activePt.psychHealthyPct !== null
                        ? `${activePt.psychHealthyPct}% / ${activePt.discriminationPct ?? '—'}%`
                        : t(lang, 'No survey wave', 'Pas de sondage')}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 4 Aligned Mini-Charts on Shared 2017–2025 Axis */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(
                [
                  {
                    id: 'headcount',
                    titleEn: '1. Core Federal Workforce Size (2017–2025)',
                    titleFr: '1. Taille de l’effectif fédéral central (2017–2025)',
                    subEn: 'Grew rapidly 2020–2024 (+38k), then stalled in 2025 under budget restraint.',
                    subFr: 'Croissance rapide 2020–2024 (+38 k), puis stagnation en 2025 avec les compressions.',
                    color: '#083c6b',
                    min: 195000,
                    max: 275000,
                    fmt: (v: number) => `${(v / 1000).toFixed(0)}k`,
                    get: (p: (typeof syncedTimeline)[number]) => p.headcount,
                  },
                  {
                    id: 'rep',
                    titleEn: '2. Racialized Workforce Share (2017–2025)',
                    titleFr: '2. Part des employés racisés (2017–2025)',
                    subEn: 'Rose steadily from 15.1% to 23.9% during expansion years.',
                    subFr: 'Hausse continue de 15,1 % à 23,9 % pendant les années d’expansion.',
                    color: '#2D6099',
                    min: 12,
                    max: 26,
                    fmt: (v: number) => `${v.toFixed(0)}%`,
                    get: (p: (typeof syncedTimeline)[number]) => p.racializedRepPct,
                  },
                  {
                    id: 'pay',
                    titleEn: '3. Median Annual Pay Gap: Black vs. Non-Racialized',
                    titleFr: '3. Écart salarial médian : Noirs c. non-racisés',
                    subEn: 'Persisted between $8,800 and $11,900 every year despite rising representation.',
                    subFr: 'Persiste entre 8 800 $ et 11 900 $ chaque année malgré la hausse de représentation.',
                    color: '#B23844',
                    min: 7000,
                    max: 13000,
                    fmt: (v: number) => `$${(v / 1000).toFixed(0)}k`,
                    get: (p: (typeof syncedTimeline)[number]) => p.blackSalaryGapDollars,
                  },
                  {
                    id: 'climate',
                    titleEn: '4. Psychologically Healthy Workplace (Survey Waves)',
                    titleFr: '4. Milieu psychologiquement sain (vagues du sondage)',
                    subEn: 'Peaked at 68% in 2020–2022, then fell 9 points to 59% as restraint began.',
                    subFr: 'Sommet de 68 % en 2020–2022, puis baisse de 9 points à 59 % au début des compressions.',
                    color: '#9c3442',
                    min: 50,
                    max: 75,
                    fmt: (v: number) => `${v}%`,
                    get: (p: (typeof syncedTimeline)[number]) => p.psychHealthyPct,
                  },
                ] as const
              ).map((track) => {
                const w = 440;
                const h = 152;
                const pad = { top: 14, right: 16, bottom: 26, left: 42 };
                const iw = w - pad.left - pad.right;
                const ih = h - pad.top - pad.bottom;
                const xScale = (yr: number) => pad.left + ((yr - 2017) / 8) * iw;
                const yScale = (v: number) => pad.top + ih - ((v - track.min) / (track.max - track.min)) * ih;

                const validPts = syncedTimeline
                  .map((p) => ({ yr: p.year, val: track.get(p) }))
                  .filter((p): p is { yr: number; val: number } => p.val !== null);
                const pathD = validPts
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.yr).toFixed(1)} ${yScale(p.val).toFixed(1)}`)
                  .join(' ');

                return (
                  <div key={track.id} className="p-3.5 bg-white border border-[#d3e1ed] rounded-lg space-y-2">
                    <div>
                      <div className="text-xs font-bold text-[#173044]">
                        {lang === 'fr' ? track.titleFr : track.titleEn}
                      </div>
                      <div className="text-[11px] text-[#486174]">
                        {lang === 'fr' ? track.subFr : track.subEn}
                      </div>
                    </div>
                    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block" style={{ fontFamily: FONT_STACK }}>
                      {[0, 0.5, 1].map((frac, idx) => {
                        const val = track.min + frac * (track.max - track.min);
                        return (
                          <g key={idx}>
                            <line
                              x1={pad.left}
                              x2={pad.left + iw}
                              y1={yScale(val)}
                              y2={yScale(val)}
                              stroke="#eaf1f7"
                            />
                            <text
                              x={pad.left - 6}
                              y={yScale(val) + 3.5}
                              textAnchor="end"
                              fill="#486174"
                              fontSize="9.5"
                              style={{ fontVariantNumeric: 'tabular-nums' }}
                            >
                              {track.fmt(val)}
                            </text>
                          </g>
                        );
                      })}
                      {/* Active year crosshair */}
                      <line
                        x1={xScale(hoveredSyncYear)}
                        x2={xScale(hoveredSyncYear)}
                        y1={pad.top}
                        y2={pad.top + ih}
                        stroke="#083c6b"
                        strokeWidth={1.2}
                        strokeDasharray="3 3"
                        opacity={0.55}
                      />
                      {pathD && (
                        <path
                          d={pathD}
                          fill="none"
                          stroke={track.color}
                          strokeWidth={2.4}
                        />
                      )}
                      {validPts.map((pt) => (
                        <circle
                          key={pt.yr}
                          cx={xScale(pt.yr)}
                          cy={yScale(pt.val)}
                          r={pt.yr === hoveredSyncYear ? 5 : 3.2}
                          fill={pt.yr === hoveredSyncYear ? track.color : '#ffffff'}
                          stroke={track.color}
                          strokeWidth={2}
                          className="cursor-pointer"
                          onClick={() => setHoveredSyncYear(pt.yr)}
                        >
                          <title>{`${pt.yr}: ${track.fmt(pt.val)}`}</title>
                        </circle>
                      ))}
                      {[2017, 2019, 2021, 2023, 2025].map((yr) => (
                        <text
                          key={yr}
                          x={xScale(yr)}
                          y={pad.top + ih + 16}
                          textAnchor="middle"
                          fill={yr === hoveredSyncYear ? '#083c6b' : '#486174'}
                          fontSize="9.5"
                          fontWeight={yr === hoveredSyncYear ? '700' : '400'}
                          className="cursor-pointer"
                          onClick={() => setHoveredSyncYear(yr)}
                        >
                          {yr}
                        </text>
                      ))}
                    </svg>
                  </div>
                );
              })}
            </div>

            {/* 13-Year Long-Range Federal Benchmark Visual (2011 → 2019 → 2022 → 2024) */}
            <div className="pt-4 border-t border-[#d3e1ed] space-y-3">
              <div>
                <h4 className="font-display text-sm font-bold text-[#173044]">
                  {t(
                    lang,
                    'Looking further back: 13-year federal benchmarks (2011 to 2024)',
                    'Recul sur 13 ans : repères fédéraux de 2011 à 2024'
                  )}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Four core questions tracked cleanly since 2011 show how little long-term trust has shifted — and how 2024 erased much of the 2020–2022 gain.',
                    'Quatre questions suivies depuis 2011 montrent la lenteur des gains durables et comment 2024 a effacé une grande partie des avancées de 2020–2022.'
                  )}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {bundle.earlierAnchors.map((a) => {
                  const pts = [
                    { yr: '2011', v: a.y2011 },
                    { yr: '2019', v: a.y2019 },
                    { yr: '2022', v: a.y2022 },
                    { yr: '2024', v: a.y2024 },
                  ].filter((p): p is { yr: string; v: number } => p.v !== null);
                  const delta11to24 =
                    a.y2011 !== null && a.y2024 !== null ? Number((a.y2024 - a.y2011).toFixed(1)) : null;
                  return (
                    <div key={a.id} className="p-3.5 bg-[#fafcfe] border border-[#d3e1ed] rounded-lg space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[#173044]">
                          {lang === 'fr' ? a.labelFr : a.labelEn}
                        </span>
                        {delta11to24 !== null && (
                          <span
                            className={`font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                              delta11to24 < 0 ? 'text-[#9c3442]' : 'text-[#0a5795]'
                            }`}
                          >
                            {delta11to24 > 0 ? '+' : ''}
                            {delta11to24} pts
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {pts.map((p) => (
                          <div key={p.yr} className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] text-[#486174] font-mono tabular-nums">
                              <span>{p.yr}</span>
                              <span className="font-bold text-[#173044]">{p.v}%</span>
                            </div>
                            <div className="h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                              <div
                                className="h-full rounded-xs"
                                style={{
                                  width: `${Math.min(100, p.v)}%`,
                                  backgroundColor:
                                    p.yr === '2024'
                                      ? '#B23844'
                                      : p.yr === '2022'
                                      ? '#2D6099'
                                      : '#7b9ab3',
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* LENS 3: ORGANIZATION TRAJECTORIES (70 ORGS, 2019–2024) + BIGGEST SHIFTS */}
        {activeLens === 'orgs' && activeOrgMetric && orgRanking && (
          <div className="p-4 sm:p-5 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
                <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#486174] sm:min-w-[240px]">
                  <span>{t(lang, 'Workplace measure', 'Indicateur de milieu de travail')}</span>
                  <select
                    value={activeOrgMetric.id}
                    onChange={(e) => setOrgMetricId(e.target.value)}
                    className="h-9 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md"
                  >
                    {orgMetricsCatalog.map((m) => (
                      <option key={m.id} value={m.id}>
                        {lang === 'fr' ? m.labelFr : m.labelEn}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#486174] sm:min-w-[260px]">
                  <span>{t(lang, 'Highlight organization (70 reporting)', 'Mettre en évidence une organisation (70)')}</span>
                  <select
                    value={selectedOrgRow?.orgEn || ''}
                    onChange={(e) => setSelectedOrgName(e.target.value)}
                    className="h-9 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md"
                  >
                    {bundle.orgTrends2019to2024.map((o) => (
                      <option key={o.orgEn} value={o.orgEn}>
                        {lang === 'fr' ? o.orgFr : o.orgEn}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <button
                type="button"
                onClick={() => {
                  const csv = buildHistoricOrgTrendsCsv(
                    bundle.orgTrends2019to2024,
                    activeOrgMetric.id,
                    lang === 'fr' ? activeOrgMetric.labelFr : activeOrgMetric.labelEn,
                    lang
                  );
                  triggerCsvDownload(`historic-survey-${activeOrgMetric.id}-2019-2024.csv`, csv);
                }}
                className="inline-flex items-center gap-1.5 self-start lg:self-end px-3 py-2 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'Download 70-org CSV', 'Télécharger CSV (70 org.)')}</span>
              </button>
            </div>

            {/* Selected Organization Curve vs Federal Average */}
            {selectedOrgRow && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center p-4 bg-[#fafcfe] border border-[#d3e1ed] rounded-lg">
                <div className="lg:col-span-2">
                  {(() => {
                    const orgVals = selectedOrgRow.metrics[activeOrgMetric.id] || {};
                    const fedVals = activeOrgMetric.values || {};
                    const yrs = ['2019', '2020', '2022', '2024'];
                    const activeYrs = yrs.filter(
                      (y) =>
                        (orgVals[y] !== null && orgVals[y] !== undefined) ||
                        (fedVals[y] !== null && fedVals[y] !== undefined)
                    );
                    const nums = activeYrs.flatMap((y) => [orgVals[y], fedVals[y]]).filter((v): v is number => v !== null && v !== undefined);
                    const minV = nums.length ? Math.max(0, Math.floor((Math.min(...nums) - 5) / 5) * 5) : 0;
                    const maxV = nums.length ? Math.min(100, Math.ceil((Math.max(...nums) + 5) / 5) * 5) : 100;

                    const w = 580;
                    const h = 210;
                    const pad = { top: 18, right: 24, bottom: 32, left: 42 };
                    const iw = w - pad.left - pad.right;
                    const ih = h - pad.top - pad.bottom;
                    const xAt = (idx: number) =>
                      pad.left + (activeYrs.length <= 1 ? iw / 2 : (idx / (activeYrs.length - 1)) * iw);
                    const yAt = (v: number) => pad.top + ih - ((v - minV) / Math.max(1, maxV - minV)) * ih;

                    const fedPts = activeYrs
                      .map((y, i) => ({ y, x: xAt(i), v: fedVals[y] }))
                      .filter((p): p is { y: string; x: number; v: number } => p.v !== null && p.v !== undefined);
                    const orgPts = activeYrs
                      .map((y, i) => ({ y, x: xAt(i), v: orgVals[y] }))
                      .filter((p): p is { y: string; x: number; v: number } => p.v !== null && p.v !== undefined);

                    return (
                      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block" style={{ fontFamily: FONT_STACK }}>
                        {[0, 0.33, 0.66, 1].map((frac, i) => {
                          const v = minV + frac * (maxV - minV);
                          return (
                            <g key={i}>
                              <line x1={pad.left} x2={pad.left + iw} y1={yAt(v)} y2={yAt(v)} stroke="#e5eff7" />
                              <text
                                x={pad.left - 8}
                                y={yAt(v) + 3.5}
                                textAnchor="end"
                                fill="#486174"
                                fontSize="10"
                                style={{ fontVariantNumeric: 'tabular-nums' }}
                              >
                                {Math.round(v)}%
                              </text>
                            </g>
                          );
                        })}

                        {fedPts.length >= 2 && (
                          <path
                            d={fedPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${yAt(p.v).toFixed(1)}`).join(' ')}
                            fill="none"
                            stroke="#486174"
                            strokeWidth={2}
                            strokeDasharray="5 4"
                          />
                        )}
                        {orgPts.length >= 2 && (
                          <path
                            d={orgPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${yAt(p.v).toFixed(1)}`).join(' ')}
                            fill="none"
                            stroke="#083c6b"
                            strokeWidth={3}
                          />
                        )}
                        {fedPts.map((p) => (
                          <circle key={`fed-${p.y}`} cx={p.x} cy={yAt(p.v)} r={3.5} fill="#486174">
                            <title>{`${t(lang, 'Federal avg', 'Moy. fédérale')} (${p.y}): ${p.v}%`}</title>
                          </circle>
                        ))}
                        {orgPts.map((p) => {
                          const fedAtYr = fedVals[p.y];
                          const placeBelow =
                            fedAtYr !== null &&
                            fedAtYr !== undefined &&
                            fedAtYr > p.v;
                          return (
                            <g key={`org-${p.y}`}>
                              <circle cx={p.x} cy={yAt(p.v)} r={5.5} fill="#083c6b" stroke="#ffffff" strokeWidth={2} />
                              <text
                                x={p.x}
                                y={placeBelow ? yAt(p.v) + 17 : yAt(p.v) - 10}
                                textAnchor="middle"
                                fill="#083c6b"
                                fontSize="10.5"
                                fontWeight="700"
                                style={{ fontVariantNumeric: 'tabular-nums' }}
                              >
                                {p.v}%
                              </text>
                            </g>
                          );
                        })}
                        {activeYrs.map((y, idx) => (
                          <text
                            key={y}
                            x={xAt(idx)}
                            y={pad.top + ih + 20}
                            textAnchor="middle"
                            fill={y === '2024' ? '#083c6b' : '#486174'}
                            fontSize="11"
                            fontWeight={y === '2024' ? '700' : '500'}
                          >
                            {y}
                          </text>
                        ))}
                      </svg>
                    );
                  })()}
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[#486174]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-0.5 bg-[#083c6b] inline-block" aria-hidden="true" />
                      <strong className="text-[#173044]">
                        {lang === 'fr' ? selectedOrgRow.orgFr : selectedOrgRow.orgEn}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-0.5 border-t-2 border-dashed border-[#486174] inline-block" aria-hidden="true" />
                      {t(lang, 'Federal Public Service average', 'Moyenne de la fonction publique')}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 border-t lg:border-t-0 lg:border-l border-[#d3e1ed] pt-3 lg:pt-0 lg:pl-5">
                  <div className="text-sm font-bold text-[#173044]">
                    {lang === 'fr' ? selectedOrgRow.orgFr : selectedOrgRow.orgEn}
                  </div>
                  {(() => {
                    const m = selectedOrgRow.metrics[activeOrgMetric.id] || {};
                    const v24 = m['2024'] ?? null;
                    const baseYr = m['2019'] != null ? '2019' : m['2020'] != null ? '2020' : m['2022'] != null ? '2022' : null;
                    const vBase = baseYr ? m[baseYr] : null;
                    const delta = v24 !== null && vBase !== null ? Number((v24 - vBase).toFixed(1)) : null;
                    const healthyMove =
                      delta !== null &&
                      (activeOrgMetric.direction === 'higher_better' ? delta > 0 : delta < 0);

                    return (
                      <div className="space-y-2 text-xs">
                        <div className="flex items-baseline justify-between border-b border-[#d3e1ed] pb-2">
                          <span className="text-[#486174]">{t(lang, '2024 result', 'Résultat 2024')}</span>
                          <span className="font-mono text-2xl font-bold text-[#173044] tabular-nums">
                            {v24 !== null ? `${v24}%` : '—'}
                          </span>
                        </div>
                        {delta !== null && baseYr && (
                          <div className="flex items-baseline justify-between">
                            <span className="text-[#486174]">
                              {t(lang, `Change since ${baseYr}`, `Écart depuis ${baseYr}`)}
                            </span>
                            <span
                              className={`font-mono font-bold tabular-nums ${
                                delta === 0 ? 'text-[#486174]' : healthyMove ? 'text-[#0a5795]' : 'text-[#9c3442]'
                              }`}
                            >
                              {delta > 0 ? '+' : ''}
                              {delta} pts
                            </span>
                          </div>
                        )}
                        <div className="text-[11px] text-[#486174] pt-1">
                          {t(
                            lang,
                            `Across ${orgRanking.totalComparable} comparable organizations: ${orgRanking.improvedCount} improved, ${orgRanking.worsenedCount} worsened, ${orgRanking.steadyCount} stayed steady.`,
                            `Sur ${orgRanking.totalComparable} organisations comparables : ${orgRanking.improvedCount} se sont améliorées, ${orgRanking.worsenedCount} ont reculé, ${orgRanking.steadyCount} sont stables.`
                          )}
                        </div>
                        {selectedOrgRow.deptId && onOpenDepartment && (
                          <button
                            type="button"
                            onClick={() => onOpenDepartment(selectedOrgRow.deptId!)}
                            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0a5795] hover:underline cursor-pointer"
                          >
                            <span>{t(lang, 'Open full organization profile', 'Ouvrir le profil complet')}</span>
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Diverging Shift Visuals: Biggest Improvers vs. Steepest Declines */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="p-4 bg-white border border-[#d3e1ed] rounded-lg space-y-3">
                <div>
                  <h4 className="font-display text-sm font-bold text-[#083c6b]">
                    {t(lang, 'Largest positive shifts (earliest wave → 2024)', 'Plus fortes améliorations (début → 2024)')}
                  </h4>
                  <p className="text-[11px] text-[#486174]">
                    {t(lang, 'Click any organization to plot its full 4-wave curve above.', 'Cliquez sur une organisation pour tracer sa courbe ci-dessus.')}
                  </p>
                </div>
                <div className="space-y-2.5">
                  {orgRanking.improvedMost.length === 0 ? (
                    <p className="text-xs text-[#486174]">
                      {t(lang, 'No organizations improved on this measure over this window.', 'Aucune organisation ne s’est améliorée sur cet indicateur.')}
                    </p>
                  ) : (
                    orgRanking.improvedMost.map((item) => {
                      const maxMag = Math.max(...orgRanking.improvedMost.map((x) => Math.abs(x.improvementPts)), 1);
                      return (
                        <button
                          key={item.orgEn}
                          type="button"
                          onClick={() => setSelectedOrgName(item.orgEn)}
                          className="w-full text-left space-y-1 group cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-[#173044] group-hover:text-[#0a5795] truncate">
                              {lang === 'fr' ? item.orgFr : item.orgEn}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums whitespace-nowrap text-[#0a5795] font-semibold">
                              {item.startVal}% → {item.endVal}% ({item.rawDelta > 0 ? '+' : ''}
                              {item.rawDelta})
                            </span>
                          </div>
                          <div className="h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                            <div
                              className="h-full bg-[#2D6099] rounded-xs"
                              style={{ width: `${Math.max(8, (Math.abs(item.improvementPts) / maxMag) * 100)}%` }}
                            />
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="p-4 bg-white border border-[#d3e1ed] rounded-lg space-y-3">
                <div>
                  <h4 className="font-display text-sm font-bold text-[#9c3442]">
                    {t(lang, 'Steepest negative shifts (earliest wave → 2024)', 'Reculs les plus marqués (début → 2024)')}
                  </h4>
                  <p className="text-[11px] text-[#486174]">
                    {t(lang, 'Click any organization to inspect its trajectory against the federal average.', 'Cliquez sur une organisation pour comparer sa trajectoire à la moyenne fédérale.')}
                  </p>
                </div>
                <div className="space-y-2.5">
                  {orgRanking.worsenedMost.length === 0 ? (
                    <p className="text-xs text-[#486174]">
                      {t(lang, 'No organizations worsened on this measure.', 'Aucune organisation n’a reculé sur cet indicateur.')}
                    </p>
                  ) : (
                    orgRanking.worsenedMost.map((item) => {
                      const maxMag = Math.max(...orgRanking.worsenedMost.map((x) => Math.abs(x.improvementPts)), 1);
                      return (
                        <button
                          key={item.orgEn}
                          type="button"
                          onClick={() => setSelectedOrgName(item.orgEn)}
                          className="w-full text-left space-y-1 group cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-[#173044] group-hover:text-[#9c3442] truncate">
                              {lang === 'fr' ? item.orgFr : item.orgEn}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums whitespace-nowrap text-[#9c3442] font-semibold">
                              {item.startVal}% → {item.endVal}% ({item.rawDelta > 0 ? '+' : ''}
                              {item.rawDelta})
                            </span>
                          </div>
                          <div className="h-2 bg-[#f8ecef] rounded-xs overflow-hidden">
                            <div
                              className="h-full bg-[#B23844] rounded-xs"
                              style={{ width: `${Math.max(8, (Math.abs(item.improvementPts) / maxMag) * 100)}%` }}
                            />
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LENS 4: LEADERS VS. STAFF PERCEPTION GAP & FRONTLINE OCCUPATIONS */}
        {activeLens === 'gaps' && (
          <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Visual 1: Executive vs Manager vs Employee Dumbbell Chart */}
            <div className="space-y-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#173044]">
                  {t(
                    lang,
                    'Executives vs. employees see two different workplaces',
                    'Cadres et employés perçoivent deux milieux de travail différents'
                  )}
                </h3>
                <p className="mt-0.5 text-xs text-[#486174]">
                  {t(
                    lang,
                    'Across 62 federal organizations, senior executives rate anti-racism safety, inclusion impact, and respect 10 to 14 points higher than frontline staff.',
                    'Dans 62 organisations fédérales, les cadres évaluent la sécurité, l’Appel à l’action et le respect de 10 à 14 points plus haut que le personnel.'
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#486174]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B23844] inline-block" aria-hidden="true" />
                  {t(lang, 'Employees', 'Employés')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#5584b5] inline-block" aria-hidden="true" />
                  {t(lang, 'Managers', 'Gestionnaires')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#083c6b] inline-block" aria-hidden="true" />
                  {t(lang, 'Executives', 'Cadres')}
                </span>
              </div>

              <div className="space-y-3 pt-1">
                {bundle.leadershipPerceptionGap.map((row) => {
                  const emp = row.employeePct ?? 0;
                  const mgr = row.managerPct ?? 0;
                  const exe = row.execPct ?? 0;
                  const lo = Math.min(emp, mgr, exe);
                  const hi = Math.max(emp, mgr, exe);
                  return (
                    <div key={row.labelEn} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#173044]">
                          {lang === 'fr' ? row.labelFr : row.labelEn}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[#9c3442] tabular-nums whitespace-nowrap">
                          {row.gapPP !== null ? `${row.gapPP > 0 ? '+' : ''}${row.gapPP} pts` : '—'}
                        </span>
                      </div>
                      <div className="relative h-5 bg-[#f1f6f9] border border-[#d3e1ed] rounded-sm">
                        <div
                          className="absolute top-1/2 -translate-y-1/2 h-1.5 bg-[#b9cad8] rounded-full"
                          style={{ left: `${lo}%`, width: `${Math.max(1, hi - lo)}%` }}
                        />
                        <div
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#B23844] border border-white"
                          style={{ left: `${emp}%` }}
                          title={`${t(lang, 'Employees', 'Employés')}: ${emp}%`}
                        />
                        <div
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#5584b5] border border-white"
                          style={{ left: `${mgr}%` }}
                          title={`${t(lang, 'Managers', 'Gestionnaires')}: ${mgr}%`}
                        />
                        <div
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#083c6b] border border-white"
                          style={{ left: `${exe}%` }}
                          title={`${t(lang, 'Executives', 'Cadres')}: ${exe}%`}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10.5px] font-mono text-[#486174] tabular-nums">
                        <span>{t(lang, `Staff ${emp}%`, `Personnel ${emp}%`)}</span>
                        <span>{t(lang, `Mgrs ${mgr}%`, `Gest. ${mgr}%`)}</span>
                        <span>{t(lang, `Execs ${exe}%`, `Cadres ${exe}%`)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Visual 2: Highest-Risk Frontline Occupational Groups */}
            <div className="space-y-3 border-t lg:border-t-0 lg:border-l border-[#d3e1ed] pt-5 lg:pt-0 lg:pl-6">
              <div>
                <h3 className="font-display text-base font-bold text-[#173044]">
                  {t(
                    lang,
                    'Job groups reporting the highest discrimination & harassment (2024)',
                    'Groupes d’emplois signalant le plus de discrimination et harcèlement (2024)'
                  )}
                </h3>
                <p className="mt-0.5 text-xs text-[#486174]">
                  {t(
                    lang,
                    'Frontline operational and shift-based jobs report 2× to 4× the federal discrimination average (9%) and harassment average (12%).',
                    'Les emplois opérationnels de première ligne affichent 2 à 4 fois les moyennes fédérales de discrimination (9 %) et de harcèlement (12 %).'
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#486174]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-2 bg-[#B23844] rounded-xs inline-block" aria-hidden="true" />
                  {t(lang, 'Discrimination (%)', 'Discrimination (%)')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-2 bg-[#2D6099] rounded-xs inline-block" aria-hidden="true" />
                  {t(lang, 'Harassment (%)', 'Harcèlement (%)')}
                </span>
              </div>

              <div className="space-y-2.5 pt-1">
                {bundle.frontlineOccupations.slice(0, 10).map((occ) => {
                  const disc = occ.discriminationPct ?? 0;
                  const har = occ.harassmentPct ?? 0;
                  return (
                    <div key={occ.code} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#173044] truncate">
                          {lang === 'fr' ? occ.labelFr : occ.labelEn}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums whitespace-nowrap text-[#486174]">
                          <strong className="text-[#9c3442]">{disc}%</strong> /{' '}
                          <strong className="text-[#0a5795]">{har}%</strong>
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-1.5 bg-[#f8ecef] rounded-xs overflow-hidden">
                          <div
                            className="h-full bg-[#B23844] rounded-xs"
                            style={{ width: `${Math.min(100, (disc / 50) * 100)}%` }}
                          />
                        </div>
                        <div className="h-1.5 bg-[#eaf3fb] rounded-xs overflow-hidden">
                          <div
                            className="h-full bg-[#2D6099] rounded-xs"
                            style={{ width: `${Math.min(100, (har / 50) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
