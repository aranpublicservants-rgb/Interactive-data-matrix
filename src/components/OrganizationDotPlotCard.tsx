import { useMemo, useState } from 'react';
import { ArrowRightLeft, BarChart2, Download, ExternalLink, Search, SlidersHorizontal } from 'lucide-react';
import { DashboardFilters, DepartmentRecord, IdentityGroupKey, Language } from '../types/equity';
import {
  BARRIER_SIGNALS,
  buildOrgBarrierProfiles,
  OrgConsolidatedBarrierProfile,
} from '../utils/barrierConsolidation';
import {
  buildDotPlotDistribution,
  DotPlotPoint,
  formatComparisonSentence,
  getMeasuresForTheme,
  STARTER_THEMES,
  StarterMeasure,
  StarterThemeId,
} from '../utils/dotPlot';
import { getGroupLabel, t } from '../utils/i18n';
import { buildCsvFromRows, triggerCsvDownload } from '../utils/partitionLoader';

interface OrganizationDotPlotCardProps {
  departments: DepartmentRecord[];
  allDepartments: DepartmentRecord[];
  sectors: string[];
  filters: DashboardFilters;
  lang: Language;
  onChangeFilters: (next: Partial<DashboardFilters>) => void;
  onOpenDepartment: (deptId: string) => void;
  onOpenFullCompare: (deptAId: string) => void;
}

const GROUP_OPTIONS: Array<{ id: IdentityGroupKey; en: string; fr: string }> = [
  { id: 'all', en: 'All employees', fr: 'Tous les employés' },
  { id: 'woman', en: 'Women', fr: 'Femmes' },
  { id: 'ind', en: 'Indigenous employees', fr: 'Employés autochtones' },
  { id: 'pwd', en: 'Employees with disabilities', fr: 'Employés en situation de handicap' },
  { id: 'rac', en: 'Racialized employees', fr: 'Employés racisés' },
  { id: 'black', en: 'Black employees', fr: 'Employés noirs' },
  { id: 'lgbt', en: '2SLGBTQIA+ employees', fr: 'Employés 2ELGBTQIA+' },
];

type ChartMode = 'ranked' | 'spread';
type BarSliceMode = 'highest' | 'lowest';
type SortMode = 'desc' | 'asc' | 'barriers' | 'name';

export function OrganizationDotPlotCard({
  departments,
  allDepartments,
  sectors,
  filters,
  lang,
  onChangeFilters,
  onOpenDepartment,
  onOpenFullCompare,
}: OrganizationDotPlotCardProps) {
  const [theme, setTheme] = useState<StarterThemeId>('workplace');
  const themeMeasures = useMemo(() => getMeasuresForTheme(theme), [theme]);
  const [measureId, setMeasureId] = useState<string>(themeMeasures[0].id);
  const [chartMode, setChartMode] = useState<ChartMode>('ranked');
  const [barSlice, setBarSlice] = useState<BarSliceMode>('highest');

  const activeMeasure: StarterMeasure = useMemo(
    () => themeMeasures.find((m) => m.id === measureId) || themeMeasures[0],
    [themeMeasures, measureId]
  );

  const defaultA = useMemo(() => {
    const cra = allDepartments.find((d) => d.name.includes('Canada Revenue Agency'));
    return cra?.id || allDepartments[0]?.id || '';
  }, [allDepartments]);

  const defaultB = useMemo(() => {
    const isc = allDepartments.find((d) => d.name.includes('Indigenous Services Canada'));
    return isc?.id || allDepartments[1]?.id || '';
  }, [allDepartments]);

  const [deptAId, setDeptAId] = useState<string>(defaultA);
  const [deptBId, setDeptBId] = useState<string>(defaultB);
  const [sortBy, setSortBy] = useState<SortMode>('desc');
  const [showAllRows, setShowAllRows] = useState<boolean>(false);
  const [hoveredDeptId, setHoveredDeptId] = useState<string | null>(null);

  const dist = useMemo(
    () =>
      buildDotPlotDistribution(
        departments,
        activeMeasure,
        filters.identityGroup,
        filters.year,
        deptAId,
        deptBId
      ),
    [departments, activeMeasure, filters.identityGroup, filters.year, deptAId, deptBId]
  );

  const { profiles: barrierProfiles } = useMemo(
    () => buildOrgBarrierProfiles(allDepartments, filters.identityGroup, filters.year),
    [allDepartments, filters.identityGroup, filters.year]
  );

  const profileById = useMemo(() => {
    const m = new Map<string, OrgConsolidatedBarrierProfile>();
    for (const p of barrierProfiles) m.set(p.deptId, p);
    return m;
  }, [barrierProfiles]);

  const sortedAvailableOptions = useMemo(
    () =>
      [...dist.points].sort((a, b) =>
        (lang === 'fr' ? a.nameFr : a.nameEn).localeCompare(lang === 'fr' ? b.nameFr : b.nameEn)
      ),
    [dist.points, lang]
  );

  // Ranked bar chart list: top 12 or lowest 12, always ensuring A & B appear if published
  const rankedBars = useMemo(() => {
    if (dist.points.length === 0) return [];
    const ordered =
      barSlice === 'highest'
        ? [...dist.points].sort((a, b) => b.value - a.value || a.nameEn.localeCompare(b.nameEn))
        : [...dist.points].sort((a, b) => a.value - b.value || a.nameEn.localeCompare(b.nameEn));

    const slice = ordered.slice(0, 12);
    const seen = new Set(slice.map((p) => p.deptId));
    const extras: DotPlotPoint[] = [];
    if (dist.pointA && !seen.has(dist.pointA.deptId)) {
      extras.push(dist.pointA);
      seen.add(dist.pointA.deptId);
    }
    if (dist.pointB && !seen.has(dist.pointB.deptId)) {
      extras.push(dist.pointB);
      seen.add(dist.pointB.deptId);
    }
    return [...slice, ...extras];
  }, [dist.points, dist.pointA, dist.pointB, barSlice]);

  const scorecardRows = useMemo(() => {
    const valMap = new Map(dist.points.map((p) => [p.deptId, p.value]));
    const rows = departments.map((d) => ({
      dept: d,
      value: valMap.has(d.id) ? valMap.get(d.id)! : null,
      profile: profileById.get(d.id) || null,
    }));
    rows.sort((a, b) => {
      if (sortBy === 'name') {
        return (lang === 'fr' ? a.dept.nameFr : a.dept.name).localeCompare(
          lang === 'fr' ? b.dept.nameFr : b.dept.name
        );
      }
      if (sortBy === 'barriers') {
        const ae = a.profile?.elevatedCount ?? -1;
        const be = b.profile?.elevatedCount ?? -1;
        if (be !== ae) return be - ae;
        const ap = a.profile?.pressureIndex ?? -1;
        const bp = b.profile?.pressureIndex ?? -1;
        if (bp !== ap) return bp - ap;
        return a.dept.name.localeCompare(b.dept.name);
      }
      if (a.value === null && b.value === null) return a.dept.name.localeCompare(b.dept.name);
      if (a.value === null) return 1;
      if (b.value === null) return -1;
      return sortBy === 'desc' ? b.value - a.value : a.value - b.value;
    });
    return rows;
  }, [departments, dist.points, profileById, sortBy, lang]);

  const visibleRows = showAllRows ? scorecardRows : scorecardRows.slice(0, 12);
  const hoveredPoint = hoveredDeptId ? dist.points.find((p) => p.deptId === hoveredDeptId) : null;

  const formatVal = (v: number) =>
    activeMeasure.unit === 'pp' ? `${v > 0 ? '+' : ''}${v} pts` : `${v}%`;

  const formatGap = (v: number, avg: number | null) => {
    if (avg === null) return '';
    const diff = Number((v - avg).toFixed(1));
    if (Math.abs(diff) < 0.1) return t(lang, 'At average', 'À la moyenne');
    return `${diff > 0 ? '+' : ''}${diff} pts`;
  };

  const isSteeperBarrier = (val: number, avg: number | null) => {
    if (avg === null) return false;
    return activeMeasure.higherIsBarrier ? val >= avg + 1.5 : val <= avg - 2.0;
  };

  const pctOnAxis = (val: number) => {
    const span = Math.max(1, dist.axisMax - dist.axisMin);
    return Math.min(100, Math.max(0, ((val - dist.axisMin) / span) * 100));
  };

  // SVG constants for optional "Spread across all orgs" view
  const svgWidth = 880;
  const padL = 34;
  const padR = 34;
  const plotW = svgWidth - padL - padR;
  const dotR = 4.4;
  const dotGap = 11;
  const stackH = Math.max(82, dist.maxStack * dotGap + 38);
  const svgHeight = stackH + 38;
  const baseLineY = stackH + 6;
  const xPos = (val: number) => {
    const span = Math.max(1, dist.axisMax - dist.axisMin);
    return padL + ((val - dist.axisMin) / span) * plotW;
  };

  const handleSelectTheme = (nextTheme: StarterThemeId) => {
    setTheme(nextTheme);
    const list = getMeasuresForTheme(nextTheme);
    if (list[0]) setMeasureId(list[0].id);
  };

  const handleDownloadMeasureCsv = () => {
    const headers = [
      lang === 'fr' ? 'Organisation' : 'Organization',
      lang === 'fr' ? activeMeasure.labelFr : activeMeasure.labelEn,
      lang === 'fr' ? 'Moyenne_federale' : 'Federal_Average',
      lang === 'fr' ? 'Signaux_obstacles_eleves' : 'Elevated_Barrier_Signals',
      lang === 'fr' ? 'Groupe' : 'Employee_Group',
      lang === 'fr' ? 'Periode' : 'Period',
    ];
    const grp = getGroupLabel(filters.identityGroup, lang);
    const period = lang === 'fr' ? activeMeasure.periodFr : activeMeasure.periodEn;
    const csv = buildCsvFromRows(
      headers,
      scorecardRows.map((r) => [
        lang === 'fr' ? r.dept.nameFr : r.dept.name,
        r.value !== null ? r.value : '',
        dist.federalAvg !== null ? dist.federalAvg : '',
        r.profile ? `${r.profile.elevatedCount}/${r.profile.publishedCount}` : '',
        grp,
        period,
      ])
    );
    triggerCsvDownload(`gc-equity-${activeMeasure.id}-${filters.identityGroup}.csv`, csv);
  };

  const groupLabel = getGroupLabel(filters.identityGroup, lang);
  const comparisonSentence = formatComparisonSentence(dist, activeMeasure, lang);
  const avgPctPos = dist.federalAvg !== null ? pctOnAxis(dist.federalAvg) : null;

  return (
    <section
      aria-label={t(lang, 'Compare federal organizations', 'Comparer les organisations fédérales')}
      className="space-y-5"
      data-testid="org-dot-plot-card"
    >
      {/* Calm, Clear Header */}
      <div className="space-y-1">
        <h3 className="text-base sm:text-lg font-bold text-[#173044] tracking-tight">
          {t(lang, 'Compare organizations side-by-side on one measure', 'Comparer les organisations sur une mesure précise')}
        </h3>
        <div className="text-xs sm:text-sm text-[#173044]">
          <strong>{lang === 'fr' ? activeMeasure.labelFr : activeMeasure.labelEn}</strong>
          <span className="text-[#486174]">
            {' '}
            · {lang === 'fr' ? activeMeasure.periodFr : activeMeasure.periodEn} · {groupLabel}
          </span>
        </div>
      </div>

      {/* Big Friendly Theme Selector (Always visible, zero hidden accordions) */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-[#173044]">{t(lang, 'Choose a topic', 'Choisir un thème')}</div>
        <div
          role="group"
          aria-label={t(lang, 'Choose a topic', 'Choisir un thème')}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2"
        >
          {STARTER_THEMES.map((th) => {
            const active = theme === th.id;
            return (
              <button
                key={th.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectTheme(th.id)}
                className={`px-3.5 py-2.5 text-sm font-semibold rounded-md border text-left transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#2D6099] text-white border-[#083c6b]'
                    : 'bg-[#f7fafd] text-[#173044] border-[#b9cad8] hover:border-[#2D6099] hover:bg-[#eaf3fb]'
                }`}
              >
                {lang === 'fr' ? th.fr : th.en}
              </button>
            );
          })}
        </div>
      </div>

      {/* Clean 3-Control Row: Measure + Employee Group + Search (No Sector clutter) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#173044]">{t(lang, 'Measure', 'Mesure')}</span>
          <select
            value={activeMeasure.id}
            onChange={(e) => setMeasureId(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#b9cad8] rounded-md text-[#173044]"
          >
            {themeMeasures.map((m) => (
              <option key={m.id} value={m.id}>
                {lang === 'fr' ? m.labelFr : m.labelEn}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#173044]">{t(lang, 'Employee group', 'Groupe d’employés')}</span>
          <select
            value={filters.identityGroup}
            onChange={(e) => onChangeFilters({ identityGroup: e.target.value as IdentityGroupKey })}
            className="w-full px-3 py-2 text-sm bg-white border border-[#b9cad8] rounded-md text-[#173044]"
          >
            {GROUP_OPTIONS.map((g) => (
              <option key={g.id} value={g.id}>
                {lang === 'fr' ? g.fr : g.en}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#173044]">{t(lang, 'Find your department', 'Trouver votre ministère')}</span>
          <div className="relative">
            <Search className="w-4 h-4 text-[#486174] absolute left-2.5 top-2.5" aria-hidden="true" />
            <input
              type="search"
              value={filters.search}
              onChange={(e) => onChangeFilters({ search: e.target.value })}
              placeholder={t(lang, 'Type a department name…', 'Taper un nom…')}
              className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-[#b9cad8] rounded-md text-[#173044]"
            />
          </div>
        </label>
      </div>

      {/* Main Visual Comparison Box — Defaults to immediately readable Ranked Bars */}
      <div className="bg-[#f7fafd] border border-[#b9cad8] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm sm:text-base font-bold text-[#173044]">
              {t(lang, 'How organizations compare at a glance', 'Comparaison rapide entre organisations')}
            </h2>
            <p className="text-xs text-[#486174]">
              {chartMode === 'ranked'
                ? t(
                    lang,
                    'Every organization name and score is labeled directly. The dashed line marks the federal average — click any organization to open its full profile.',
                    'Chaque organisation et son score sont affichés directement. La ligne pointillée indique la moyenne fédérale — cliquez une organisation pour son profil complet.'
                  )
                : t(
                    lang,
                    'Shows the full spread across all published organizations, with lowest, federal average, highest, A, and B clearly marked.',
                    'Montre l’étendue complète des résultats publiés, avec le minimum, la moyenne fédérale, le maximum, A et B clairement indiqués.'
                  )}
            </p>
          </div>

          {/* Clean View Toggle: Ranked Bars (Default) vs. Spread View */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label={t(lang, 'Chart view', 'Type de graphique')}
              className="inline-flex items-center p-0.5 bg-white border border-[#b9cad8] rounded-md"
            >
              <button
                type="button"
                aria-pressed={chartMode === 'ranked'}
                onClick={() => setChartMode('ranked')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  chartMode === 'ranked'
                    ? 'bg-[#2D6099] text-white'
                    : 'text-[#2d4d65] hover:text-[#173044]'
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'Ranked bars', 'Barres classées')}</span>
              </button>
              <button
                type="button"
                aria-pressed={chartMode === 'spread'}
                onClick={() => setChartMode('spread')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  chartMode === 'spread'
                    ? 'bg-[#2D6099] text-white'
                    : 'text-[#2d4d65] hover:text-[#173044]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'Full spread', 'Étendue complète')}</span>
              </button>
            </div>

            {chartMode === 'ranked' && (
              <div
                role="group"
                aria-label={t(lang, 'Show highest or lowest', 'Afficher les plus élevés ou les plus bas')}
                className="inline-flex items-center p-0.5 bg-white border border-[#b9cad8] rounded-md"
              >
                <button
                  type="button"
                  aria-pressed={barSlice === 'highest'}
                  onClick={() => setBarSlice('highest')}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                    barSlice === 'highest'
                      ? 'bg-[#173044] text-white'
                      : 'text-[#2d4d65] hover:text-[#173044]'
                  }`}
                >
                  {t(lang, 'Highest 12', '12 plus élevés')}
                </button>
                <button
                  type="button"
                  aria-pressed={barSlice === 'lowest'}
                  onClick={() => setBarSlice('lowest')}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                    barSlice === 'lowest'
                      ? 'bg-[#173044] text-white'
                      : 'text-[#2d4d65] hover:text-[#173044]'
                  }`}
                >
                  {t(lang, 'Lowest 12', '12 plus bas')}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Always-visible 3-Benchmark Summary Strip (Lowest | Federal Avg | Highest) */}
        {dist.availableCount > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="bg-white border border-[#d3e1ed] rounded-lg px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-[#486174]">
                {t(lang, 'Lowest published', 'Résultat le plus bas')}
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-2">
                <span className="text-base font-bold text-[#173044] tabular-nums">
                  {formatVal(dist.minValue)}
                </span>
                {dist.lowestPoint && (
                  <button
                    type="button"
                    onClick={() => onOpenDepartment(dist.lowestPoint!.deptId)}
                    className="text-xs text-[#0a5795] underline truncate text-right cursor-pointer"
                  >
                    {lang === 'fr' ? dist.lowestPoint.nameFr : dist.lowestPoint.nameEn}
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white border border-[#2D6099] rounded-lg px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-[#0a5795]">
                {t(lang, 'Federal average (dashed line)', 'Moyenne fédérale (ligne pointillée)')}
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-2">
                <span className="text-base font-bold text-[#083c6b] tabular-nums">
                  {dist.federalAvg !== null ? formatVal(dist.federalAvg) : '—'}
                </span>
                <span className="text-xs text-[#486174] tabular-nums">
                  {dist.availableCount} {t(lang, 'orgs published', 'org. publiées')}
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#d3e1ed] rounded-lg px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-[#486174]">
                {t(lang, 'Highest published', 'Résultat le plus élevé')}
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-2">
                <span
                  className={`text-base font-bold tabular-nums ${
                    activeMeasure.higherIsBarrier ? 'text-[#9c3442]' : 'text-[#083c6b]'
                  }`}
                >
                  {formatVal(dist.maxValue)}
                </span>
                {dist.highestPoint && (
                  <button
                    type="button"
                    onClick={() => onOpenDepartment(dist.highestPoint!.deptId)}
                    className="text-xs text-[#0a5795] underline truncate text-right cursor-pointer"
                  >
                    {lang === 'fr' ? dist.highestPoint.nameFr : dist.highestPoint.nameEn}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 1 (DEFAULT): Directly Labeled Visual Ranked Horizontal Bar Chart */}
        {chartMode === 'ranked' ? (
          <div
            className="bg-white border border-[#d3e1ed] rounded-lg p-3.5 sm:p-4 space-y-2.5"
            data-testid="ranked-org-bars"
          >
            {rankedBars.length === 0 ? (
              <p className="text-sm text-[#486174] py-4 text-center">
                {t(
                  lang,
                  'No published values match this filter combination. Try switching employee group or sector.',
                  'Aucune valeur publiée ne correspond à ces filtres. Essayez un autre groupe ou secteur.'
                )}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#eaf3fb] text-[11px] text-[#486174]">
                  <span className="font-semibold text-[#173044]">
                    {barSlice === 'highest'
                      ? t(lang, 'Showing 12 highest results (+ A & B)', '12 résultats les plus élevés (+ A et B)')
                      : t(lang, 'Showing 12 lowest results (+ A & B)', '12 résultats les plus bas (+ A et B)')}
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#173044] inline-block" aria-hidden="true" />
                      <span>{t(lang, 'Org A', 'Org. A')}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#B23844] inline-block" aria-hidden="true" />
                      <span>{t(lang, 'Org B / steeper barrier', 'Org. B / obstacle plus élevé')}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 border-t-2 border-dashed border-[#083c6b] inline-block" aria-hidden="true" />
                      <span>{t(lang, 'Federal avg', 'Moy. fédérale')}</span>
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {rankedBars.map((pt, idx) => {
                    const isA = pt.deptId === deptAId;
                    const isB = pt.deptId === deptBId;
                    const steeper = isSteeperBarrier(pt.value, dist.federalAvg);
                    const widthPct = Math.max(2, pctOnAxis(pt.value));
                    const barColor = isB
                      ? '#B23844'
                      : isA
                      ? '#173044'
                      : steeper
                      ? '#B23844'
                      : '#2D6099';
                    const name = lang === 'fr' ? pt.nameFr : pt.nameEn;

                    return (
                      <div
                        key={pt.deptId}
                        className={`grid grid-cols-1 sm:grid-cols-[minmax(190px,260px)_1fr_118px] items-center gap-1.5 sm:gap-3 px-2 py-1.5 rounded-md transition-colors ${
                          isA
                            ? 'bg-[#eaf3fb] ring-1 ring-[#2D6099]'
                            : isB
                            ? 'bg-[#fdf2f3] ring-1 ring-[#B23844]/60'
                            : 'hover:bg-[#f7fafd]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[11px] font-bold text-[#7a91a3] w-5 shrink-0 tabular-nums">
                            {idx < 12 ? `${idx + 1}.` : '•'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenDepartment(pt.deptId)}
                            className="text-left text-xs sm:text-[13px] font-semibold text-[#0a5795] hover:text-[#083c6b] hover:underline truncate cursor-pointer"
                            title={name}
                          >
                            {name}
                          </button>
                          {isA && (
                            <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-bold bg-[#173044] text-white rounded">
                              A
                            </span>
                          )}
                          {isB && (
                            <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-bold bg-[#B23844] text-white rounded">
                              B
                            </span>
                          )}
                        </div>

                        {/* Horizontal Bar Track with Dashed Federal Avg Line */}
                        <div className="relative h-5 bg-[#f1f6f9] border border-[#d3e1ed] rounded overflow-hidden">
                          <div
                            className="h-full rounded-r transition-all duration-200"
                            style={{ width: `${widthPct}%`, backgroundColor: barColor }}
                          />
                          {avgPctPos !== null && (
                            <div
                              className="absolute top-0 bottom-0 border-l-2 border-dashed border-[#083c6b] pointer-events-none"
                              style={{ left: `${avgPctPos}%` }}
                              title={
                                dist.federalAvg !== null
                                  ? `${t(lang, 'Federal average', 'Moyenne fédérale')}: ${formatVal(dist.federalAvg)}`
                                  : undefined
                              }
                            />
                          )}
                        </div>

                        {/* Exact Value + Gap vs Federal Avg */}
                        <div className="flex items-baseline justify-between sm:justify-end gap-2 tabular-nums">
                          <span
                            className={`text-xs sm:text-sm font-bold ${
                              isB || steeper ? 'text-[#9c3442]' : 'text-[#173044]'
                            }`}
                          >
                            {formatVal(pt.value)}
                          </span>
                          <span className="text-[11px] text-[#486174]">
                            {formatGap(pt.value, dist.federalAvg)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        ) : (
          /* VIEW 2: Upgraded Full Spread Dot-Plot with Direct Average Line & Callout Labels */
          <div className="bg-white border border-[#d3e1ed] rounded-lg p-3 sm:p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#486174]">
              <span>
                {t(
                  lang,
                  'Each dot is one organization. Click any dot to open that department, or hover to preview its name.',
                  'Chaque point représente une organisation. Cliquez un point pour ouvrir ce ministère, ou survolez-le.'
                )}
              </span>
              {hoveredPoint && (
                <span className="font-bold text-[#083c6b] tabular-nums">
                  {lang === 'fr' ? hoveredPoint.nameFr : hoveredPoint.nameEn}: {formatVal(hoveredPoint.value)}
                </span>
              )}
            </div>
            <div className="w-full">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                role="img"
                aria-label={t(
                  lang,
                  `Distribution across ${dist.availableCount} organizations for ${activeMeasure.labelEn}`,
                  `Répartition parmi ${dist.availableCount} organisations pour ${activeMeasure.labelFr}`
                )}
                className="w-full h-auto block"
              >
                <line
                  x1={padL}
                  x2={svgWidth - padR}
                  y1={baseLineY}
                  y2={baseLineY}
                  stroke="#b9cad8"
                  strokeWidth={1.5}
                />

                {/* Federal Average vertical dashed guide */}
                {dist.federalAvg !== null && (
                  <g>
                    <line
                      x1={xPos(dist.federalAvg)}
                      x2={xPos(dist.federalAvg)}
                      y1={20}
                      y2={baseLineY}
                      stroke="#083c6b"
                      strokeWidth={1.6}
                      strokeDasharray="4,3"
                    />
                    <text
                      x={xPos(dist.federalAvg)}
                      y={14}
                      textAnchor="middle"
                      fill="#083c6b"
                      fontSize="10.5"
                      fontWeight="700"
                    >
                      {`${t(lang, 'Avg', 'Moy.')} ${formatVal(dist.federalAvg)}`}
                    </text>
                  </g>
                )}

                {dist.pointA && (
                  <g>
                    <line
                      x1={xPos(dist.pointA.roundedBucket)}
                      x2={xPos(dist.pointA.roundedBucket)}
                      y1={24}
                      y2={baseLineY}
                      stroke="#173044"
                      strokeWidth={1.6}
                      strokeDasharray="3,2"
                    />
                    <rect
                      x={xPos(dist.pointA.roundedBucket) - 10}
                      y={4}
                      width={20}
                      height={19}
                      rx={3}
                      fill="#173044"
                    />
                    <text
                      x={xPos(dist.pointA.roundedBucket)}
                      y={17.5}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="700"
                    >
                      A
                    </text>
                  </g>
                )}

                {dist.pointB && (
                  <g>
                    <line
                      x1={xPos(dist.pointB.roundedBucket)}
                      x2={xPos(dist.pointB.roundedBucket)}
                      y1={24}
                      y2={baseLineY}
                      stroke="#B23844"
                      strokeWidth={1.6}
                      strokeDasharray="3,2"
                    />
                    <rect
                      x={xPos(dist.pointB.roundedBucket) - 10}
                      y={dist.pointA && dist.pointA.roundedBucket === dist.pointB.roundedBucket ? 24 : 4}
                      width={20}
                      height={19}
                      rx={3}
                      fill="#B23844"
                    />
                    <text
                      x={xPos(dist.pointB.roundedBucket)}
                      y={
                        dist.pointA && dist.pointA.roundedBucket === dist.pointB.roundedBucket
                          ? 37.5
                          : 17.5
                      }
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="700"
                    >
                      B
                    </text>
                  </g>
                )}

                {dist.points.map((pt) => {
                  const cx = xPos(pt.roundedBucket);
                  const cy = baseLineY - 9 - pt.stackIndex * dotGap;
                  const isA = pt.deptId === deptAId;
                  const isB = pt.deptId === deptBId;
                  const isHover = pt.deptId === hoveredDeptId;
                  const fill = isB ? '#B23844' : isA ? '#173044' : isHover ? '#083c6b' : '#2D6099';
                  return (
                    <circle
                      key={pt.deptId}
                      cx={cx}
                      cy={cy}
                      r={isA || isB || isHover ? dotR + 1.4 : dotR}
                      fill={fill}
                      stroke={isA || isB ? '#ffffff' : 'none'}
                      strokeWidth={isA || isB ? 1.5 : 0}
                      className="cursor-pointer transition-opacity"
                      onMouseEnter={() => setHoveredDeptId(pt.deptId)}
                      onMouseLeave={() => setHoveredDeptId(null)}
                      onClick={() => onOpenDepartment(pt.deptId)}
                    >
                      <title>{`${lang === 'fr' ? pt.nameFr : pt.nameEn}: ${formatVal(pt.value)}`}</title>
                    </circle>
                  );
                })}

                {[dist.axisMin, dist.midTick, dist.axisMax].map((tickVal, idx) => (
                  <text
                    key={`${tickVal}-${idx}`}
                    x={xPos(tickVal)}
                    y={baseLineY + 18}
                    textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'}
                    fill="#486174"
                    fontSize="11.5"
                    fontWeight="600"
                  >
                    {activeMeasure.unit === 'pp' ? `${tickVal} pts` : `${tickVal}%`}
                  </text>
                ))}
              </svg>
            </div>
          </div>
        )}

        {/* Plain-Language A vs. B Readout */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs sm:text-sm text-[#173044]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {dist.pointA && (
              <span className="inline-flex items-center gap-1.5">
                <strong className="tabular-nums">A · {formatVal(dist.pointA.value)}</strong>
                <button
                  type="button"
                  onClick={() => onOpenDepartment(dist.pointA!.deptId)}
                  className="text-[#0a5795] underline hover:text-[#083c6b] cursor-pointer font-medium"
                >
                  {lang === 'fr' ? dist.pointA.nameFr : dist.pointA.nameEn}
                </button>
              </span>
            )}
            {dist.pointB && (
              <span className="inline-flex items-center gap-1.5">
                <strong className="text-[#9c3442] tabular-nums">B · {formatVal(dist.pointB.value)}</strong>
                <button
                  type="button"
                  onClick={() => onOpenDepartment(dist.pointB!.deptId)}
                  className="text-[#0a5795] underline hover:text-[#083c6b] cursor-pointer font-medium"
                >
                  {lang === 'fr' ? dist.pointB.nameFr : dist.pointB.nameEn}
                </button>
              </span>
            )}
            <span className="font-semibold text-[#173044]">{comparisonSentence}</span>
          </div>

          <button
            type="button"
            onClick={() => onOpenFullCompare(deptAId)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-md cursor-pointer whitespace-nowrap"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(lang, 'Compare all 10 measures side-by-side', 'Comparer sur 10 mesures côte à côte')}</span>
          </button>
        </div>

        {/* Two Simple Organization Dropdowns */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#173044]">
              {t(lang, 'Organization A', 'Organisation A')}
            </span>
            <select
              value={deptAId}
              onChange={(e) => setDeptAId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#b9cad8] rounded-md text-[#173044] focus:border-[#0a5795]"
            >
              {sortedAvailableOptions.map((o) => (
                <option key={o.deptId} value={o.deptId} disabled={o.deptId === deptBId}>
                  {lang === 'fr' ? o.nameFr : o.nameEn} ({formatVal(o.value)})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#9c3442]">
              {t(lang, 'Organization B', 'Organisation B')}
            </span>
            <select
              value={deptBId}
              onChange={(e) => setDeptBId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#b9cad8] rounded-md text-[#173044] focus:border-[#0a5795]"
            >
              {sortedAvailableOptions.map((o) => (
                <option key={o.deptId} value={o.deptId} disabled={o.deptId === deptAId}>
                  {lang === 'fr' ? o.nameFr : o.nameEn} ({formatVal(o.value)})
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Plain-Language Measure Explanation + Official Source Link */}
      <div className="border-t border-[#d3e1ed] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-[#2d4d65]">
        <div>
          <strong className="text-[#173044]">{lang === 'fr' ? activeMeasure.labelFr : activeMeasure.labelEn}: </strong>
          {lang === 'fr' ? activeMeasure.plainExplanationFr : activeMeasure.plainExplanationEn}{' '}
          <span className="text-[#486174] tabular-nums">
            ({dist.availableCount} {t(lang, 'of', 'sur')} {dist.totalCount}{' '}
            {t(lang, 'organizations published', 'organisations publiées')})
          </span>
        </div>
        <a
          href={lang === 'fr' ? activeMeasure.sourceUrlFr : activeMeasure.sourceUrlEn}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0a5795] underline hover:text-[#083c6b] shrink-0"
        >
          <span>{t(lang, 'Official source', 'Source officielle')}</span>
          <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </a>
      </div>

      {/* VISUAL ORGANIZATION SCORECARD (Replaces plain 2-column text table!) */}
      <div className="space-y-3" data-testid="visual-org-scorecard">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-[#173044]">
              {t(lang, 'All federal organizations — visual scorecard', 'Toutes les organisations — tableau visuel')}
            </h3>
            <p className="text-xs text-[#486174]">
              {t(
                lang,
                'Compare each organization’s score against the federal average (dashed line) alongside its 6-measure barrier fingerprint across surveys and branches.',
                'Comparez chaque organisation à la moyenne fédérale (ligne pointillée) avec son profil sur 6 mesures clés issues des sondages et directions.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#173044]">
              <span>{t(lang, 'Sort:', 'Trier :')}</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortMode)}
                className="px-2.5 py-1.5 text-xs bg-white border border-[#b9cad8] rounded-md text-[#173044]"
              >
                <option value="desc">{t(lang, 'Highest value first', 'Valeur la plus élevée')}</option>
                <option value="asc">{t(lang, 'Lowest value first', 'Valeur la plus basse')}</option>
                <option value="barriers">{t(lang, 'Most overlapping barriers', 'Plus d’obstacles combinés')}</option>
                <option value="name">{t(lang, 'Name (A–Z)', 'Nom (A–Z)')}</option>
              </select>
            </label>

            <button
              type="button"
              onClick={handleDownloadMeasureCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Download CSV', 'Télécharger CSV')}</span>
            </button>
          </div>
        </div>

        {/* Column Header Bar */}
        <div className="hidden lg:grid lg:grid-cols-[minmax(220px,1.25fr)_1.2fr_210px_118px] gap-4 px-4 py-2 bg-[#f7fafd] border border-[#b9cad8] rounded-t-lg text-[11px] font-bold uppercase tracking-[0.04em] text-[#486174]">
          <span>{t(lang, 'Organization', 'Organisation')}</span>
          <span>{lang === 'fr' ? activeMeasure.labelFr : activeMeasure.labelEn}</span>
          <span>{t(lang, '6-Measure Barrier Profile', 'Profil sur 6 indicateurs')}</span>
          <span className="text-right">{t(lang, 'Quick compare', 'Comparer')}</span>
        </div>

        <div className="border border-[#d3e1ed] lg:border-t-0 rounded-lg lg:rounded-t-none divide-y divide-[#d3e1ed] bg-white">
          {visibleRows.map(({ dept, value, profile }) => {
            const isA = dept.id === deptAId;
            const isB = dept.id === deptBId;
            const steeper = value !== null && isSteeperBarrier(value, dist.federalAvg);
            const barPct = value !== null ? Math.max(2, pctOnAxis(value)) : 0;
            const barColor = isB ? '#B23844' : isA ? '#173044' : steeper ? '#B23844' : '#2D6099';

            return (
              <div
                key={dept.id}
                className={`grid grid-cols-1 lg:grid-cols-[minmax(220px,1.25fr)_1.2fr_210px_118px] items-center gap-3 lg:gap-4 px-4 py-3 transition-colors ${
                  isA ? 'bg-[#f3f8fd]' : isB ? 'bg-[#fef6f7]' : 'hover:bg-[#f7fafd]'
                }`}
              >
                {/* Organization Name + Sector */}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onOpenDepartment(dept.id)}
                      className="text-left text-sm font-semibold text-[#0a5795] hover:text-[#083c6b] underline decoration-[#0a5795]/35 hover:decoration-[#083c6b] cursor-pointer"
                    >
                      {lang === 'fr' ? dept.nameFr : dept.name}
                    </button>
                    {isA && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#173044] text-white rounded">
                        A
                      </span>
                    )}
                    {isB && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#B23844] text-white rounded">
                        B
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#486174] truncate">{dept.sector}</div>
                </div>

                {/* Inline Proportional Bar + Federal Avg Marker */}
                <div className="space-y-1">
                  {value !== null ? (
                    <>
                      <div className="flex items-baseline justify-between text-xs tabular-nums">
                        <span className={`font-bold ${steeper || isB ? 'text-[#9c3442]' : 'text-[#173044]'}`}>
                          {formatVal(value)}
                        </span>
                        <span className="text-[11px] text-[#486174]">
                          {formatGap(value, dist.federalAvg)}
                        </span>
                      </div>
                      <div className="relative h-2.5 bg-[#f1f6f9] border border-[#d3e1ed] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${barPct}%`, backgroundColor: barColor }}
                        />
                        {avgPctPos !== null && (
                          <div
                            className="absolute top-0 bottom-0 border-l-2 border-dashed border-[#083c6b]"
                            style={{ left: `${avgPctPos}%` }}
                          />
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-[#486174] italic">
                      {t(lang, 'Not published for this filter', 'Non publié pour ce filtre')}
                    </div>
                  )}
                </div>

                {/* 6-Measure Consolidated Barrier Fingerprint */}
                <div className="space-y-1">
                  {profile && profile.publishedCount > 0 ? (
                    <>
                      <div className="flex items-center gap-1" aria-label={t(lang, '6-measure barrier fingerprint', 'Profil sur 6 indicateurs')}>
                        {BARRIER_SIGNALS.map((sig) => {
                          const reading = profile.signals[sig.id];
                          const bg =
                            reading.value === null
                              ? '#e3edf5'
                              : reading.isElevated
                              ? '#B23844'
                              : '#2D6099';
                          const titleText =
                            reading.value === null
                              ? `${lang === 'fr' ? sig.shortFr : sig.shortEn}: ${t(lang, 'Not published', 'Non publié')}`
                              : `${lang === 'fr' ? sig.shortFr : sig.shortEn}: ${reading.value}${sig.unit === 'pp' ? ' pts' : '%'}${reading.isElevated ? ` (${t(lang, 'steeper barrier', 'obstacle plus élevé')})` : ''}`;
                          return (
                            <span
                              key={sig.id}
                              title={titleText}
                              className="h-2.5 flex-1 rounded-sm"
                              style={{ backgroundColor: bg }}
                            />
                          );
                        })}
                      </div>
                      <div className="text-[11px] font-semibold tabular-nums text-[#486174]">
                        <span className={profile.elevatedCount >= 3 ? 'text-[#9c3442]' : 'text-[#173044]'}>
                          {profile.elevatedCount} {t(lang, 'of', 'sur')} {profile.publishedCount}
                        </span>{' '}
                        {t(lang, 'steeper than avg', 'au-dessus de la moy.')}
                      </div>
                    </>
                  ) : (
                    <span className="text-[11px] text-[#7a91a3]">—</span>
                  )}
                </div>

                {/* Quick Compare Actions */}
                <div className="flex items-center lg:justify-end gap-1.5">
                  <button
                    type="button"
                    disabled={value === null || dept.id === deptBId}
                    onClick={() => setDeptAId(dept.id)}
                    className={`px-2 py-1 text-[11px] font-bold rounded border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                      isA
                        ? 'bg-[#173044] text-white border-[#173044]'
                        : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
                    }`}
                  >
                    {t(lang, 'Set A', 'Choix A')}
                  </button>
                  <button
                    type="button"
                    disabled={value === null || dept.id === deptAId}
                    onClick={() => setDeptBId(dept.id)}
                    className={`px-2 py-1 text-[11px] font-bold rounded border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                      isB
                        ? 'bg-[#B23844] text-white border-[#B23844]'
                        : 'bg-white text-[#9c3442] border-[#b9cad8] hover:bg-[#fdf2f3]'
                    }`}
                  >
                    {t(lang, 'Set B', 'Choix B')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {scorecardRows.length > 12 && (
          <div>
            <button
              type="button"
              onClick={() => setShowAllRows((v) => !v)}
              className="px-4 py-2 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-md cursor-pointer"
            >
              {showAllRows
                ? t(lang, 'Show fewer organizations', 'Afficher moins d’organisations')
                : t(
                    lang,
                    `Show all ${scorecardRows.length} organizations`,
                    `Afficher les ${scorecardRows.length} organisations`
                  )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
