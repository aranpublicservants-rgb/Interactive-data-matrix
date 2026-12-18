import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  ClipboardCopy,
  Filter,
  Layers,
  Scale,
  TrendingUp,
} from 'lucide-react';
import { DashboardFilters, DepartmentRecord, Language } from '../types/equity';
import {
  BARRIER_SIGNALS,
  buildCitedEvidenceBrief,
  buildOrgBarrierProfiles,
  findOrgStaffingGrounds,
  summarizeExecutiveLadder,
} from '../utils/barrierConsolidation';
import { getGroupLabel, t } from '../utils/i18n';
import { fetchPartition, GcEquityCompletePartition } from '../utils/partitionLoader';

export type StudioTab = 'stack' | 'hiring' | 'ladder' | 'actions';

interface BarrierConsolidationStudioProps {
  departments: DepartmentRecord[];
  allDepartments: DepartmentRecord[];
  filters: DashboardFilters;
  lang: Language;
  defaultTab?: StudioTab;
  onOpenDepartment: (deptId: string) => void;
}

type ExecGroupKey = 'racialized' | 'women' | 'disability' | 'indigenous';

const sentenceCase = (text: string): string =>
  text ? text.charAt(0).toUpperCase() + text.slice(1) : text;

export function BarrierConsolidationStudio({
  departments,
  allDepartments,
  filters,
  lang,
  defaultTab = 'hiring',
  onOpenDepartment,
}: BarrierConsolidationStudioProps) {
  const [complete, setComplete] = useState<GcEquityCompletePartition | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>(defaultTab);
  const [selectedDeptId, setSelectedDeptId] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  // Tab 2 state (Hiring stages & grounds)
  const [stageGroupKey, setStageGroupKey] = useState<string>('overall');
  const [groundsOrgKey, setGroundsOrgKey] = useState<string>('national');

  // Tab 3 state (Executive ladder & career journey)
  const [execGroup, setExecGroup] = useState<ExecGroupKey>('racialized');
  const [journeyGroupEn, setJourneyGroupEn] = useState<string>('Black employees');

  useEffect(() => {
    let alive = true;
    fetchPartition<GcEquityCompletePartition>('gc-equity-complete.json')
      .then((res) => {
        if (alive) setComplete(res);
      })
      .catch(() => {
        // Non-blocking fallback
      });
    return () => {
      alive = false;
    };
  }, []);

  const { profiles: allProfiles } = useMemo(
    () => buildOrgBarrierProfiles(allDepartments, filters.identityGroup, filters.year),
    [allDepartments, filters.identityGroup, filters.year]
  );

  const visibleIdSet = useMemo(() => new Set(departments.map((d) => d.id)), [departments]);
  const profiles = useMemo(
    () => allProfiles.filter((p) => visibleIdSet.has(p.deptId)),
    [allProfiles, visibleIdSet]
  );

  const activeProfile = useMemo(() => {
    if (profiles.length === 0) return null;
    if (selectedDeptId) {
      const found = profiles.find((p) => p.deptId === selectedDeptId);
      if (found) return found;
    }
    return profiles[0];
  }, [profiles, selectedDeptId]);

  const activeOrgGrounds = useMemo(
    () => (activeProfile ? findOrgStaffingGrounds(complete, activeProfile.nameEn) : null),
    [complete, activeProfile]
  );

  const groupLabel = getGroupLabel(filters.identityGroup, lang);

  const handleCopyBrief = async () => {
    if (!activeProfile) return;
    const text = buildCitedEvidenceBrief(activeProfile, groupLabel, activeOrgGrounds, lang);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard blocked in restricted iframe: fallback cleanly without alert()
      setCopied(false);
    }
  };

  // Hiring stages rows for active group selection
  const stageRows = useMemo(() => {
    const src = complete?.staffingBarrierStages2025;
    if (!src) return [];
    if (stageGroupKey === 'overall') {
      return src.stages.map((s) => ({
        code: s.code,
        label: lang === 'fr' ? s.stageFr : s.stageEn,
        pct: s.overallPct,
      }));
    }
    const grp = src.byGroup.find((g) => `${g.dimensionEn}::${g.groupEn}` === stageGroupKey);
    if (!grp) return [];
    return src.stages
      .map((s) => ({
        code: s.code,
        label: lang === 'fr' ? s.stageFr : s.stageEn,
        pct: grp.stages[s.code] ?? null,
      }))
      .sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1));
  }, [complete, stageGroupKey, lang]);

  // Reported staffing grounds rows (national or specific org)
  const groundsRows = useMemo(() => {
    const src = complete?.staffingGrounds2025;
    if (!src) return [];
    if (groundsOrgKey === 'national') {
      return src.nationalSummary.slice(0, 10).map((g) => ({
        code: g.code,
        label: lang === 'fr' ? g.groundFr : g.groundEn,
        pct: g.weightedPct ?? 0,
        note:
          lang === 'fr'
            ? `${g.organizationsReported} org.`
            : `${g.organizationsReported} orgs`,
      }));
    }
    const org = src.byOrganization.find((o) => o.orgEn === groundsOrgKey);
    if (!org) return [];
    return org.grounds.map((g) => ({
      code: g.code,
      label: lang === 'fr' ? g.groundFr : g.groundEn,
      pct: g.pct,
      note: org.respondents ? `n=${org.respondents.toLocaleString()}` : '',
    }));
  }, [complete, groundsOrgKey, lang]);

  const execLadder = useMemo(
    () => summarizeExecutiveLadder(complete?.executiveLevels2025),
    [complete]
  );

  const activeJourney = useMemo(() => {
    const list = complete?.careerJourney2025 || [];
    return list.find((g) => g.groupEn === journeyGroupEn) || list[0] || null;
  }, [complete, journeyGroupEn]);

  const topCtaComparisons = useMemo(() => {
    const list = complete?.callToActionComparisons?.comparisons || [];
    return [...list].sort((a, b) => (a.pValue ?? 1) - (b.pValue ?? 1)).slice(0, 8);
  }, [complete]);

  const sortedAllForPicker = useMemo(
    () =>
      [...profiles].sort((a, b) =>
        (lang === 'fr' ? a.nameFr : a.nameEn).localeCompare(lang === 'fr' ? b.nameFr : b.nameEn)
      ),
    [profiles, lang]
  );

  return (
    <section
      className="gc-card p-5 sm:p-6 space-y-5"
      data-testid="barrier-consolidation-studio"
      aria-label={t(lang, 'Hiring Stages, Leadership Ranks and Departmental Actions', 'Étapes de dotation, cadres supérieurs et actions ministérielles')}
    >
      {/* Header + 4 Clear, Plain-Language Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-base sm:text-lg font-bold text-[#173044]">
            {t(lang, 'Hiring Stages, Leadership Ranks & Departmental Actions', 'Étapes de dotation, cadres et actions ministérielles')}
          </h3>
          <p className="text-xs sm:text-sm text-[#486174] max-w-3xl">
            {t(
              lang,
              'Explore where bias is reported during federal hiring, how representation shifts across executive levels, and how departmental Call to Action steps compare with employee survey results.',
              'Explorez où les préjugés sont signalés en dotation, l’évolution de la représentation aux niveaux de direction et le lien entre les actions ministérielles et les sondages.'
            )}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={t(lang, 'Hiring, leadership and actions views', 'Vues dotation, cadres et actions')}
          className="flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              {
                id: 'hiring',
                icon: Filter,
                en: 'Hiring stages & grounds',
                fr: 'Étapes et motifs en dotation',
              },
              {
                id: 'ladder',
                icon: TrendingUp,
                en: 'Executive ladder & flow',
                fr: 'Cadres et parcours',
              },
              {
                id: 'actions',
                icon: Award,
                en: 'Actions vs. results',
                fr: 'Actions c. résultats',
              },
              {
                id: 'stack',
                icon: Layers,
                en: 'Multi-measure overview',
                fr: 'Vue multi-indicateurs',
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#2D6099] text-white border-[#083c6b]'
                    : 'bg-[#f7fafd] text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{lang === 'fr' ? tab.fr : tab.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: OVERLAPPING BARRIERS ACROSS 6 INDEPENDENT DATASETS */}
      {activeTab === 'stack' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-5">
          {/* Left: Ranked Multi-Dataset Pressure Visual */}
          <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(
                    lang,
                    `Organizations Ranked Across 6 Published Measures (${groupLabel})`,
                    `Organisations classées selon 6 indicateurs publiés (${groupLabel})`
                  )}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Each block represents one published measure. Crimson = steeper barrier than the federal average. Click any organization to inspect its full breakdown.',
                    'Chaque bloc représente une mesure publiée. Rouge = obstacle plus élevé que la moyenne fédérale. Cliquez une organisation pour son détail.'
                  )}
                </p>
              </div>
            </div>

            {/* 6-Signal Legend Row */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[10px] font-semibold text-[#486174] pt-1">
              {BARRIER_SIGNALS.map((sig, i) => (
                <div key={sig.id} className="truncate">
                  <span className="text-[#173044] font-bold">{i + 1}.</span>{' '}
                  {lang === 'fr' ? sig.shortFr : sig.shortEn}
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              {profiles.slice(0, 12).map((p) => {
                const isSel = activeProfile?.deptId === p.deptId;
                return (
                  <button
                    key={p.deptId}
                    type="button"
                    onClick={() => setSelectedDeptId(p.deptId)}
                    className={`w-full text-left grid grid-cols-1 sm:grid-cols-[minmax(150px,1.2fr)_1fr_64px] items-center gap-2 px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                      isSel
                        ? 'bg-white border-[#083c6b] ring-1 ring-[#083c6b]'
                        : 'bg-white border-[#d3e1ed] hover:border-[#2D6099]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#173044] truncate">
                        {lang === 'fr' ? p.nameFr : p.nameEn}
                      </div>
                      <div className="text-[10px] text-[#486174] truncate">{p.sector}</div>
                    </div>

                    {/* 6-segment horizontal barrier heatmap bar */}
                    <div className="grid grid-cols-6 gap-1">
                      {BARRIER_SIGNALS.map((sig) => {
                        const r = p.signals[sig.id];
                        const bg =
                          r.value === null
                            ? '#e3edf5'
                            : r.isElevated
                            ? '#B23844'
                            : '#5584b5';
                        return (
                          <div
                            key={sig.id}
                            title={`${lang === 'fr' ? sig.shortFr : sig.shortEn}: ${
                              r.value !== null
                                ? `${r.value}${sig.unit === 'pp' ? ' pts' : '%'}`
                                : t(lang, 'Not published', 'Non publié')
                            }`}
                            className="h-4 rounded-xs flex items-center justify-center text-[9px] font-bold text-white tabular-nums"
                            style={{ backgroundColor: bg }}
                          >
                            {r.value !== null ? Math.round(r.value) : '—'}
                          </div>
                        );
                      })}
                    </div>

                    <div className="text-right text-xs font-bold tabular-nums">
                      <span className={p.elevatedCount >= 3 ? 'text-[#9c3442]' : 'text-[#083c6b]'}>
                        {p.elevatedCount}/{p.publishedCount}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Organization Evidence Card + 1-Click Copy Brief */}
          <div className="bg-white border border-[#b9cad8] rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="block flex-1 space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#486174]">
                  {t(lang, 'Inspect any organization', 'Examiner une organisation')}
                </span>
                <select
                  value={activeProfile?.deptId || ''}
                  onChange={(e) => setSelectedDeptId(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm font-semibold bg-[#f7fafd] border border-[#b9cad8] rounded-md text-[#173044]"
                >
                  {sortedAllForPicker.map((p) => (
                    <option key={p.deptId} value={p.deptId}>
                      {lang === 'fr' ? p.nameFr : p.nameEn} ({p.elevatedCount}/{p.publishedCount})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {activeProfile && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#d3e1ed]">
                  <div>
                    <div className="text-sm font-bold text-[#173044]">
                      {lang === 'fr' ? activeProfile.nameFr : activeProfile.nameEn}
                    </div>
                    <div className="text-xs text-[#486174] tabular-nums">
                      {activeProfile.elevatedCount} {t(lang, 'of', 'sur')} {activeProfile.publishedCount}{' '}
                      {t(lang, 'published measures steeper than federal average', 'mesures au-dessus de la moyenne fédérale')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyBrief}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#2D6099] hover:bg-[#083c6b] text-white rounded-md cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t(lang, 'Copied!', 'Copié !')}</span>
                        </>
                      ) : (
                        <>
                          <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t(lang, 'Copy cited summary', 'Copier le résumé')}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDepartment(activeProfile.deptId)}
                      className="px-2.5 py-1.5 text-xs font-semibold text-[#0a5795] bg-[#eaf3fb] hover:bg-[#d3e1ed] rounded-md cursor-pointer"
                    >
                      {t(lang, 'Full profile', 'Profil')}
                    </button>
                  </div>
                </div>

                {/* 6 Independent Visual Comparison Bars */}
                <div className="space-y-2.5">
                  {BARRIER_SIGNALS.map((sig) => {
                    const r = activeProfile.signals[sig.id];
                    const suf = sig.unit === 'pp' ? ' pts' : '%';
                    const maxDomain = sig.unit === 'pp' ? 35 : sig.higherIsBarrier ? 45 : 100;
                    const barPct =
                      r.value !== null
                        ? Math.min(100, Math.max(3, (r.value / maxDomain) * 100))
                        : 0;
                    const avgPct =
                      r.federalAvg !== null
                        ? Math.min(100, Math.max(0, (r.federalAvg / maxDomain) * 100))
                        : null;

                    return (
                      <div key={sig.id} className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#173044]">
                            {lang === 'fr' ? sig.labelFr : sig.labelEn}
                          </span>
                          <span className="tabular-nums text-[11px]">
                            {r.value !== null ? (
                              <>
                                <strong className={r.isElevated ? 'text-[#9c3442]' : 'text-[#173044]'}>
                                  {r.value}
                                  {suf}
                                </strong>
                                {r.federalAvg !== null && (
                                  <span className="text-[#486174]">
                                    {' '}
                                    ({t(lang, 'avg', 'moy.')} {r.federalAvg}
                                    {suf})
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="text-[#7a91a3]">
                                {t(lang, 'Not published', 'Non publié')}
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="relative h-2.5 bg-[#f1f6f9] border border-[#d3e1ed] rounded-full overflow-hidden">
                          {r.value !== null && (
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${barPct}%`,
                                backgroundColor: r.isElevated ? '#B23844' : '#2D6099',
                              }}
                            />
                          )}
                          {avgPct !== null && (
                            <div
                              className="absolute top-0 bottom-0 border-l-2 border-dashed border-[#083c6b]"
                              style={{ left: `${avgPct}%` }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bonus: Department-Specific Reported Grounds of Hiring Bias (when available in 2025 SNPS) */}
                {activeOrgGrounds && activeOrgGrounds.grounds.length > 0 && (
                  <div className="pt-3 border-t border-[#d3e1ed] space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#173044]">
                      <Scale className="w-3.5 h-3.5 text-[#9c3442]" aria-hidden="true" />
                      <span>
                        {t(
                          lang,
                          'Top reported grounds of bias in hiring at this department (2025)',
                          'Principaux motifs de préjugés en dotation dans ce ministère (2025)'
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeOrgGrounds.grounds.slice(0, 4).map((g) => (
                        <div
                          key={g.code}
                          className="bg-[#f7fafd] border border-[#d3e1ed] rounded-md px-2.5 py-1.5 space-y-1"
                        >
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="font-medium text-[#173044] truncate">
                              {lang === 'fr' ? g.groundFr : g.groundEn}
                            </span>
                            <span className="font-bold text-[#9c3442] tabular-nums shrink-0">
                              {g.pct}%
                            </span>
                          </div>
                          <div className="h-1.5 bg-[#eaf3fb] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#B23844] rounded-full"
                              style={{ width: `${Math.min(100, g.pct * 1.8)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: EXACT HIRING STAGES & HUMAN RIGHTS GROUNDS (2025 STAFFING SURVEY) */}
      {activeTab === 'hiring' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: Where in the Hiring Process Bias Occurs (9 Stages) */}
          <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Where Bias Happens in the Hiring Process', 'À quelle étape de la dotation surviennent les préjugés')}
                </h3>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Share of respondents who experienced bias pointing to each step (2025 Staffing Survey).',
                    'Part des répondants ayant vécu un préjugé qui désignent chaque étape (Sondage 2025).'
                  )}
                </p>
              </div>
              <select
                value={stageGroupKey}
                onChange={(e) => setStageGroupKey(e.target.value)}
                aria-label={t(lang, 'Filter hiring stages by group', 'Filtrer par groupe')}
                className="px-2.5 py-1.5 text-xs bg-white border border-[#b9cad8] rounded-md text-[#173044] max-w-[210px]"
              >
                <option value="overall">
                  {t(lang, 'All respondents (overall)', 'Tous les répondants')}
                </option>
                {(complete?.staffingBarrierStages2025?.byGroup || []).map((g) => {
                  const key = `${g.dimensionEn}::${g.groupEn}`;
                  return (
                    <option key={key} value={key}>
                      {lang === 'fr' ? g.groupFr : g.groupEn}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="space-y-2">
              {stageRows.map((st, idx) => (
                <div key={st.code} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#173044]">{st.label}</span>
                    <span className="font-bold tabular-nums text-[#173044]">
                      {st.pct !== null ? `${st.pct}%` : t(lang, 'Not published', 'Non publié')}
                    </span>
                  </div>
                  <div className="h-3 bg-white border border-[#d3e1ed] rounded-full overflow-hidden">
                    {st.pct !== null && (
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, (st.pct / 60) * 100)}%`,
                          backgroundColor: idx < 3 ? '#B23844' : '#2D6099',
                        }}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Reported Human Rights Grounds of Bias in Hiring (37 Orgs) */}
          <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Reported Grounds of Bias in Hiring', 'Motifs déclarés de préjugés en dotation')}
                </h3>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Canadian Human Rights Act grounds reported by employees who experienced hiring bias (37 federal organizations).',
                    'Motifs prévus par la Loi canadienne sur les droits de la personne (37 organisations fédérales).'
                  )}
                </p>
              </div>
              <select
                value={groundsOrgKey}
                onChange={(e) => setGroundsOrgKey(e.target.value)}
                aria-label={t(lang, 'Choose organization for grounds', 'Choisir une organisation')}
                className="px-2.5 py-1.5 text-xs bg-white border border-[#b9cad8] rounded-md text-[#173044] max-w-[210px]"
              >
                <option value="national">
                  {t(lang, 'Across 37 federal organizations', 'Ensemble des 37 organisations')}
                </option>
                {(complete?.staffingGrounds2025?.byOrganization || []).map((o) => (
                  <option key={o.orgEn} value={o.orgEn}>
                    {lang === 'fr' ? o.orgFr : o.orgEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              {groundsRows.map((g, idx) => (
                <div key={g.code} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#173044] truncate">{g.label}</span>
                    <span className="tabular-nums shrink-0">
                      <strong className={idx < 3 ? 'text-[#9c3442]' : 'text-[#173044]'}>
                        {g.pct}%
                      </strong>
                      {g.note && <span className="text-[11px] text-[#486174]"> · {g.note}</span>}
                    </span>
                  </div>
                  <div className="h-3 bg-white border border-[#d3e1ed] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, (g.pct / 45) * 100)}%`,
                        backgroundColor: idx < 3 ? '#B23844' : '#2D6099',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: EXECUTIVE DIVERSITY LADDER (EX-01 -> EX-05) & CAREER FLOW */}
      {activeTab === 'ladder' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: EX-01 to EX-05 Executive Diversity Ladder */}
          <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Executive Diversity Ladder (EX-01 to EX-05)', 'Échelle de diversité chez les cadres (EX-01 à EX-05)')}
                </h3>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'National core public administration executive share by level (March 2025). Dashed line shows overall executive availability.',
                    'Part des cadres par niveau dans l’administration centrale (mars 2025). La ligne pointillée indique la disponibilité globale.'
                  )}
                </p>
              </div>
              <div className="inline-flex flex-wrap gap-1">
                {(
                  [
                    { id: 'racialized', en: 'Racialized', fr: 'Racisés' },
                    { id: 'women', en: 'Women', fr: 'Femmes' },
                    { id: 'disability', en: 'Disabilities', fr: 'Handicap' },
                    { id: 'indigenous', en: 'Indigenous', fr: 'Autochtones' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setExecGroup(g.id)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                      execGroup === g.id
                        ? 'bg-[#2D6099] text-white border-[#083c6b]'
                        : 'bg-white text-[#173044] border-[#b9cad8]'
                    }`}
                  >
                    {lang === 'fr' ? g.fr : g.en}
                  </button>
                ))}
              </div>
            </div>

            {execLadder && (
              <div className="space-y-2.5 pt-1">
                {(() => {
                  const avail = execLadder.availability[execGroup];
                  const maxScale = execGroup === 'women' ? 70 : 25;
                  const availPos = avail !== null ? Math.min(100, (avail / maxScale) * 100) : null;
                  return (
                    <>
                      {avail !== null && (
                        <div className="text-[11px] font-semibold text-[#083c6b]">
                          {t(lang, 'Overall executive availability benchmark:', 'Repère de disponibilité globale des cadres :')}{' '}
                          <span className="tabular-nums">{avail}%</span>
                        </div>
                      )}
                      {execLadder.levels.map((lvl) => {
                        const val =
                          execGroup === 'women'
                            ? lvl.womenPct
                            : execGroup === 'indigenous'
                            ? lvl.indigenousPct
                            : execGroup === 'disability'
                            ? lvl.disabilityPct
                            : lvl.racializedPct;
                        const belowAvail = val !== null && avail !== null && val < avail;
                        const wPct = val !== null ? Math.min(100, Math.max(4, (val / maxScale) * 100)) : 0;
                        return (
                          <div key={lvl.level} className="space-y-1">
                            <div className="flex items-baseline justify-between text-xs tabular-nums">
                              <span className="font-bold text-[#173044]">
                                {lvl.level}{' '}
                                <span className="font-normal text-[#486174]">
                                  ({lvl.total.toLocaleString()} {t(lang, 'execs', 'cadres')})
                                </span>
                              </span>
                              <span className={`font-bold ${belowAvail ? 'text-[#9c3442]' : 'text-[#083c6b]'}`}>
                                {val !== null ? `${val}%` : '—'}
                              </span>
                            </div>
                            <div className="relative h-4 bg-white border border-[#d3e1ed] rounded-md overflow-hidden">
                              {val !== null && (
                                <div
                                  className="h-full rounded-r"
                                  style={{
                                    width: `${wPct}%`,
                                    backgroundColor: belowAvail ? '#B23844' : '#2D6099',
                                  }}
                                />
                              )}
                              {availPos !== null && (
                                <div
                                  className="absolute top-0 bottom-0 border-l-2 border-dashed border-[#083c6b]"
                                  style={{ left: `${availPos}%` }}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Right: 2024-25 Career Flow & 9-Year Hires vs. Departures */}
          <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Hiring, Promotions & Departures (2024–25)', 'Embauches, promotions et départs (2024-2025)')}
                </h3>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Compare who enters, advances, reaches executive ranks, and leaves the core public administration.',
                    'Comparez les embauches, promotions, postes de cadres et départs dans l’administration centrale.'
                  )}
                </p>
              </div>
              <select
                value={journeyGroupEn}
                onChange={(e) => setJourneyGroupEn(e.target.value)}
                aria-label={t(lang, 'Choose group for career flow', 'Choisir un groupe')}
                className="px-2.5 py-1.5 text-xs bg-white border border-[#b9cad8] rounded-md text-[#173044]"
              >
                {(complete?.careerJourney2025 || []).map((g) => (
                  <option key={g.groupEn} value={g.groupEn}>
                    {lang === 'fr' ? g.groupFr : g.groupEn}
                  </option>
                ))}
              </select>
            </div>

            {activeJourney && (
              <div className="space-y-3">
                {[
                  {
                    label: t(lang, 'Workforce availability', 'Disponibilité sur le marché'),
                    val: activeJourney.availabilityPct,
                    color: '#8db1d6',
                  },
                  {
                    label: t(lang, 'Current workforce share', 'Part actuelle de l’effectif'),
                    val: activeJourney.representationPct,
                    color: '#083c6b',
                  },
                  {
                    label: t(lang, 'Share of all hires (2024–25)', 'Part des embauches (2024-2025)'),
                    val: activeJourney.hiresSharePct,
                    color: '#2D6099',
                  },
                  {
                    label: t(lang, 'Share of all promotions (2024–25)', 'Part des promotions (2024-2025)'),
                    val: activeJourney.promotionsSharePct,
                    color: '#3d74b0',
                  },
                  {
                    label: t(lang, 'Share of all departures (2024–25)', 'Part des départs (2024-2025)'),
                    val: activeJourney.separationsSharePct,
                    color: '#B23844',
                  },
                  {
                    label: t(lang, 'Share among executives', 'Part chez les cadres'),
                    val: activeJourney.executiveRepPct,
                    color:
                      activeJourney.executiveRepPct !== null &&
                      activeJourney.representationPct !== null &&
                      activeJourney.executiveRepPct < activeJourney.representationPct - 1
                        ? '#B23844'
                        : '#083c6b',
                  },
                ].map((row) => {
                  const maxVal = Math.max(
                    12,
                    activeJourney.representationPct ?? 0,
                    activeJourney.availabilityPct ?? 0,
                    activeJourney.hiresSharePct ?? 0,
                    activeJourney.promotionsSharePct ?? 0,
                    activeJourney.separationsSharePct ?? 0
                  );
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-baseline justify-between text-xs tabular-nums">
                        <span className="font-medium text-[#173044]">{row.label}</span>
                        <span className="font-bold text-[#173044]">
                          {row.val !== null ? `${row.val}%` : t(lang, 'Not published', 'Non publié')}
                        </span>
                      </div>
                      <div className="h-2.5 bg-white border border-[#d3e1ed] rounded-full overflow-hidden">
                        {row.val !== null && (
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, Math.max(3, (row.val / (maxVal * 1.15)) * 100))}%`,
                              backgroundColor: row.color,
                            }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: CALL TO ACTION — WHAT DEPARTMENTS REPORTED VS. PUBLISHED RESULTS */}
      {activeTab === 'actions' && complete?.callToActionComparisons && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: What 90+ Departments Reported in 2021 vs 2024 */}
          <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-xl p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#173044]">
                {t(
                  lang,
                  `Actions Reported in 2021 (${complete.callToActionComparisons.documents.letters2021} letters) vs. 2024 (${complete.callToActionComparisons.documents.selfAssessments2024} self-assessments)`,
                  `Actions déclarées en 2021 (${complete.callToActionComparisons.documents.letters2021} lettres) c. 2024 (${complete.callToActionComparisons.documents.selfAssessments2024} bilans)`
                )}
              </h3>
              <p className="text-xs text-[#486174]">
                {t(
                  lang,
                  'Number of federal organizations mentioning each concrete measure in their Call to Action submissions.',
                  'Nombre d’organisations fédérales mentionnant chaque mesure dans leurs réponses à l’Appel à l’action.'
                )}
              </p>
            </div>

            <div className="flex items-center gap-4 text-[11px] font-semibold text-[#486174]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2.5 rounded-xs bg-[#8db1d6] inline-block" aria-hidden="true" />
                <span>2021</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2.5 rounded-xs bg-[#083c6b] inline-block" aria-hidden="true" />
                <span>2024</span>
              </span>
            </div>

            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {complete.callToActionComparisons.reporting.slice(0, 12).map((item) => (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#173044]">
                      {sentenceCase(lang === 'fr' ? item.labelFr : item.labelEn)}
                    </span>
                    <span className="text-[11px] text-[#486174] tabular-nums shrink-0">
                      {item.letters2021} → <strong className="text-[#083c6b]">{item.selfAssessments2024}</strong>
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <div className="h-2 bg-white border border-[#d3e1ed] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#8db1d6] rounded-full"
                        style={{ width: `${Math.min(100, (item.letters2021 / 75) * 100)}%` }}
                      />
                    </div>
                    <div className="h-2 bg-white border border-[#d3e1ed] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#083c6b] rounded-full"
                        style={{ width: `${Math.min(100, (item.selfAssessments2024 / 75) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Actions Linked to Real Differences in Published Results */}
          <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-xl p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#173044]">
                {t(lang, 'Reported Actions Compared with Published Results', 'Actions déclarées comparées aux résultats publiés')}
              </h3>
              <p className="text-xs text-[#486174]">
                {t(
                  lang,
                  'Observed differences between organizations that reported each action and those that did not (observational comparisons — not proof of cause).',
                  'Écarts observés entre les organisations ayant déclaré chaque mesure et les autres (comparaisons observationnelles).'
                )}
              </p>
            </div>

            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {topCtaComparisons.map((c) => {
                const isStrong = c.evidenceLevel === 'moderate' && c.consistentAcrossSizes;
                return (
                  <div
                    key={`${c.featureKey}-${c.outcomeKey}`}
                    className={`bg-white border rounded-lg p-3 space-y-1.5 ${
                      isStrong ? 'border-[#2D6099]' : 'border-[#d3e1ed]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-bold text-[#173044]">
                        {sentenceCase(lang === 'fr' ? c.actionFr : c.actionEn)}
                      </div>
                      {c.differencePts !== null && (
                        <span
                          className={`text-xs font-bold tabular-nums shrink-0 ${
                            isStrong ? 'text-[#083c6b]' : 'text-[#486174]'
                          }`}
                        >
                          {c.differencePts > 0 ? '+' : ''}
                          {c.differencePts.toFixed(1)} pts
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#486174] leading-snug">
                      {lang === 'fr' ? c.outcomeFr : c.outcomeEn}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums pt-1 border-t border-[#eaf3fb]">
                      <span className="text-[#173044]">
                        {t(lang, 'With action:', 'Avec mesure :')}{' '}
                        <strong>{c.avgWithAction !== null ? c.avgWithAction.toFixed(1) : '—'}</strong>{' '}
                        <span className="text-[#486174]">({c.orgsWithAction} orgs)</span>
                      </span>
                      <span className="text-[#486174]">
                        {t(lang, 'Without:', 'Sans :')}{' '}
                        <strong>{c.avgWithoutAction !== null ? c.avgWithoutAction.toFixed(1) : '—'}</strong>{' '}
                        ({c.orgsWithoutAction} orgs)
                      </span>
                      {c.consistentAcrossSizes && (
                        <span className="text-[10px] font-bold text-[#0a5795]">
                          {t(lang, 'Consistent across org sizes', 'Constant selon la taille')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
