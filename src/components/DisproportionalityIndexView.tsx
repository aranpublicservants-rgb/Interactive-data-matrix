import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Download,
  ExternalLink,
  GitBranch,
  Grid3X3,
  Layers,
  TrendingUp,
  Users,
} from 'lucide-react';
import { GcEquitySnapshot, Language, ViewTab } from '../types/equity';
import {
  buildDiDataCsv,
  buildSalaryDistributionSeries,
  DiGroupKey,
} from '../utils/disproportionalityIndex';
import {
  buildCommunityMultiDatasetLinks,
  buildCpaEightDatasetProfiles,
  buildHundredPersonRoom,
  buildMultiYearHiringToPaySeries,
  CommunityLensId,
  formatPlainMultiplier,
} from '../utils/salaryLinkageStudio';
import { triggerCsvDownload } from '../utils/csvDownload';
import { formatInt, t } from '../utils/i18n';

type StudioTab = 'room' | 'connected' | 'communities' | 'timeline';

interface DisproportionalityIndexViewProps {
  snapshot: GcEquitySnapshot;
  lang: Language;
  hasDepartmentFilter: boolean;
  activeFilterSummary?: string;
  onNavigateView: (view: ViewTab) => void;
}

const AVAILABLE_YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];

const CORE_GROUPS: Array<{
  key: DiGroupKey;
  en: string;
  fr: string;
  color: string;
}> = [
  { key: 'black', en: 'Black Employees', fr: 'Employés noirs', color: '#B23844' },
  { key: 'vm', en: 'Visible Minorities', fr: 'Minorités visibles', color: '#2D6099' },
  { key: 'indigenous', en: 'Indigenous Peoples', fr: 'Autochtones', color: '#1f6b58' },
  { key: 'pwd', en: 'Persons with Disabilities', fr: 'Personnes en situation de handicap', color: '#9a6208' },
  { key: 'nonVm', en: 'Non-Visible Minorities', fr: 'Non-minorités visibles', color: '#5c7285' },
];

const TIMELINE_GROUPS = CORE_GROUPS.filter((g) => g.key !== 'nonVm');

function formatCurrency(val: number, lang: Language, signed = false): string {
  const abs = Math.abs(Math.round(val));
  const formatted = abs.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA');
  const sign = val < 0 ? '−' : signed && val > 0 ? '+' : '';
  return lang === 'fr' ? `${sign}${formatted} $` : `${sign}$${formatted}`;
}

export function DisproportionalityIndexView({
  snapshot,
  lang,
  onNavigateView,
}: DisproportionalityIndexViewProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>('room');
  const [selectedYear, setSelectedYear] = useState<number>(2025);
  const [selectedGroup, setSelectedGroup] = useState<DiGroupKey>('black');
  const [showRawDiNumbers, setShowRawDiNumbers] = useState<boolean>(false);
  const [spotlightGroup, setSpotlightGroup] = useState<DiGroupKey>('black');
  const [communityLens, setCommunityLens] = useState<CommunityLensId>('exec');
  const [selectedCommunityId, setSelectedCommunityId] = useState<string>('black');
  const [timelineGroup, setTimelineGroup] = useState<DiGroupKey>('vm');
  const [hoveredTierIndex, setHoveredTierIndex] = useState<number | null>(null);

  const roomModel = useMemo(
    () => buildHundredPersonRoom(snapshot, selectedYear, selectedGroup),
    [snapshot, selectedYear, selectedGroup]
  );

  const allGroupsLadder = useMemo(() => {
    const dist = buildSalaryDistributionSeries(snapshot, selectedYear);
    const low = dist[0];
    const top = dist[dist.length - 1];
    const medRow = snapshot.salaryMedians.find((m) => m.year === selectedYear);
    const allLow = low?.values.all?.pct ?? 20;
    const allTop = top?.values.all?.pct ?? 23.8;
    const allMed = medRow?.all ?? 89850;

    return CORE_GROUPS.map((g) => {
      const lowPct = low?.values[g.key]?.pct ?? 0;
      const lowDi = low?.values[g.key]?.di ?? 1;
      const topPct = top?.values[g.key]?.pct ?? 0;
      const topDi = top?.values[g.key]?.di ?? 1;
      const med =
        g.key === 'black'
          ? medRow?.black
          : g.key === 'vm'
          ? medRow?.vm
          : g.key === 'indigenous'
          ? medRow?.indigenous
          : g.key === 'pwd'
          ? medRow?.pwd
          : medRow?.nonVm;
      return {
        ...g,
        lowPct,
        lowDi,
        lowDiffPeople: Math.round(lowPct - allLow),
        topPct,
        topDi,
        topDiffPeople: Math.round(topPct - allTop),
        median: med ?? allMed,
        medianDiff: (med ?? allMed) - allMed,
      };
    });
  }, [snapshot, selectedYear]);

  const eightDatasetModel = useMemo(() => buildCpaEightDatasetProfiles(snapshot), [snapshot]);
  const activeRibbonProfile = useMemo(
    () =>
      eightDatasetModel.profiles.find((p) => p.key === spotlightGroup) ??
      eightDatasetModel.profiles[0],
    [eightDatasetModel, spotlightGroup]
  );

  const communityStudio = useMemo(() => buildCommunityMultiDatasetLinks(snapshot), [snapshot]);
  const activeLens = communityStudio.lenses[communityLens];
  const selectedCommunity = useMemo(
    () =>
      communityStudio.communities.find((c) => c.id === selectedCommunityId) ??
      communityStudio.communities[0],
    [communityStudio, selectedCommunityId]
  );

  const timelineModel = useMemo(
    () => buildMultiYearHiringToPaySeries(snapshot, timelineGroup),
    [snapshot, timelineGroup]
  );

  const handleDownloadCsv = () => {
    const csv = buildDiDataCsv(snapshot, selectedYear, lang);
    triggerCsvDownload(`gc-equity-salary-fairness-${selectedYear}-${lang}.csv`, csv);
  };

  // --- SVG geometry for Tab 2: 8-Dataset Parallel Coordinates Ribbon Chart ---
  const parallelW = 1040;
  const parallelH = 380;
  const pPadX = 68;
  const pPadTop = 58;
  const pPadBottom = 64;
  const pPlotW = parallelW - pPadX * 2;
  const pPlotH = parallelH - pPadTop - pPadBottom;
  const axisX = (idx: number) =>
    pPadX + (idx / Math.max(1, eightDatasetModel.axes.length - 1)) * pPlotW;
  const scoreY = (score: number) => pPadTop + ((100 - score) / 100) * pPlotH;

  const buildSmoothRibbonPath = (scores: number[]): string => {
    if (scores.length === 0) return '';
    let d = `M ${axisX(0).toFixed(1)} ${scoreY(scores[0]).toFixed(1)}`;
    for (let i = 0; i < scores.length - 1; i++) {
      const x1 = axisX(i);
      const y1 = scoreY(scores[i]);
      const x2 = axisX(i + 1);
      const y2 = scoreY(scores[i + 1]);
      const cx = (x1 + x2) / 2;
      d += ` C ${cx.toFixed(1)} ${y1.toFixed(1)}, ${cx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }
    return d;
  };

  // --- SVG geometry for Tab 3: 4-Dimension Community Bubble Chart ---
  const bubW = 680;
  const bubH = 420;
  const bPadL = 74;
  const bPadR = 38;
  const bPadT = 32;
  const bPadB = 60;
  const bPlotW = bubW - bPadL - bPadR;
  const bPlotH = bubH - bPadT - bPadB;

  const bubbleLabelOffset = (id: string): { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' } => {
    if (id === 'latin_american') return { dx: 0, dy: 24, anchor: 'middle' };
    if (id === 'korean') return { dx: -8, dy: 22, anchor: 'end' };
    if (id === 'other_visible_minority_groups') return { dx: 8, dy: 22, anchor: 'start' };
    if (id === 'southeast_asian') return { dx: 10, dy: 22, anchor: 'start' };
    if (id === 'chinese') return { dx: 0, dy: 24, anchor: 'middle' };
    if (id === 'japanese') return { dx: -8, dy: -6, anchor: 'end' };
    if (id === 'west_asian_north_african_or_arab') return { dx: 8, dy: -8, anchor: 'start' };
    return { dx: 0, dy: -8, anchor: 'middle' };
  };

  const xMinB = 18;
  const xMaxB = 52;
  const yVals = activeLens.points.map((p) => p.y);
  const rawYMin = Math.min(...yVals);
  const rawYMax = Math.max(...yVals);
  const yPadSpan = Math.max((rawYMax - rawYMin) * 0.18, 0.15);
  const yMinB = communityLens === 'exec' ? 0.2 : Math.floor((rawYMin - yPadSpan) * 10) / 10;
  const yMaxB = communityLens === 'exec' ? 1.55 : Math.ceil((rawYMax + yPadSpan) * 10) / 10;

  const bx = (v: number) => bPadL + ((v - xMinB) / (xMaxB - xMinB)) * bPlotW;
  const by = (v: number) => bPadT + ((yMaxB - v) / (yMaxB - yMinB)) * bPlotH;
  const bubbleRadius = (workforceCount: number) =>
    Math.max(10, Math.min(27, 8 + Math.sqrt(workforceCount) * 0.16));

  // --- SVG geometry for Tab 4: Synchronized 3-Track Timeline ---
  const tlW = 960;
  const tlPadL = 82;
  const tlPadR = 36;
  const tlPlotW = tlW - tlPadL - tlPadR;
  const tlYears = timelineModel.points.map((p) => p.year);
  const tx = (idx: number) =>
    tlPadL + (idx / Math.max(1, tlYears.length - 1)) * tlPlotW;

  const tabs: Array<{
    id: StudioTab;
    num: string;
    labelEn: string;
    labelFr: string;
    hintEn: string;
    hintFr: string;
    icon: typeof Users;
  }> = [
    {
      id: 'room',
      num: '1',
      labelEn: 'If 100 People Stood in a Room',
      labelFr: 'Si 100 personnes étaient réunies',
      hintEn: 'Pay fairness in plain sight',
      hintFr: 'Équité salariale visuelle',
      icon: Grid3X3,
    },
    {
      id: 'connected',
      num: '2',
      labelEn: '8 Federal Datasets Connected',
      labelFr: '8 jeux de données reliés',
      hintEn: 'Pay, leaders, hiring & survey bias',
      hintFr: 'Salaire, cadres, embauche et sondage',
      icon: Layers,
    },
    {
      id: 'communities',
      num: '3',
      labelEn: 'Communities: Pay, Promotions & Bias',
      labelFr: 'Communautés : salaire, promotions et biais',
      hintEn: '11 racialized groups across 4 sources',
      hintFr: '11 groupes racisés sur 4 sources',
      icon: GitBranch,
    },
    {
      id: 'timeline',
      num: '4',
      labelEn: '2017–2025: Does Hiring Reach Top Pay?',
      labelFr: '2017–2025 : l’embauche atteint-elle le sommet?',
      hintEn: '9 years of hiring vs. pay gaps',
      hintFr: '9 ans d’embauche c. écarts salariaux',
      icon: TrendingUp,
    },
  ];

  return (
    <div className="space-y-6" data-testid="salary-di-view">
      {/* Clean Editorial Header — Plain Language, Zero Jargon */}
      <section className="rounded-2xl border border-[#2D6099]/20 bg-white p-6 shadow-sm sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-bold uppercase tracking-wider text-[#2D6099]">
              {t(lang, 'Public-Service-Wide Pay & Barrier Linkage', 'Liens entre salaires et obstacles dans toute la fonction publique')}
            </p>
            <h1 className="mt-1.5 font-serif text-2xl font-bold leading-tight text-[#173044] sm:text-3xl">
              {t(
                lang,
                'Who Reaches Top Pay — and How Every Federal Dataset Connects',
                'Qui atteint les hauts salaires — et comment chaque jeu de données fédéral se recoupe'
              )}
            </h1>
            <p className="mt-2.5 text-base leading-relaxed text-[#385063]">
              {t(
                lang,
                'Instead of reading pay tables in isolation, see who is crowded into lower salaries, who reaches leadership, and how Treasury Board pay data aligns with hiring, 15-year promotions, and employee survey experiences.',
                'Au lieu de lire les salaires séparément, voyez qui est concentré au bas de l’échelle, qui accède aux postes de direction et comment les salaires du SCT concordent avec l’embauche, les promotions sur 15 ans et le SAFF.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2D6099]/25 bg-[#f4f8fb] px-4 py-2.5 text-sm font-semibold text-[#173044] transition-colors hover:border-[#2D6099] hover:bg-white"
            >
              <Download className="h-4 w-4 text-[#2D6099]" />
              {t(lang, 'Download pay CSV', 'Télécharger CSV')}
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('matrix')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#083c6b] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#173044]"
            >
              {t(lang, 'Open Department Matrix', 'Ouvrir la Matrice')}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 4 Guided Plain-English Studio Tabs */}
        <div
          className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
          role="tablist"
          aria-label={t(lang, 'Salary fairness views', 'Vues sur l’équité salariale')}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`di-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`group flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
                  active
                    ? 'border-[#083c6b] bg-[#083c6b] text-white shadow-sm'
                    : 'border-[#2D6099]/20 bg-[#f7fafc] text-[#173044] hover:border-[#2D6099]/60 hover:bg-white'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
                    active ? 'bg-white/15 text-white' : 'bg-[#2D6099]/12 text-[#083c6b]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold leading-snug">
                    {tab.num}. {lang === 'fr' ? tab.labelFr : tab.labelEn}
                  </span>
                  <span
                    className={`mt-0.5 block text-sm ${
                      active ? 'text-[#cfe1f2]' : 'text-[#4d6375]'
                    }`}
                  >
                    {lang === 'fr' ? tab.hintFr : tab.hintEn}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* TAB 1: IF 100 EMPLOYEES STOOD IN A ROOM — PICTOGRAM WAFFLE + LADDER   */}
      {/* ===================================================================== */}
      {activeTab === 'room' && (
        <section className="space-y-6" data-testid="di-waffle-room">
          {/* Controls bar */}
          <div className="flex flex-col gap-4 rounded-2xl border border-[#2D6099]/15 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-bold text-[#173044]">
                {t(lang, 'Pick an equity group to compare against the full public service:', 'Choisissez un groupe d’équité à comparer à toute la fonction publique :')}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {CORE_GROUPS.map((g) => {
                  const active = selectedGroup === g.key;
                  return (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setSelectedGroup(g.key)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-all ${
                        active
                          ? 'border-[#173044] bg-[#173044] text-white shadow-sm'
                          : 'border-[#2D6099]/20 bg-[#f7fafc] text-[#173044] hover:border-[#2D6099]'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: active ? '#ffffff' : g.color }}
                      />
                      {lang === 'fr' ? g.fr : g.en}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm font-semibold text-[#173044]">
                <span>{t(lang, 'Year:', 'Année :')}</span>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="rounded-xl border border-[#2D6099]/25 bg-[#f7fafc] px-3 py-2 text-sm font-bold text-[#173044] focus:border-[#2D6099] focus:outline-none"
                >
                  {AVAILABLE_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#2D6099]/20 bg-[#f7fafc] px-3.5 py-2 text-sm font-semibold text-[#385063]">
                <input
                  type="checkbox"
                  checked={showRawDiNumbers}
                  onChange={(e) => setShowRawDiNumbers(e.target.checked)}
                  className="h-4 w-4 accent-[#083c6b]"
                />
                {t(lang, 'Show exact DI numbers', 'Afficher les indices ID exacts')}
              </label>
            </div>
          </div>

          {/* Plain-Language Headline + 3 Big Takeaway Numbers */}
          <div className="rounded-2xl border border-[#2D6099]/20 bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl font-bold leading-snug text-[#173044] sm:text-2xl">
              {lang === 'fr' ? roomModel.headlineFr : roomModel.headlineEn}
            </h2>
            <p className="mt-2 max-w-4xl text-base leading-relaxed text-[#385063]">
              {lang === 'fr' ? roomModel.subBlurbFr : roomModel.subBlurbEn}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-[#B23844]/25 bg-[#fff8f8] p-4">
                <p className="text-sm font-bold text-[#8a232e]">
                  {t(lang, `In lowest pay (${roomModel.lowestBand.rangeLabel})`, `Au plus bas salaire (${roomModel.lowestBand.rangeLabel})`)}
                </p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums text-[#173044]">
                  {roomModel.lowestBand.groupCount}{' '}
                  <span className="text-base font-semibold text-[#4d6375]">
                    {t(lang, `in 100 (vs. ${roomModel.lowestBand.fairCount} expected)`, `sur 100 (c. ${roomModel.lowestBand.fairCount} attendus)`)}
                  </span>
                </p>
                <p className="mt-1.5 text-sm font-semibold text-[#8a232e]">
                  {lang === 'fr' ? roomModel.lowestBand.multiplierFr : roomModel.lowestBand.multiplierEn}
                  {showRawDiNumbers && ` · DI ${roomModel.lowestBand.di.toFixed(2)}`}
                </p>
              </div>

              <div className="rounded-xl border border-[#083c6b]/25 bg-[#f3f8fc] p-4">
                <p className="text-sm font-bold text-[#083c6b]">
                  {t(lang, `In top pay (${roomModel.highestBand.rangeLabel})`, `Au plus haut salaire (${roomModel.highestBand.rangeLabel})`)}
                </p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums text-[#173044]">
                  {roomModel.highestBand.groupCount}{' '}
                  <span className="text-base font-semibold text-[#4d6375]">
                    {t(lang, `in 100 (vs. ${roomModel.highestBand.fairCount} expected)`, `sur 100 (c. ${roomModel.highestBand.fairCount} attendus)`)}
                  </span>
                </p>
                <p className="mt-1.5 text-sm font-semibold text-[#083c6b]">
                  {lang === 'fr' ? roomModel.highestBand.multiplierFr : roomModel.highestBand.multiplierEn}
                  {showRawDiNumbers && ` · DI ${roomModel.highestBand.di.toFixed(2)}`}
                </p>
              </div>

              <div className="rounded-xl border border-[#2D6099]/20 bg-[#f7fafc] p-4">
                <p className="text-sm font-bold text-[#385063]">
                  {t(lang, `Typical (median) salary in ${selectedYear}`, `Salaire typique (médian) en ${selectedYear}`)}
                </p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums text-[#173044]">
                  {roomModel.groupMedian != null ? formatCurrency(roomModel.groupMedian, lang) : '—'}
                </p>
                <p className="mt-1.5 text-sm font-semibold text-[#385063]">
                  {roomModel.medianDiff != null && roomModel.allMedian != null
                    ? roomModel.medianDiff === 0
                      ? t(lang, 'Matches public service median', 'Égale la médiane publique')
                      : t(
                          lang,
                          `${formatCurrency(roomModel.medianDiff, lang, true)} vs. ${formatCurrency(roomModel.allMedian, lang)} public service`,
                          `${formatCurrency(roomModel.medianDiff, lang, true)} c. ${formatCurrency(roomModel.allMedian, lang)} fonction publique`
                        )
                    : ''}
                </p>
              </div>
            </div>

            {/* Side-by-Side 10×10 Pictogram Waffle Room */}
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Room A: Selected Group */}
              <div className="rounded-2xl border border-[#2D6099]/20 bg-[#f9fbfd] p-5 lg:col-span-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-bold text-[#173044]">
                    {t(
                      lang,
                      `100 ${roomModel.groupLabelEn}`,
                      `100 ${roomModel.groupLabelFr}`
                    )}
                  </h3>
                  <span className="text-sm font-semibold text-[#4d6375]">
                    {t(lang, '1 square = 1 person', '1 carré = 1 personne')}
                  </span>
                </div>
                <div
                  className="mt-4 grid grid-cols-10 gap-1.5"
                  aria-label={t(lang, '100-employee salary room for selected group', 'Salle de 100 employés pour le groupe sélectionné')}
                >
                  {roomModel.groupTiles.map((bandIdx, idx) => {
                    const tier = roomModel.tiers[bandIdx];
                    const dimmed = hoveredTierIndex !== null && hoveredTierIndex !== bandIdx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onMouseEnter={() => setHoveredTierIndex(bandIdx)}
                        onMouseLeave={() => setHoveredTierIndex(null)}
                        onFocus={() => setHoveredTierIndex(bandIdx)}
                        onBlur={() => setHoveredTierIndex(null)}
                        title={`${tier.rangeLabel}: ${tier.groupCount} in 100`}
                        className="aspect-square rounded-[5px] transition-opacity"
                        style={{
                          backgroundColor: tier.color,
                          opacity: dimmed ? 0.22 : 1,
                        }}
                        aria-label={`${tier.rangeLabel}`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Center Interactive Legend & Exact Tier Breakdown */}
              <div className="flex flex-col justify-center gap-2.5 lg:col-span-2">
                <p className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Pay Tiers (hover to spotlight)', 'Tranches salariales')}
                </p>
                {roomModel.tiers.map((tier) => {
                  const highlighted = hoveredTierIndex === tier.bandIndex;
                  return (
                    <button
                      key={tier.bandIndex}
                      type="button"
                      onMouseEnter={() => setHoveredTierIndex(tier.bandIndex)}
                      onMouseLeave={() => setHoveredTierIndex(null)}
                      className={`rounded-xl border p-2.5 text-left transition-all ${
                        highlighted
                          ? 'border-[#173044] bg-white shadow-sm'
                          : 'border-[#2D6099]/15 bg-[#f7fafc] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded"
                          style={{ backgroundColor: tier.color }}
                        />
                        <span className="text-sm font-bold text-[#173044]">{tier.rangeLabel}</span>
                      </div>
                      <p className="mt-1 text-sm tabular-nums text-[#385063]">
                        <strong className="text-[#173044]">{tier.groupCount}</strong> vs.{' '}
                        {tier.fairCount}
                        {tier.diffPeople !== 0 && (
                          <span
                            className={`ml-1.5 font-bold ${
                              tier.bandIndex === 0 && tier.diffPeople > 0
                                ? 'text-[#B23844]'
                                : tier.bandIndex === 4 && tier.diffPeople < 0
                                ? 'text-[#B23844]'
                                : 'text-[#2D6099]'
                            }`}
                          >
                            ({tier.diffPeople > 0 ? `+${tier.diffPeople}` : tier.diffPeople})
                          </span>
                        )}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Room B: All Public Service Benchmark */}
              <div className="rounded-2xl border border-[#2D6099]/20 bg-[#f9fbfd] p-5 lg:col-span-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-bold text-[#173044]">
                    {t(lang, '100 Typical Public Servants (Fair Share)', '100 fonctionnaires types (part équitable)')}
                  </h3>
                  <span className="text-sm font-semibold text-[#4d6375]">
                    {t(lang, 'Expected benchmark', 'Repère attendu')}
                  </span>
                </div>
                <div
                  className="mt-4 grid grid-cols-10 gap-1.5"
                  aria-label={t(lang, '100-employee fair share salary room', 'Salle de 100 employés — part équitable')}
                >
                  {roomModel.fairTiles.map((bandIdx, idx) => {
                    const tier = roomModel.tiers[bandIdx];
                    const dimmed = hoveredTierIndex !== null && hoveredTierIndex !== bandIdx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onMouseEnter={() => setHoveredTierIndex(bandIdx)}
                        onMouseLeave={() => setHoveredTierIndex(null)}
                        title={`${tier.rangeLabel}: ${tier.fairCount} in 100 expected`}
                        className="aspect-square rounded-[5px] transition-opacity"
                        style={{
                          backgroundColor: tier.color,
                          opacity: dimmed ? 0.22 : 1,
                        }}
                        aria-label={`${tier.rangeLabel}`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* All 5 Equity Groups Side-by-Side Pay Ladder */}
          <div className="rounded-2xl border border-[#2D6099]/20 bg-white p-6 shadow-sm">
            <h3 className="font-serif text-xl font-bold text-[#173044]">
              {t(
                lang,
                `All 5 Groups at a Glance (${selectedYear}): Crowded at the Bottom vs. Reaching the Top`,
                `Les 5 groupes en un coup d’œil (${selectedYear}) : concentration au bas c. accès au sommet`
              )}
            </h3>
            <p className="mt-1.5 text-base text-[#385063]">
              {t(
                lang,
                'Click any row to inspect that group’s 100-person room above. Red bars show extra people crowded into the lowest salary tier; blue bars show who reaches top pay.',
                'Cliquez sur une ligne pour voir la salle de 100 personnes de ce groupe ci-dessus. Le rouge montre la surreprésentation au bas de l’échelle; le bleu, l’accès au sommet.'
              )}
            </p>

            <div className="mt-5 space-y-3.5">
              {allGroupsLadder.map((row) => {
                const isSelected = selectedGroup === row.key;
                return (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => setSelectedGroup(row.key)}
                    className={`grid w-full grid-cols-1 items-center gap-4 rounded-xl border p-4 text-left transition-all md:grid-cols-12 ${
                      isSelected
                        ? 'border-[#083c6b] bg-[#f3f8fc] shadow-sm'
                        : 'border-[#2D6099]/15 bg-[#fafcfd] hover:border-[#2D6099]/50 hover:bg-white'
                    }`}
                  >
                    <div className="md:col-span-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full"
                          style={{ backgroundColor: row.color }}
                        />
                        <span className="text-base font-bold text-[#173044]">
                          {lang === 'fr' ? row.fr : row.en}
                        </span>
                      </div>
                      <p className="mt-1 text-sm tabular-nums text-[#4d6375]">
                        {t(lang, 'Median:', 'Médiane :')} {formatCurrency(row.median, lang)}{' '}
                        <span className={row.medianDiff < -1000 ? 'font-bold text-[#B23844]' : ''}>
                          ({formatCurrency(row.medianDiff, lang, true)})
                        </span>
                      </p>
                    </div>

                    {/* Lowest Pay Bar */}
                    <div className="md:col-span-4">
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="font-semibold text-[#385063]">
                          {t(lang, 'Lowest pay tier', 'Salaire le plus bas')}
                        </span>
                        <span className="font-bold tabular-nums text-[#173044]">
                          {Math.round(row.lowPct)}/100{' '}
                          <span className="font-semibold text-[#8a232e]">
                            · {formatPlainMultiplier(row.lowDi, lang)}
                          </span>
                          {showRawDiNumbers && ` (DI ${row.lowDi.toFixed(2)})`}
                        </span>
                      </div>
                      <div className="mt-1.5 h-3.5 w-full overflow-hidden rounded-full bg-[#e9eff4]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, (row.lowPct / 34) * 100)}%`,
                            backgroundColor: row.lowDi > 1.05 ? '#B23844' : '#7b93a8',
                          }}
                        />
                      </div>
                    </div>

                    {/* Top Pay Bar */}
                    <div className="md:col-span-5">
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="font-semibold text-[#385063]">
                          {t(lang, 'Top pay tier', 'Salaire le plus élevé')}
                        </span>
                        <span className="font-bold tabular-nums text-[#173044]">
                          {Math.round(row.topPct)}/100{' '}
                          <span
                            className={`font-semibold ${
                              row.topDi < 0.95 ? 'text-[#B23844]' : 'text-[#083c6b]'
                            }`}
                          >
                            · {formatPlainMultiplier(row.topDi, lang)}
                          </span>
                          {showRawDiNumbers && ` (DI ${row.topDi.toFixed(2)})`}
                        </span>
                      </div>
                      <div className="mt-1.5 h-3.5 w-full overflow-hidden rounded-full bg-[#e9eff4]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, (row.topPct / 30) * 100)}%`,
                            backgroundColor: row.topDi < 0.95 ? '#c46a4a' : '#083c6b',
                          }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: 8 FEDERAL DATASETS CONNECTED — PARALLEL COORDINATES RIBBONS    */}
      {/* ===================================================================== */}
      {activeTab === 'connected' && (
        <section className="space-y-6" data-testid="di-parallel-ribbons">
          <div className="rounded-2xl border border-[#2D6099]/20 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-3xl">
                <h2 className="font-serif text-xl font-bold text-[#173044] sm:text-2xl">
                  {t(
                    lang,
                    'How 8 Independent Federal Datasets Reinforce Each Other',
                    'Comment 8 jeux de données fédéraux indépendants se renforcent mutuellement'
                  )}
                </h2>
                <p className="mt-2 text-base leading-relaxed text-[#385063]">
                  {t(
                    lang,
                    'Each vertical line is a separate public-service-wide dataset—from Treasury Board pay and executives to PSES workplace surveys. Higher on the chart means a steeper barrier. Click any group to trace its full path.',
                    'Chaque ligne verticale représente un jeu de données fédéral distinct — des salaires et cadres du SCT aux résultats du SAFF. Plus une courbe monte, plus l’obstacle est prononcé. Cliquez sur un groupe pour suivre son parcours.'
                  )}
                </p>
              </div>
            </div>

            {/* Group spotlight selector */}
            <div className="mt-5 flex flex-wrap gap-2.5">
              {eightDatasetModel.profiles.map((profile) => {
                const active = spotlightGroup === profile.key;
                return (
                  <button
                    key={profile.key}
                    type="button"
                    onClick={() => setSpotlightGroup(profile.key)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition-all ${
                      active
                        ? 'text-white shadow-sm'
                        : 'border-[#2D6099]/20 bg-[#f7fafc] text-[#173044] hover:border-[#2D6099]'
                    }`}
                    style={
                      active
                        ? { backgroundColor: profile.color, borderColor: profile.color }
                        : undefined
                    }
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: active ? '#ffffff' : profile.color }}
                    />
                    {lang === 'fr' ? profile.labelFr : profile.labelEn}
                  </button>
                );
              })}
            </div>

            {/* Plain-language summary banner for spotlighted group */}
            <div
              className="mt-5 rounded-xl border p-4 sm:p-5"
              style={{
                borderColor: `${activeRibbonProfile.color}40`,
                backgroundColor: `${activeRibbonProfile.color}0D`,
              }}
            >
              <p className="text-base font-bold text-[#173044]">
                {lang === 'fr' ? activeRibbonProfile.labelFr : activeRibbonProfile.labelEn}:{' '}
                <span className="font-normal text-[#253c4f]">
                  {lang === 'fr' ? activeRibbonProfile.summaryFr : activeRibbonProfile.summaryEn}
                </span>
              </p>
            </div>

            {/* NEW VISUAL: 8-Dataset Parallel Coordinates Barrier Ribbon Chart (SVG) */}
            <div className="mt-5 overflow-x-auto rounded-xl border border-[#2D6099]/15 bg-[#fbfdff] p-3">
              <svg
                viewBox={`0 0 ${parallelW} ${parallelH}`}
                className="h-auto min-w-[780px] w-full"
                role="img"
                aria-label={t(
                  lang,
                  'Parallel coordinates barrier ribbon chart connecting 8 federal datasets across 5 equity groups',
                  'Graphique en rubans reliant 8 jeux de données fédéraux pour 5 groupes d’équité'
                )}
              >
                {/* Horizontal guide bands */}
                <rect
                  x={pPadX - 18}
                  y={pPadTop}
                  width={pPlotW + 36}
                  height={pPlotH * 0.35}
                  fill="#B23844"
                  opacity={0.05}
                  rx={6}
                />
                <text
                  x={pPadX - 12}
                  y={pPadTop + 18}
                  fill="#8a232e"
                  fontSize="12.5"
                  fontWeight="700"
                >
                  {t(lang, '▲ Higher barrier', '▲ Obstacle plus élevé')}
                </text>
                <text
                  x={pPadX - 12}
                  y={pPadTop + pPlotH - 8}
                  fill="#2D6099"
                  fontSize="12.5"
                  fontWeight="700"
                >
                  {t(lang, '▼ Lower barrier / Near benchmark', '▼ Obstacle moindre / Près de la moyenne')}
                </text>

                {/* Vertical axes */}
                {eightDatasetModel.axes.map((axis, idx) => {
                  const x = axisX(idx);
                  return (
                    <g key={axis.id}>
                      <line
                        x1={x}
                        y1={pPadTop}
                        x2={x}
                        y2={pPadTop + pPlotH}
                        stroke="#c4d3e0"
                        strokeWidth={1.75}
                        strokeDasharray="4 4"
                      />
                      <text
                        x={x}
                        y={28}
                        textAnchor="middle"
                        fill="#173044"
                        fontSize="13.5"
                        fontWeight="700"
                      >
                        {lang === 'fr' ? axis.shortFr : axis.shortEn}
                      </text>
                      <text
                        x={x}
                        y={46}
                        textAnchor="middle"
                        fill="#546a7d"
                        fontSize="11.5"
                        fontWeight="600"
                      >
                        {lang === 'fr' ? axis.benchmarkFormattedFr : axis.benchmarkFormattedEn}
                      </text>
                    </g>
                  );
                })}

                {/* Background (non-selected) group ribbons */}
                {eightDatasetModel.profiles
                  .filter((p) => p.key !== spotlightGroup)
                  .map((profile) => {
                    const scores = eightDatasetModel.axes.map(
                      (ax) => profile.values[ax.id]?.score ?? 50
                    );
                    return (
                      <g
                        key={profile.key}
                        className="cursor-pointer"
                        onClick={() => setSpotlightGroup(profile.key)}
                      >
                        <path
                          d={buildSmoothRibbonPath(scores)}
                          fill="none"
                          stroke={profile.color}
                          strokeWidth={3}
                          opacity={0.28}
                        />
                        {scores.map((sc, idx) => (
                          <circle
                            key={idx}
                            cx={axisX(idx)}
                            cy={scoreY(sc)}
                            r={4.5}
                            fill={profile.color}
                            opacity={0.38}
                          />
                        ))}
                      </g>
                    );
                  })}

                {/* Active spotlight group ribbon on top */}
                {(() => {
                  const scores = eightDatasetModel.axes.map(
                    (ax) => activeRibbonProfile.values[ax.id]?.score ?? 50
                  );
                  return (
                    <g>
                      <path
                        d={buildSmoothRibbonPath(scores)}
                        fill="none"
                        stroke={activeRibbonProfile.color}
                        strokeWidth={6}
                        strokeLinecap="round"
                        opacity={0.95}
                      />
                      {eightDatasetModel.axes.map((ax, idx) => {
                        const val = activeRibbonProfile.values[ax.id];
                        const cx = axisX(idx);
                        const cy = scoreY(val.score);
                        return (
                          <g key={ax.id}>
                            <circle
                              cx={cx}
                              cy={cy}
                              r={8}
                              fill="#ffffff"
                              stroke={activeRibbonProfile.color}
                              strokeWidth={3.5}
                            />
                            <rect
                              x={cx - 42}
                              y={pPadTop + pPlotH + 14}
                              width={84}
                              height={28}
                              rx={7}
                              fill={activeRibbonProfile.color}
                              opacity={0.12}
                            />
                            <text
                              x={cx}
                              y={pPadTop + pPlotH + 33}
                              textAnchor="middle"
                              fill="#173044"
                              fontSize="13"
                              fontWeight="800"
                            >
                              {val.raw !== null && ax.id === 'low_pay'
                                ? `${val.raw}%`
                                : ax.id === 'top_pay_gap'
                                ? val.formattedEn.split(' ')[0]
                                : ax.id === 'exec_gap'
                                ? val.formattedEn.split(' ')[0]
                                : ax.id === 'hire_to_exec'
                                ? `${val.raw}%`
                                : `${val.raw}%`}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  );
                })()}
              </svg>
            </div>

            {/* 8 Plain-Language Connected Dataset Cards */}
            <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
              {eightDatasetModel.axes.map((ax) => {
                const entry = activeRibbonProfile.values[ax.id];
                return (
                  <div
                    key={ax.id}
                    className="rounded-xl border border-[#2D6099]/18 bg-[#f9fbfd] p-4"
                  >
                    <p className="text-sm font-bold text-[#083c6b]">
                      {lang === 'fr' ? ax.fullFr : ax.fullEn}
                    </p>
                    <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#173044]">
                      {lang === 'fr' ? entry.formattedFr : entry.formattedEn}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#385063]">
                      {lang === 'fr' ? entry.vsBenchmarkFr : entry.vsBenchmarkEn}
                    </p>
                    <p className="mt-2 text-sm text-[#546a7d]">
                      {lang === 'fr' ? ax.sourceFr : ax.sourceEn}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4 Additional Aligned Federal Datasets (Accommodations, SNPS Hiring Bias, Silence, FSWEP) */}
          <div className="rounded-2xl border border-[#2D6099]/20 bg-white p-6 shadow-sm">
            <h3 className="font-serif text-xl font-bold text-[#173044]">
              {t(
                lang,
                'More Federal Datasets Pointing to the Same Barriers',
                'D’autres jeux de données fédéraux pointant vers les mêmes obstacles'
              )}
            </h3>
            <p className="mt-1.5 text-base text-[#385063]">
              {t(
                lang,
                'Even when surveys measure different angles—like hiring interviews, accommodations, or student recruitment—the exact same pattern shows up.',
                'Même lorsque les sondages mesurent des angles différents — entrevues d’embauche, mesures d’adaptation ou recrutement étudiant — le même schéma ressort.'
              )}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {eightDatasetModel.supportingContextCards.map((card) => (
                <div
                  key={card.id}
                  className="rounded-xl border border-[#2D6099]/18 bg-[#f7fafc] p-5"
                >
                  <p className="text-base font-bold text-[#173044]">
                    {lang === 'fr' ? card.titleFr : card.titleEn}
                  </p>
                  <p className="mt-1.5 text-base font-extrabold text-[#083c6b]">
                    {lang === 'fr' ? card.metricFr : card.metricEn}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-[#385063]">
                    {lang === 'fr' ? card.detailFr : card.detailEn}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-[#5c7285]">
                    {lang === 'fr' ? card.sourceFr : card.sourceEn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: 11 RACIALIZED COMMUNITIES ACROSS 4 FEDERAL DATASETS            */}
      {/* ===================================================================== */}
      {activeTab === 'communities' && (
        <section className="space-y-6" data-testid="di-community-studio">
          <div className="rounded-2xl border border-[#2D6099]/20 bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl font-bold text-[#173044] sm:text-2xl">
              {t(
                lang,
                '11 Communities Across 4 Federal Sources: Pay, Executives, Promotions & Workplace Bias',
                '11 communautés sur 4 sources fédérales : salaire, cadres, promotions et biais au travail'
              )}
            </h2>
            <p className="mt-2 text-base leading-relaxed text-[#385063]">
              {t(
                lang,
                'Lumping all racialized employees together hides huge gaps. Choose a comparison below to see how pay links with executive access, 15-year promotion rates, and workplace experiences for each community.',
                'Regrouper tous les employés racisés masque des écarts majeurs. Choisissez une comparaison ci-dessous pour voir comment le salaire se relie aux postes de cadres, aux promotions sur 15 ans et aux expériences au travail.'
              )}
            </p>

            {/* 4 Plain-English Lens Buttons */}
            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
              {(['exec', 'promotions', 'discrimination', 'racism_safe'] as CommunityLensId[]).map(
                (lensId) => {
                  const lens = communityStudio.lenses[lensId];
                  const active = communityLens === lensId;
                  return (
                    <button
                      key={lensId}
                      type="button"
                      onClick={() => setCommunityLens(lensId)}
                      className={`rounded-xl border px-4 py-3 text-left text-sm font-bold transition-all ${
                        active
                          ? 'border-[#083c6b] bg-[#083c6b] text-white shadow-sm'
                          : 'border-[#2D6099]/20 bg-[#f7fafc] text-[#173044] hover:border-[#2D6099]'
                      }`}
                    >
                      {lang === 'fr' ? lens.titleFr : lens.titleEn}
                    </button>
                  );
                }
              )}
            </div>

            {/* Plain-Language Pattern Blurb (ZERO Spearman / Pearson jargon) */}
            <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#2D6099]/20 bg-[#f3f8fc] p-5 md:flex-row md:items-center md:justify-between">
              <div className="max-w-3xl">
                <span className="inline-block rounded-lg bg-[#083c6b] px-3 py-1 text-sm font-bold text-white">
                  {lang === 'fr' ? activeLens.strengthTagFr : activeLens.strengthTagEn}
                </span>
                <p className="mt-2.5 text-base leading-relaxed text-[#173044]">
                  {lang === 'fr' ? activeLens.plainBlurbFr : activeLens.plainBlurbEn}
                </p>
              </div>
              <div className="shrink-0 text-sm font-semibold text-[#4d6375] md:text-right">
                <p>{lang === 'fr' ? activeLens.sourceFr : activeLens.sourceEn}</p>
                <p className="mt-1">
                  {t(
                    lang,
                    `${activeLens.matchedCount} matched communities · Bubble size = staff count`,
                    `${activeLens.matchedCount} communautés · Taille des bulles = effectif`
                  )}
                </p>
              </div>
            </div>

            {/* Interactive Bubble Chart + Selected Community 4-Source Spotlight */}
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="overflow-x-auto rounded-xl border border-[#2D6099]/15 bg-[#fbfdff] p-3 lg:col-span-7">
                <svg
                  viewBox={`0 0 ${bubW} ${bubH}`}
                  className="h-auto w-full min-w-[520px]"
                  role="img"
                  aria-label={lang === 'fr' ? activeLens.titleFr : activeLens.titleEn}
                >
                  {/* Reference line for All-CPA $100K+ average (41.5%) */}
                  <line
                    x1={bx(communityStudio.allCpaOver100kPct)}
                    y1={bPadT}
                    x2={bx(communityStudio.allCpaOver100kPct)}
                    y2={bPadT + bPlotH}
                    stroke="#2D6099"
                    strokeDasharray="5 5"
                    strokeWidth={1.5}
                    opacity={0.7}
                  />
                  <text
                    x={bx(communityStudio.allCpaOver100kPct) + 6}
                    y={bPadT + 14}
                    fill="#083c6b"
                    fontSize="12"
                    fontWeight="700"
                  >
                    {t(lang, `All CPA avg (${communityStudio.allCpaOver100kPct}%)`, `Moy. APC (${communityStudio.allCpaOver100kPct} %)`)}
                  </text>

                  {/* Horizontal reference line for fair share (1.0× EX or 0 pp promotion gap) */}
                  {(communityLens === 'exec' || communityLens === 'promotions') && (
                    <g>
                      <line
                        x1={bPadL}
                        y1={by(communityLens === 'exec' ? 1.0 : 0)}
                        x2={bPadL + bPlotW}
                        y2={by(communityLens === 'exec' ? 1.0 : 0)}
                        stroke="#8a232e"
                        strokeDasharray="4 4"
                        strokeWidth={1.5}
                        opacity={0.55}
                      />
                      <text
                        x={bPadL + 8}
                        y={by(communityLens === 'exec' ? 1.0 : 0) - 7}
                        fill="#8a232e"
                        fontSize="12"
                        fontWeight="700"
                      >
                        {communityLens === 'exec'
                          ? t(lang, 'Fair share of executives (1.0×)', 'Part équitable de cadres (1,0×)')
                          : t(lang, 'Equal promotion rate (0 pts)', 'Taux de promotion égal (0 pt)')}
                      </text>
                    </g>
                  )}

                  {/* X & Y Axes */}
                  <line
                    x1={bPadL}
                    y1={bPadT + bPlotH}
                    x2={bPadL + bPlotW}
                    y2={bPadT + bPlotH}
                    stroke="#9eb3c4"
                    strokeWidth={1.5}
                  />
                  <line
                    x1={bPadL}
                    y1={bPadT}
                    x2={bPadL}
                    y2={bPadT + bPlotH}
                    stroke="#9eb3c4"
                    strokeWidth={1.5}
                  />

                  {/* X ticks */}
                  {[20, 30, 40, 50].map((tick) => (
                    <g key={tick}>
                      <line
                        x1={bx(tick)}
                        y1={bPadT + bPlotH}
                        x2={bx(tick)}
                        y2={bPadT + bPlotH + 6}
                        stroke="#7b93a8"
                      />
                      <text
                        x={bx(tick)}
                        y={bPadT + bPlotH + 22}
                        textAnchor="middle"
                        fill="#385063"
                        fontSize="12.5"
                        fontWeight="600"
                      >
                        {tick}%
                      </text>
                    </g>
                  ))}
                  <text
                    x={bPadL + bPlotW / 2}
                    y={bubH - 12}
                    textAnchor="middle"
                    fill="#173044"
                    fontSize="13.5"
                    fontWeight="700"
                  >
                    {t(lang, 'Share earning $100,000+ (TBS 2025)', 'Part gagnant 100 000 $+ (SCT 2025)')}
                  </text>

                  {/* Y ticks */}
                  {[0, 0.33, 0.67, 1].map((frac, idx) => {
                    const val = yMinB + frac * (yMaxB - yMinB);
                    const yPos = by(val);
                    const label =
                      communityLens === 'exec'
                        ? `${val.toFixed(1)}×`
                        : communityLens === 'promotions'
                        ? `${val > 0 ? '+' : ''}${Math.round(val)}`
                        : `${Math.round(val)}%`;
                    return (
                      <g key={idx}>
                        <line
                          x1={bPadL - 6}
                          y1={yPos}
                          x2={bPadL}
                          y2={yPos}
                          stroke="#7b93a8"
                        />
                        <text
                          x={bPadL - 10}
                          y={yPos + 4}
                          textAnchor="end"
                          fill="#385063"
                          fontSize="12.5"
                          fontWeight="600"
                        >
                          {label}
                        </text>
                      </g>
                    );
                  })}

                  {/* Community Bubbles */}
                  {activeLens.points.map((pt) => {
                    const cx = bx(pt.x);
                    const cy = by(pt.y);
                    const r = bubbleRadius(pt.size);
                    const selected = selectedCommunity.id === pt.record.id;
                    const isDisadvantaged =
                      pt.x < communityStudio.allCpaOver100kPct - 5;
                    const fill = selected
                      ? '#083c6b'
                      : isDisadvantaged
                      ? '#B23844'
                      : '#2D6099';
                    const off = bubbleLabelOffset(pt.record.id);
                    const labelY = off.dy >= 0 ? cy + r + off.dy - 6 : cy - r + off.dy;
                    return (
                      <g
                        key={pt.record.id}
                        className="cursor-pointer"
                        onClick={() => setSelectedCommunityId(pt.record.id)}
                      >
                        <circle
                          cx={cx}
                          cy={cy}
                          r={r}
                          fill={fill}
                          fillOpacity={selected ? 0.92 : 0.72}
                          stroke={selected ? '#173044' : '#ffffff'}
                          strokeWidth={selected ? 3 : 1.75}
                        />
                        <text
                          x={cx + off.dx}
                          y={labelY}
                          textAnchor={off.anchor}
                          fill="#173044"
                          fontSize={selected ? '13.5' : '12.5'}
                          fontWeight={selected ? '800' : '700'}
                        >
                          {lang === 'fr' ? pt.record.labelFr : pt.record.labelEn}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Balanced Ranked Comparison Strip directly below the bubble plot */}
                <div className="mt-4 border-t border-[#2D6099]/15 pt-4 px-2">
                  <p className="text-sm font-bold text-[#173044]">
                    {t(
                      lang,
                      'Quick Rank: % Earning $100K+ (click any bar to spotlight)',
                      'Classement rapide : % gagnant 100 k$+ (cliquer une barre)'
                    )}
                  </p>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {[...communityStudio.communities]
                      .sort((a, b) => (a.over100kPct ?? 0) - (b.over100kPct ?? 0))
                      .map((c) => {
                        const pct = c.over100kPct ?? 0;
                        const active = selectedCommunity.id === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedCommunityId(c.id)}
                            className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                              active
                                ? 'border-[#083c6b] bg-[#edf5fc]'
                                : 'border-[#2D6099]/12 bg-white hover:border-[#2D6099]/40'
                            }`}
                          >
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-bold text-[#173044] truncate">
                                {lang === 'fr' ? c.labelFr : c.labelEn}
                              </span>
                              <span className="font-extrabold tabular-nums text-[#173044]">
                                {pct}%
                              </span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#e6eef4]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, (pct / 50) * 100)}%`,
                                  backgroundColor:
                                    pct < communityStudio.allCpaOver100kPct - 5
                                      ? '#B23844'
                                      : '#2D6099',
                                }}
                              />
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>

              {/* Right Panel: Selected Community All-4-Datasets Card */}
              <div className="flex flex-col justify-between rounded-2xl border border-[#083c6b]/20 bg-[#f7fafc] p-5 lg:col-span-5">
                <div>
                  <p className="text-sm font-bold uppercase tracking-wider text-[#2D6099]">
                    {t(lang, 'Community Spotlight (click any bubble)', 'Pleins feux sur la communauté')}
                  </p>
                  <h3 className="mt-1 font-serif text-2xl font-bold text-[#173044]">
                    {lang === 'fr' ? selectedCommunity.labelFr : selectedCommunity.labelEn}
                  </h3>
                  <p className="mt-1 text-sm font-semibold text-[#4d6375]">
                    {formatInt(selectedCommunity.workforceCount, lang)}{' '}
                    {t(lang, 'federal employees', 'fonctionnaires fédéraux')} (
                    {selectedCommunity.workforceShare}% {t(lang, 'of CPA', 'de l’APC')})
                  </p>

                  <div className="mt-4 space-y-3">
                    <div className="rounded-xl border border-[#2D6099]/15 bg-white p-3.5">
                      <p className="text-sm font-semibold text-[#4d6375]">
                        1. {t(lang, 'Top Pay ($100K+, TBS 2025)', 'Hauts salaires (100 k$+, SCT 2025)')}
                      </p>
                      <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#173044]">
                        {selectedCommunity.over100kPct != null
                          ? `${selectedCommunity.over100kPct}%`
                          : '—'}{' '}
                        <span className="text-sm font-semibold text-[#4d6375]">
                          {t(lang, `vs. ${communityStudio.allCpaOver100kPct}% public service`, `c. ${communityStudio.allCpaOver100kPct} % moy.`)}
                        </span>
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#2D6099]/15 bg-white p-3.5">
                      <p className="text-sm font-semibold text-[#4d6375]">
                        2. {t(lang, 'Executive Access (TBS 2025)', 'Accès aux postes EX (SCT 2025)')}
                      </p>
                      <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#173044]">
                        {selectedCommunity.execRatio.toFixed(2)}×{' '}
                        <span className="text-sm font-semibold text-[#4d6375]">
                          ({formatInt(selectedCommunity.execCount, lang)} {t(lang, 'executives', 'cadres')} ·{' '}
                          {formatPlainMultiplier(selectedCommunity.execRatio, lang)})
                        </span>
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#2D6099]/15 bg-white p-3.5">
                      <p className="text-sm font-semibold text-[#4d6375]">
                        3. {t(lang, '15-Year Promotion Gap (PSC)', 'Écart de promotion 15 ans (CFP)')}
                      </p>
                      <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#173044]">
                        {selectedCommunity.promoGapEarly != null
                          ? `${selectedCommunity.promoGapEarly > 0 ? '+' : ''}${selectedCommunity.promoGapEarly} pts`
                          : '—'}{' '}
                        <span className="text-sm font-semibold text-[#4d6375]">
                          {selectedCommunity.promoGapRecent != null
                            ? t(
                                lang,
                                `(2005–18) · ${selectedCommunity.promoGapRecent > 0 ? '+' : ''}${selectedCommunity.promoGapRecent} pts (2010–23)`,
                                `(2005–18) · ${selectedCommunity.promoGapRecent > 0 ? '+' : ''}${selectedCommunity.promoGapRecent} pts (2010–23)`
                              )
                            : ''}
                        </span>
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#2D6099]/15 bg-white p-3.5">
                      <p className="text-sm font-semibold text-[#4d6375]">
                        4. {t(lang, 'Workplace Experience (PSES 2024)', 'Expérience au travail (SAFF 2024)')}
                      </p>
                      <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#173044]">
                        {selectedCommunity.psesDiscrimination != null
                          ? `${selectedCommunity.psesDiscrimination}% ${t(lang, 'discrimination', 'discrimination')}`
                          : t(lang, 'Not separately reported in PSES', 'Non ventilé dans le SAFF')}
                      </p>
                      {selectedCommunity.psesRacismSafe != null && (
                        <p className="mt-0.5 text-sm font-semibold text-[#385063]">
                          {selectedCommunity.psesRacismSafe}%{' '}
                          {t(lang, 'feel safe discussing racism (vs. 78% White)', 'se sentent à l’aise de parler de racisme (c. 78 % Blancs)')}
                        </p>
                      )}
                      {selectedCommunity.psesMatchNoteEn && (
                        <p className="mt-1 text-sm text-[#5c7285]">
                          {lang === 'fr'
                            ? selectedCommunity.psesMatchNoteFr
                            : selectedCommunity.psesMatchNoteEn}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick selector chips for all 11 communities */}
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#2D6099]/15 pt-3">
                  {communityStudio.communities.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCommunityId(c.id)}
                      className={`rounded-lg px-2.5 py-1 text-sm font-semibold transition-colors ${
                        selectedCommunity.id === c.id
                          ? 'bg-[#083c6b] text-white'
                          : 'bg-white text-[#385063] hover:bg-[#e8f1f8]'
                      }`}
                    >
                      {lang === 'fr' ? c.labelFr : c.labelEn}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: 2017–2025 SYNCHRONIZED 3-TRACK MULTI-DATASET TIMELINE          */}
      {/* ===================================================================== */}
      {activeTab === 'timeline' && (
        <section className="space-y-6" data-testid="di-timeline-linkage">
          <div className="rounded-2xl border border-[#2D6099]/20 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-3xl">
                <h2 className="font-serif text-xl font-bold text-[#173044] sm:text-2xl">
                  {lang === 'fr' ? timelineModel.headlineFr : timelineModel.headlineEn}
                </h2>
                <p className="mt-2 text-base leading-relaxed text-[#385063]">
                  {lang === 'fr' ? timelineModel.blurbFr : timelineModel.blurbEn}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {TIMELINE_GROUPS.map((g) => {
                  const active = timelineGroup === g.key;
                  return (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setTimelineGroup(g.key)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold transition-all ${
                        active
                          ? 'text-white shadow-sm'
                          : 'border-[#2D6099]/20 bg-[#f7fafc] text-[#173044] hover:border-[#2D6099]'
                      }`}
                      style={
                        active ? { backgroundColor: g.color, borderColor: g.color } : undefined
                      }
                    >
                      {lang === 'fr' ? g.fr : g.en}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Synchronized 3-Track Multi-Dataset Visual */}
            <div className="mt-6 space-y-5 overflow-x-auto">
              {/* Track 1: Workforce & PSC Hiring */}
              <div className="min-w-[680px] rounded-xl border border-[#2D6099]/15 bg-[#fbfdff] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-base font-bold text-[#173044]">
                    {t(
                      lang,
                      'Track 1 · Front Door: Workforce Share (TBS) & External Hiring (PSC)',
                      'Volet 1 · Porte d’entrée : part de l’effectif (SCT) et embauche externe (CFP)'
                    )}
                  </p>
                  <p className="text-sm font-semibold text-[#4d6375]">
                    {timelineModel.hasWorkforceSeries
                      ? t(lang, 'Solid = Workforce share (%) · Dashed = PSC external appointments (%)', 'Ligne pleine = Effectif (%) · Pointillé = Nominations CFP (%)')
                      : t(lang, 'Annual TBS workforce share published for Black employees starting 2025 (5.1%)', 'Part annuelle SCT publiée pour les employés noirs à compter de 2025 (5,1 %)')}
                  </p>
                </div>

                <svg viewBox={`0 0 ${tlW} 150`} className="mt-2 h-auto w-full">
                  {(() => {
                    const vals = timelineModel.points
                      .flatMap((p) => [p.workforceSharePct, p.pscHiringSharePct])
                      .filter((v): v is number => v !== null);
                    const minV = vals.length ? Math.max(0, Math.floor(Math.min(...vals) - 2)) : 0;
                    const maxV = vals.length ? Math.ceil(Math.max(...vals) + 2) : 10;
                    const yOf = (v: number) => 22 + ((maxV - v) / Math.max(1, maxV - minV)) * 92;

                    const wfPts = timelineModel.points
                      .map((p, i) => (p.workforceSharePct !== null ? { x: tx(i), y: yOf(p.workforceSharePct), v: p.workforceSharePct, yr: p.year } : null))
                      .filter((p): p is NonNullable<typeof p> => p !== null);
                    const pscPts = timelineModel.points
                      .map((p, i) => (p.pscHiringSharePct !== null ? { x: tx(i), y: yOf(p.pscHiringSharePct), v: p.pscHiringSharePct, yr: p.year } : null))
                      .filter((p): p is NonNullable<typeof p> => p !== null);

                    return (
                      <>
                        {tlYears.map((yr, i) => (
                          <g key={yr}>
                            <line x1={tx(i)} y1={16} x2={tx(i)} y2={122} stroke="#e3ecf3" />
                            <text x={tx(i)} y={142} textAnchor="middle" fill="#4d6375" fontSize="12.5" fontWeight="700">
                              {yr}
                            </text>
                          </g>
                        ))}
                        {wfPts.length >= 2 && (
                          <polyline
                            fill="none"
                            stroke={timelineModel.color}
                            strokeWidth={3.5}
                            points={wfPts.map((p) => `${p.x},${p.y}`).join(' ')}
                          />
                        )}
                        {pscPts.length >= 2 && (
                          <polyline
                            fill="none"
                            stroke="#173044"
                            strokeWidth={2.5}
                            strokeDasharray="6 4"
                            points={pscPts.map((p) => `${p.x},${p.y}`).join(' ')}
                          />
                        )}
                        {wfPts.map((p) => (
                          <g key={p.yr}>
                            <circle cx={p.x} cy={p.y} r={5.5} fill={timelineModel.color} stroke="#fff" strokeWidth={2} />
                            <text x={p.x} y={p.y + 19} textAnchor="middle" fill="#083c6b" fontSize="12.5" fontWeight="700">
                              {p.v}%
                            </text>
                          </g>
                        ))}
                        {pscPts.map((p, idx) => (
                          <g key={`psc-${p.yr}`}>
                            <circle cx={p.x} cy={p.y} r={4.5} fill="#173044" />
                            {(idx === 0 || idx === pscPts.length - 1 || idx === Math.floor(pscPts.length / 2)) && (
                              <text x={p.x} y={p.y - 9} textAnchor="middle" fill="#173044" fontSize="12" fontWeight="700">
                                {p.v}%
                              </text>
                            )}
                          </g>
                        ))}
                      </>
                    );
                  })()}
                </svg>
              </div>

              {/* Track 2: Top-Pay Fair Share */}
              <div className="min-w-[680px] rounded-xl border border-[#2D6099]/15 bg-[#fbfdff] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-base font-bold text-[#173044]">
                    {t(
                      lang,
                      'Track 2 · Top of the Ladder: Top-Pay Fair Share (1.00× = Fair Share)',
                      'Volet 2 · Haut de l’échelle : accès aux hauts salaires (1,00× = part équitable)'
                    )}
                  </p>
                  <p className="text-sm font-semibold text-[#8a232e]">
                    {t(lang, 'Below dashed line = underrepresented in top 20% pay', 'Sous la ligne pointillée = sous-représenté dans le top 20 %')}
                  </p>
                </div>

                <svg viewBox={`0 0 ${tlW} 150`} className="mt-2 h-auto w-full">
                  {(() => {
                    const yOf = (di: number) => 20 + ((1.15 - di) / (1.15 - 0.5)) * 96;
                    const fairY = yOf(1.0);
                    const pts = timelineModel.points
                      .map((p, i) => (p.topPayDi !== null ? { x: tx(i), y: yOf(p.topPayDi), v: p.topPayDi, yr: p.year } : null))
                      .filter((p): p is NonNullable<typeof p> => p !== null);

                    return (
                      <>
                        <line x1={tlPadL} y1={fairY} x2={tlPadL + tlPlotW} y2={fairY} stroke="#083c6b" strokeDasharray="5 4" strokeWidth={1.75} />
                        <text x={tlPadL - 8} y={fairY + 4} textAnchor="end" fill="#083c6b" fontSize="12" fontWeight="700">
                          1.00×
                        </text>
                        {tlYears.map((yr, i) => (
                          <g key={yr}>
                            <line x1={tx(i)} y1={16} x2={tx(i)} y2={122} stroke="#e3ecf3" />
                            <text x={tx(i)} y={142} textAnchor="middle" fill="#4d6375" fontSize="12.5" fontWeight="700">
                              {yr}
                            </text>
                          </g>
                        ))}
                        <polyline
                          fill="none"
                          stroke="#B23844"
                          strokeWidth={3.5}
                          points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
                        />
                        {pts.map((p) => (
                          <g key={p.yr}>
                            <circle cx={p.x} cy={p.y} r={5.5} fill="#B23844" stroke="#fff" strokeWidth={2} />
                            <text x={p.x} y={p.y + 18} textAnchor="middle" fill="#173044" fontSize="12.5" fontWeight="700">
                              {p.v.toFixed(2)}×
                            </text>
                          </g>
                        ))}
                      </>
                    );
                  })()}
                </svg>
              </div>

              {/* Track 3: Median Annual Pay Gap ($) */}
              <div className="min-w-[680px] rounded-xl border border-[#2D6099]/15 bg-[#fbfdff] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-base font-bold text-[#173044]">
                    {t(
                      lang,
                      'Track 3 · Pocketbook Impact: Annual Median Salary Gap vs. All Public Servants',
                      'Volet 3 · Impact financier : écart de salaire médian annuel c. l’ensemble de l’APC'
                    )}
                  </p>
                  <p className="text-sm font-semibold text-[#4d6375]">
                    {t(lang, 'Annual dollars behind public service median', 'Dollars annuels sous la médiane de la fonction publique')}
                  </p>
                </div>

                <svg viewBox={`0 0 ${tlW} 165`} className="mt-2 h-auto w-full">
                  {(() => {
                    const maxGap = Math.max(
                      4000,
                      ...timelineModel.points.map((p) => Math.abs(p.medianDollarGap))
                    );
                    const zeroY = 24;
                    const barHeight = (gap: number) => (Math.abs(gap) / maxGap) * 92;

                    return (
                      <>
                        <line x1={tlPadL} y1={zeroY} x2={tlPadL + tlPlotW} y2={zeroY} stroke="#173044" strokeWidth={1.5} />
                        <text x={tlPadL - 10} y={zeroY + 4} textAnchor="end" fill="#173044" fontSize="12" fontWeight="700">
                          $0
                        </text>
                        {timelineModel.points.map((p, i) => {
                          const h = barHeight(p.medianDollarGap);
                          const x = tx(i);
                          return (
                            <g key={p.year}>
                              <rect
                                x={x - 24}
                                y={zeroY}
                                width={48}
                                height={Math.max(4, h)}
                                rx={6}
                                fill={p.medianDollarGap < -1000 ? '#B23844' : '#2D6099'}
                                opacity={0.85}
                              />
                              <text
                                x={x}
                                y={zeroY + Math.max(4, h) + 18}
                                textAnchor="middle"
                                fill="#173044"
                                fontSize="12"
                                fontWeight="800"
                              >
                                {formatCurrency(p.medianDollarGap, lang)}
                              </text>
                              <text
                                x={x}
                                y={156}
                                textAnchor="middle"
                                fill="#4d6375"
                                fontSize="12.5"
                                fontWeight="700"
                              >
                                {p.year}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    );
                  })()}
                </svg>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Compact Collapsible Attribution & Methodology Footer (Hidden by Default for Clean UX) */}
      <details className="rounded-2xl border border-[#2D6099]/20 bg-[#f7fafc] p-5">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-base font-bold text-[#173044]">
          <span>
            {t(
              lang,
              'Sources, Attribution & Researcher Notes (click to expand)',
              'Sources, attribution et notes méthodologiques (cliquer pour afficher)'
            )}
          </span>
          <ChevronDown className="h-5 w-5 text-[#2D6099]" />
        </summary>
        <div className="mt-4 space-y-3 border-t border-[#2D6099]/15 pt-4 text-sm leading-relaxed text-[#385063]">
          <p>
            <strong className="text-[#173044]">
              {t(lang, 'Original Disproportionality Index Research:', 'Recherche originale sur l’indice de disproportionnalité :')}
            </strong>{' '}
            {t(
              lang,
              'Salary Disproportionality Index methodology and 2017–2025 Core Public Administration (CPA) distributions draw on the work of Catalina Albury, Dr. Martin Nicholas, Brittny Vongdara, and Shamir Kanji (employment-equity.github.io), using official Treasury Board of Canada Secretariat (TBS) salary band datasets.',
              'La méthodologie de l’indice de disproportionnalité et les distributions salariales 2017–2025 de l’APC s’appuient sur les travaux de Catalina Albury, Dr Martin Nicholas, Brittny Vongdara et Shamir Kanji (employment-equity.github.io), à partir des données officielles du SCT.'
            )}
          </p>
          <p>
            <strong className="text-[#173044]">
              {t(lang, 'What the Index Measures:', 'Ce que mesure l’indice :')}
            </strong>{' '}
            {t(
              lang,
              'A value of 1.00 means a group has the exact same share in a salary tier as the overall public service (fair share). For example, 1.46 in lowest pay means 46% more people than expected (nearly 1.5× as likely), while 0.63 in top pay means 37% fewer than expected. Linked datasets come from TBS Employment Equity (2025), Public Service Commission Staffing & Longitudinal Promotion Reports, PSES 2024, and SNPS 2025.',
              'Une valeur de 1,00 correspond à la part équitable attendue. Par exemple, 1,46 au bas de l’échelle signifie 46 % de plus que prévu (près de 1,5×), tandis que 0,63 au sommet signifie 37 % de moins que prévu. Les jeux reliés proviennent du SCT (2025), de la CFP, du SAFF 2024 et du SDNP 2025.'
            )}
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <a
              href="https://employment-equity.github.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#083c6b] underline hover:text-[#2D6099]"
            >
              employment-equity.github.io
              <ExternalLink className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={() => onNavigateView('datasets')}
              className="font-semibold text-[#083c6b] underline hover:text-[#2D6099]"
            >
              {t(lang, 'Read full methodology & data sources', 'Lire la méthodologie et les sources')}
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}
