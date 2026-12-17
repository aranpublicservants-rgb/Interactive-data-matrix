import { useEffect, useMemo, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import rawSnapshot from './data/gcEquitySnapshot.json';
import {
  DashboardFilters,
  DepartmentRecord,
  GcEquitySnapshot,
  Language,
  SmartInsight,
  SystemicBarrierThemeId,
  ViewTab,
} from './types/equity';
import {
  AVAILABLE_YEARS,
  buildCorrelationMatrix,
  buildFilteredCsv,
  filterDepartments,
  generatePlainLanguageConclusions,
  generateSmartInsights,
  getMetricCatalog,
} from './utils/analytics';
import { TopBar } from './components/TopBar';
import { FilterToolbar } from './components/FilterToolbar';
import { KpiStrip } from './components/KpiStrip';
import { ConclusionsAtlasView } from './components/ConclusionsAtlasView';
import { HiddenBiasExplorerView } from './components/HiddenBiasExplorerView';
import { SpatialObservatory3D } from './components/SpatialObservatory3D';
import { PredictiveLabView } from './components/PredictiveLabView';
import { CorrelationMatrixView } from './components/CorrelationMatrixView';
import { BigPictureView } from './components/BigPictureView';
import { GuidedStorytellingView } from './components/GuidedStorytellingView';
import { EvidenceExplorerView } from './components/EvidenceExplorerView';
import { CreateVisualisationView } from './components/CreateVisualisationView';
import { IdentityBarriersView } from './components/IdentityBarriersView';
import { TimelinesView } from './components/TimelinesView';
import { BranchesSectorsView } from './components/BranchesSectorsView';
import { StoryExploreLink } from './utils/storytelling';
import { SmartInsightsPanel } from './components/SmartInsightsPanel';
import { DepartmentDossierModal } from './components/DepartmentDossierModal';
import { PlainLanguageGuide } from './components/PlainLanguageGuide';
import { QuickFinderModal } from './components/QuickFinderModal';
import { GUIDED_TOUR_STEPS, GuidedTourBanner } from './components/GuidedTourBanner';
import { BriefingPinboardModal } from './components/BriefingPinboardModal';
import { DepartmentCompareModal } from './components/DepartmentCompareModal';
import { HomeLandingView } from './components/HomeLandingView';
import { SystemicBarriersView } from './components/SystemicBarriersView';
import { SourcesFooter } from './components/SourcesFooter';
import { getGroupLabel, t, VIEW_PAGE_TITLES } from './utils/i18n';
import { resolveGcEquityDeepLink } from './utils/systemicBarriers';
import {
  buildShareableUrl,
  EvidenceTabId,
  parseUrlState,
  PinnedNoteItem,
  QuickFinderResult,
} from './utils/userFriendlyTools';

const snapshot = rawSnapshot as unknown as GcEquitySnapshot;

const INITIAL_FILTERS: DashboardFilters = {
  identityGroup: 'all',
  sector: 'All',
  sizeBand: 'All',
  year: 2025,
  search: '',
};

const PINS_STORAGE_KEY = 'gc_equity_briefing_pins_v1';
const A11Y_STORAGE_KEY = 'gc_equity_a11y_v1';

function readInitialUrlState() {
  if (typeof window === 'undefined') return { parsed: {}, deepLink: {} as ReturnType<typeof resolveGcEquityDeepLink> };
  const parsed = parseUrlState(window.location.search);
  const deepLink = resolveGcEquityDeepLink(window.location.search);
  return { parsed, deepLink };
}

function readStoredPins(): PinnedNoteItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PINS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readStoredA11y(): { textSize: 'standard' | 'large'; highContrast: boolean; reducedMotion: boolean } {
  if (typeof window === 'undefined') {
    return { textSize: 'standard', highContrast: false, reducedMotion: false };
  }
  try {
    const raw = window.localStorage.getItem(A11Y_STORAGE_KEY);
    if (!raw) return { textSize: 'standard', highContrast: false, reducedMotion: false };
    const parsed = JSON.parse(raw);
    return {
      textSize: parsed.textSize === 'large' ? 'large' : 'standard',
      highContrast: Boolean(parsed.highContrast),
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return { textSize: 'standard', highContrast: false, reducedMotion: false };
  }
}

export default function App() {
  const { parsed: initialUrl, deepLink: initialDeepLink } = useMemo(() => readInitialUrlState(), []);
  const initialA11y = useMemo(() => readStoredA11y(), []);

  const [lang, setLang] = useState<Language>(initialUrl.lang || 'en');
  const [activeView, setActiveView] = useState<ViewTab>(
    initialUrl.view || initialDeepLink.view || 'home'
  );
  const [activeThemeId, setActiveThemeId] = useState<SystemicBarrierThemeId>(
    initialUrl.theme || initialDeepLink.theme || 'career'
  );
  const [evidenceTab, setEvidenceTab] = useState<EvidenceTabId>(initialUrl.evidenceTab || 'canada');
  const [activeStoryId, setActiveStoryId] = useState<string>(initialUrl.storyId || 'safety-and-silence');
  const [activeStoryStep, setActiveStoryStep] = useState<number>(initialUrl.storyStep ?? 0);
  const [filters, setFilters] = useState<DashboardFilters>({
    ...INITIAL_FILTERS,
    identityGroup:
      initialUrl.identityGroup || initialDeepLink.identityGroup || INITIAL_FILTERS.identityGroup,
    sector: initialUrl.sector || INITIAL_FILTERS.sector,
    sizeBand: initialUrl.sizeBand || INITIAL_FILTERS.sizeBand,
    year: initialUrl.year || INITIAL_FILTERS.year,
    search: initialUrl.search || INITIAL_FILTERS.search,
  });
  const [isPlayingTimeline, setIsPlayingTimeline] = useState<boolean>(false);
  const [selectedPair, setSelectedPair] = useState<{ xId: string; yId: string }>(
    initialDeepLink.pair || {
      xId: initialUrl.xMetric || 'snps_sta14a',
      yId: initialUrl.yMetric || 'pses_q65',
    }
  );
  const [activeDeptId, setActiveDeptId] = useState<string | null>(
    initialUrl.deptId || initialDeepLink.deptId || null
  );
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [quickFinderOpen, setQuickFinderOpen] = useState<boolean>(false);
  const [briefingOpen, setBriefingOpen] = useState<boolean>(false);
  const [compareModalOpen, setCompareModalOpen] = useState<boolean>(false);
  const [compareInitialDeptId, setCompareInitialDeptId] = useState<string | null>(null);
  const [tourOpen, setTourOpen] = useState<boolean>(false);
  const [tourStep, setTourStep] = useState<number>(0);
  const [pins, setPins] = useState<PinnedNoteItem[]>(readStoredPins);
  const [shareLinkCopied, setShareLinkCopied] = useState<boolean>(false);
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);
  const [textSize, setTextSize] = useState<'standard' | 'large'>(initialA11y.textSize);
  const [highContrast, setHighContrast] = useState<boolean>(initialA11y.highContrast);
  const [reducedMotion, setReducedMotion] = useState<boolean>(initialA11y.reducedMotion);

  // Sync ARAN accessibility preferences to <html> and persist locally
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (textSize === 'large') {
      document.documentElement.dataset.textSize = 'large';
    } else {
      delete document.documentElement.dataset.textSize;
    }
    if (highContrast) {
      document.documentElement.dataset.contrast = 'on';
    } else {
      delete document.documentElement.dataset.contrast;
    }
    if (reducedMotion) {
      document.documentElement.dataset.reducedMotion = 'on';
    } else {
      delete document.documentElement.dataset.reducedMotion;
    }
    try {
      window.localStorage.setItem(
        A11Y_STORAGE_KEY,
        JSON.stringify({ textSize, highContrast, reducedMotion })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [textSize, highContrast, reducedMotion]);

  // Persist pinned briefing notes locally
  useEffect(() => {
    try {
      window.localStorage.setItem(PINS_STORAGE_KEY, JSON.stringify(pins));
    } catch {
      // Ignore storage quota errors
    }
  }, [pins]);

  // Keyboard shortcuts: "/" or Ctrl/Cmd+K opens Quick Finder
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickFinderOpen(true);
      } else if (!isInput && e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setQuickFinderOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Show Back-to-Top helper after scrolling down
  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 520);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Reset scroll position to top when navigating between major views
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeView]);

  // Keep document title, language, and shareable URL parameters synced for GC Equity GitHub Pages linking
  useEffect(() => {
    if (typeof window === 'undefined') return;
    document.documentElement.lang = lang;
    const viewTitle = VIEW_PAGE_TITLES[activeView];
    document.title = viewTitle
      ? lang === 'fr'
        ? viewTitle.fr
        : viewTitle.en
      : lang === 'fr'
      ? 'Carrefour interactif de visualisation des données — Équité-GC'
      : 'Interactive Data Visualisation Hub — GC Equity';
    try {
      const nextHref = buildShareableUrl(window.location.href, {
        lang,
        view: activeView,
        evidenceTab,
        filters,
        deptId: activeDeptId,
        storyId: activeStoryId,
        storyStep: activeStoryStep,
        theme: activeThemeId,
      });
      if (nextHref !== window.location.href) {
        window.history.replaceState({}, '', nextHref);
      }
    } catch {
      // Ignore history errors inside restricted sandboxes
    }
  }, [lang, activeView, activeThemeId, evidenceTab, filters, activeDeptId, activeStoryId, activeStoryStep]);

  // 4D Timeline playback (cycles smoothly 2017 -> 2025)
  useEffect(() => {
    if (!isPlayingTimeline) return;
    const id = window.setInterval(() => {
      setFilters((prev) => {
        const idx = (AVAILABLE_YEARS as readonly number[]).indexOf(prev.year);
        const nextYr =
          idx < 0 || idx >= AVAILABLE_YEARS.length - 1
            ? AVAILABLE_YEARS[0]
            : AVAILABLE_YEARS[idx + 1];
        return { ...prev, year: nextYr };
      });
    }, 1150);
    return () => window.clearInterval(id);
  }, [isPlayingTimeline]);

  const sectors = useMemo(
    () => [...new Set(snapshot.departments.map((d) => d.sector))].sort(),
    []
  );

  const filteredDepartments = useMemo(
    () => filterDepartments(snapshot.departments, filters),
    [filters]
  );

  const metrics = useMemo(
    () => getMetricCatalog(filters.identityGroup, filters.year),
    [filters.identityGroup, filters.year]
  );

  const matrix = useMemo(
    () =>
      buildCorrelationMatrix(
        filteredDepartments,
        metrics,
        filters.identityGroup,
        filters.year
      ),
    [filteredDepartments, metrics, filters.identityGroup, filters.year]
  );

  const insights = useMemo(
    () =>
      generateSmartInsights(
        snapshot,
        filteredDepartments,
        filters,
        matrix,
        metrics
      ),
    [filteredDepartments, filters, matrix, metrics]
  );

  const conclusions = useMemo(
    () =>
      generatePlainLanguageConclusions(
        snapshot,
        filteredDepartments,
        filters,
        matrix
      ),
    [filteredDepartments, filters, matrix]
  );

  const activeDepartment = useMemo(
    () => snapshot.departments.find((d) => d.id === activeDeptId) || null,
    [activeDeptId]
  );

  const handleChangeFilters = (next: Partial<DashboardFilters>) => {
    if (next.year !== undefined) {
      setIsPlayingTimeline(false);
    }
    setFilters((prev) => ({ ...prev, ...next }));
  };

  const handleResetFilters = () => {
    setIsPlayingTimeline(false);
    setFilters(INITIAL_FILTERS);
  };

  const handleInsightAction = (action: NonNullable<SmartInsight['action']>) => {
    if (action.type === 'select_pair' && action.xMetricId && action.yMetricId) {
      setSelectedPair({ xId: action.xMetricId, yId: action.yMetricId });
      setActiveView('matrix');
    } else if (action.type === 'open_dept' && action.deptId) {
      setActiveDeptId(action.deptId);
    } else if (action.type === 'switch_view' && action.view) {
      setActiveView(action.view);
    }
  };

  const handleExportCsv = () => {
    const csv = buildFilteredCsv(
      filteredDepartments,
      filters.identityGroup,
      filters.year
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gc-equity-correlations-${filters.identityGroup}-${filters.year}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyShareLink = async () => {
    const href = buildShareableUrl(window.location.href, {
      lang,
      view: activeView,
      evidenceTab,
      filters,
      deptId: activeDeptId,
      storyId: activeStoryId,
      storyStep: activeStoryStep,
      theme: activeThemeId,
    });
    try {
      await navigator.clipboard.writeText(href);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = href;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setShareLinkCopied(true);
    window.setTimeout(() => setShareLinkCopied(false), 2200);
  };

  const handleQuickFinderSelect = (result: QuickFinderResult) => {
    if (result.deptId) {
      setActiveDeptId(result.deptId);
      return;
    }
    if (result.targetGroup) {
      setFilters((prev) => ({ ...prev, identityGroup: result.targetGroup! }));
    }
    if (result.targetPair) {
      setSelectedPair(result.targetPair);
    }
    if (result.targetEvidenceTab) {
      setEvidenceTab(result.targetEvidenceTab);
    }
    if (result.targetView) {
      setActiveView(result.targetView);
    }
  };

  const handleGoToTourStep = (nextIdx: number) => {
    const bounded = Math.max(0, Math.min(GUIDED_TOUR_STEPS.length - 1, nextIdx));
    setTourStep(bounded);
    const step = GUIDED_TOUR_STEPS[bounded];
    if (step) {
      if (step.targetEvidenceTab) setEvidenceTab(step.targetEvidenceTab);
      setActiveView(step.targetView);
    }
  };

  const handleTogglePinDepartment = (
    dept: DepartmentRecord,
    summaryEn: string,
    summaryFr: string
  ) => {
    const id = `dept-${dept.id}`;
    setPins((prev) => {
      if (prev.some((p) => p.id === id)) {
        return prev.filter((p) => p.id !== id);
      }
      return [
        {
          id,
          kind: 'department',
          titleEn: dept.name,
          titleFr: dept.nameFr,
          summaryEn,
          summaryFr,
          deptId: dept.id,
          pinnedAt: new Date().toISOString(),
        },
        ...prev,
      ];
    });
  };

  const handlePinCurrentView = () => {
    const grpEn = getGroupLabel(filters.identityGroup, 'en', true);
    const grpFr = getGroupLabel(filters.identityGroup, 'fr', true);
    const id = `snap-${activeView}-${filters.identityGroup}-${filters.year}-${Date.now()}`;
    const topConclusion = conclusions[0];
    setPins((prev) => [
      {
        id,
        kind: 'snapshot',
        titleEn: `Saved View (${activeView}) · ${grpEn} (${filters.year})`,
        titleFr: `Vue enregistrée (${activeView}) · ${grpFr} (${filters.year})`,
        summaryEn:
          topConclusion?.title ||
          `${filteredDepartments.length} organizations in scope for ${grpEn} (${filters.year}).`,
        summaryFr:
          topConclusion?.titleFr ||
          `${filteredDepartments.length} organisations analysées pour ${grpFr} (${filters.year}).`,
        view: activeView,
        pinnedAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const handleStoryExploreLink = (link: StoryExploreLink) => {
    if (link.deptId) {
      setActiveDeptId(link.deptId);
      return;
    }
    if (link.targetGroup) {
      setFilters((prev) => ({ ...prev, identityGroup: link.targetGroup! }));
    }
    if (link.targetPair) {
      setSelectedPair(link.targetPair);
    }
    if (link.targetEvidenceTab) {
      setEvidenceTab(link.targetEvidenceTab);
    }
    setActiveView(link.targetView);
  };

  const isFullWidthStage =
    activeView === 'home' ||
    activeView === 'investigate' ||
    activeView === 'overview' ||
    activeView === 'stories' ||
    activeView === 'datasets' ||
    activeView === 'builder' ||
    activeView === 'spatial' ||
    activeView === 'predictive' ||
    activeView === 'bias' ||
    activeView === 'matrix' ||
    activeView === 'timelines';
  const isPatternsView =
    activeView === 'bias' || activeView === 'conclusions';
  const isSpatialGroupView = activeView === 'spatial' || activeView === 'predictive';
  const isDeepDiveView =
    activeView === 'barriers' || activeView === 'timelines' || activeView === 'branches';
  const showGlobalFilterBar =
    activeView !== 'home' &&
    activeView !== 'overview' &&
    activeView !== 'datasets' &&
    activeView !== 'stories' &&
    activeView !== 'timelines';

  return (
    <div
      id="workspace-top"
      className="min-h-screen flex flex-col bg-[#f1f6f9] text-[#173044] overflow-x-clip"
    >
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onExportCsv={handleExportCsv}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'fr' : 'en'))}
        onOpenGuide={() => setGuideOpen(true)}
        onOpenQuickFinder={() => setQuickFinderOpen(true)}
        onOpenBriefing={() => setBriefingOpen(true)}
        onStartTour={() => {
          setTourOpen(true);
          handleGoToTourStep(0);
        }}
        onCopyShareLink={handleCopyShareLink}
        shareLinkCopied={shareLinkCopied}
        pinnedCount={pins.length}
        textSize={textSize}
        onChangeTextSize={setTextSize}
        highContrast={highContrast}
        onToggleHighContrast={() => setHighContrast((v) => !v)}
        reducedMotion={reducedMotion}
        onToggleReducedMotion={() => setReducedMotion((v) => !v)}
        lang={lang}
      />

      {showGlobalFilterBar && (
        <FilterToolbar
          filters={filters}
          sectors={sectors}
          lang={lang}
          filteredCount={filteredDepartments.length}
          totalCount={snapshot.departments.length}
          isPlayingTimeline={isPlayingTimeline}
          onTogglePlayTimeline={() => setIsPlayingTimeline((p) => !p)}
          onChangeFilters={handleChangeFilters}
          onResetFilters={handleResetFilters}
        />
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-[1260px] w-full mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-5 focus:outline-none"
      >
        <GuidedTourBanner
          open={tourOpen}
          stepIndex={tourStep}
          lang={lang}
          onGoToStep={handleGoToTourStep}
          onClose={() => setTourOpen(false)}
        />

        {showGlobalFilterBar && (
          <KpiStrip
            departments={filteredDepartments}
            filters={filters}
            matrix={matrix}
            metrics={metrics}
            insights={insights}
            lang={lang}
          />
        )}

        {isPatternsView && (
          <div
            role="tablist"
            aria-label={t(lang, 'Pattern exploration tools', 'Outils d’exploration des tendances')}
            className="flex flex-wrap items-center gap-1.5 gc-card p-1.5"
          >
            {(
              [
                { id: 'matrix', en: 'How measures connect (Matrix)', fr: 'Liens entre indicateurs (Matrice)' },
                { id: 'bias', en: 'Hidden barriers & complaint safety', fr: 'Obstacles cachés et sécurité des plaintes' },
                { id: 'conclusions', en: 'Plain-language takeaways', fr: 'Constats en langage clair' },
              ] as Array<{ id: ViewTab; en: string; fr: string }>
            ).map((sub) => {
              const active = activeView === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveView(sub.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-[0.48rem] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2D6099] text-white font-semibold'
                      : 'text-[#2d4d65] hover:text-[#083c6b] hover:bg-[#eaf3fb]'
                  }`}
                >
                  {lang === 'fr' ? sub.fr : sub.en}
                </button>
              );
            })}
          </div>
        )}

        {isSpatialGroupView && (
          <div className="gc-card p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#2d4d65]">
              <div>
                <strong className="text-[#173044]">
                  {t(lang, 'Advanced Analysis (Optional)', 'Analyse avancée (facultatif)')}
                </strong>{' '}
                —{' '}
                {t(
                  lang,
                  'Exploratory 4D spatial views and illustrative policy sensitivity models. All core findings are available in the primary 2D views.',
                  'Vues spatiales 4D exploratoires et modèles illustratifs de sensibilité. Tous les constats clés sont accessibles dans les vues principales.'
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveView('home')}
                className="text-xs font-semibold text-[#0a5795] hover:underline cursor-pointer"
              >
                {t(lang, '← Back to Matrix home', '← Retour à l’accueil')}
              </button>
            </div>
            <div
              role="tablist"
              aria-label={t(lang, 'Advanced analysis tools', 'Outils d’analyse avancée')}
              className="flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  {
                    id: 'spatial',
                    en: '4D Spatial Observatory & 2017–2025 trails',
                    fr: 'Observatoire spatial 4D et trajectoires 2017–2025',
                  },
                  {
                    id: 'predictive',
                    en: 'Illustrative policy sensitivity simulator (2025–2035)',
                    fr: 'Simulateur illustratif de sensibilité (2025–2035)',
                  },
                ] as Array<{ id: ViewTab; en: string; fr: string }>
              ).map((sub) => {
                const active = activeView === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveView(sub.id)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-[0.48rem] transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#2D6099] text-white font-semibold'
                        : 'text-[#2d4d65] hover:text-[#083c6b] hover:bg-[#eaf3fb]'
                    }`}
                  >
                    {lang === 'fr' ? sub.fr : sub.en}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {isDeepDiveView && (
          <div
            role="tablist"
            aria-label={t(lang, 'Detailed deep dive sections', 'Sections d’analyse détaillée')}
            className="flex flex-wrap items-center gap-1.5 gc-card p-1.5"
          >
            {(
              [
                {
                  id: 'timelines',
                  en: 'Historic survey & timelines (2011–2025)',
                  fr: 'Historique du sondage et tendances (2011–2025)',
                },
                {
                  id: 'branches',
                  en: 'Branches to watch out for & sectors',
                  fr: 'Directions à surveiller et secteurs',
                },
                {
                  id: 'barriers',
                  en: 'Identity & intersectional groups (68+)',
                  fr: 'Identités et groupes intersectionnels (68+)',
                },
              ] as Array<{ id: ViewTab; en: string; fr: string }>
            ).map((sub) => {
              const active = activeView === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveView(sub.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-[0.48rem] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2D6099] text-white font-semibold'
                      : 'text-[#2d4d65] hover:text-[#083c6b] hover:bg-[#eaf3fb]'
                  }`}
                >
                  {lang === 'fr' ? sub.fr : sub.en}
                </button>
              );
            })}
          </div>
        )}

        {filteredDepartments.length === 0 &&
        activeView !== 'home' &&
        activeView !== 'datasets' &&
        activeView !== 'stories' ? (
          <section className="gc-card p-10 text-center space-y-3">
            <h2 className="font-display text-base font-bold text-[#153b59]">
              {t(lang, 'No organizations match your filters', 'Aucune organisation ne correspond à vos filtres')}
            </h2>
            <p className="text-xs text-[#486174] max-w-md mx-auto">
              {t(
                lang,
                'Try clearing the search box or choosing a broader sector or organization size to see cross-dataset comparisons.',
                'Essayez d’effacer la recherche ou d’élargir les filtres de secteur et de taille pour afficher les comparaisons.'
              )}
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#245E94] hover:bg-[#153b59] rounded-md cursor-pointer"
            >
              {t(lang, 'Reset all filters', 'Réinitialiser tous les filtres')}
            </button>
          </section>
        ) : isFullWidthStage ? (
          <div className="space-y-6">
            {activeView === 'home' && (
              <HomeLandingView
                snapshot={snapshot}
                departments={snapshot.departments}
                lang={lang}
                pinnedCount={pins.length}
                onSelectView={(view, evTab) => {
                  if (evTab) setEvidenceTab(evTab);
                  setActiveView(view);
                }}
                onSelectTheme={(themeId) => {
                  setActiveThemeId(themeId);
                  setActiveView('investigate');
                }}
                onQuickFinderSelect={handleQuickFinderSelect}
                onOpenGuide={() => setGuideOpen(true)}
                onOpenBriefing={() => setBriefingOpen(true)}
                onOpenCompare={() => {
                  setCompareInitialDeptId(null);
                  setCompareModalOpen(true);
                }}
              />
            )}

            {activeView === 'investigate' && (
              <SystemicBarriersView
                snapshot={snapshot}
                departments={filteredDepartments}
                allDepartments={snapshot.departments}
                metrics={metrics}
                matrix={matrix}
                conclusions={conclusions}
                filters={filters}
                activeThemeId={activeThemeId}
                lang={lang}
                onSelectTheme={setActiveThemeId}
                onOpenDepartment={setActiveDeptId}
                onExploreMatrixPair={(xId, yId) => {
                  setSelectedPair({ xId, yId });
                  setActiveView('matrix');
                }}
                onNavigateView={(view, evTab) => {
                  if (evTab) setEvidenceTab(evTab);
                  setActiveView(view);
                }}
                onInsightAction={handleInsightAction}
              />
            )}

            {activeView === 'bias' && (
              <HiddenBiasExplorerView
                departments={snapshot.departments}
                identityGroup={filters.identityGroup}
                year={filters.year}
                lang={lang}
                onOpenDepartment={setActiveDeptId}
              />
            )}

            {activeView === 'spatial' && (
              <SpatialObservatory3D
                snapshot={snapshot}
                departments={filteredDepartments}
                metrics={metrics}
                filters={filters}
                lang={lang}
                isPlayingTimeline={isPlayingTimeline}
                onTogglePlayTimeline={() => setIsPlayingTimeline((p) => !p)}
                onOpenDepartment={setActiveDeptId}
              />
            )}

            {activeView === 'predictive' && (
              <PredictiveLabView
                snapshot={snapshot}
                departments={filteredDepartments}
                identityGroup={filters.identityGroup}
                year={filters.year}
                lang={lang}
                onOpenDepartment={setActiveDeptId}
              />
            )}

            {activeView === 'overview' && (
              <BigPictureView
                snapshot={snapshot}
                departments={filteredDepartments}
                allDepartments={snapshot.departments}
                sectors={sectors}
                metrics={metrics}
                filters={filters}
                lang={lang}
                onChangeFilters={handleChangeFilters}
                onSelectView={(view, evTab) => {
                  if (evTab) setEvidenceTab(evTab);
                  setActiveView(view);
                }}
                onOpenDepartment={setActiveDeptId}
                onOpenCompare={(deptAId) => {
                  setCompareInitialDeptId(deptAId || null);
                  setCompareModalOpen(true);
                }}
                onOpenBriefing={() => setBriefingOpen(true)}
              />
            )}

            {activeView === 'stories' && (
              <GuidedStorytellingView
                snapshot={snapshot}
                lang={lang}
                reducedMotion={reducedMotion}
                initialStoryId={activeStoryId}
                initialStepIndex={activeStoryStep}
                onStoryStateChange={(storyId, stepIndex) => {
                  setActiveStoryId(storyId);
                  setActiveStoryStep(stepIndex);
                }}
                onExploreLink={handleStoryExploreLink}
                onOpenDepartment={setActiveDeptId}
                onCopyShareLink={handleCopyShareLink}
                shareLinkCopied={shareLinkCopied}
              />
            )}

            {activeView === 'datasets' && (
              <EvidenceExplorerView
                snapshot={snapshot}
                lang={lang}
                requestedTab={evidenceTab}
                onTabChange={setEvidenceTab}
                onOpenDepartment={setActiveDeptId}
              />
            )}

            {activeView === 'builder' && (
              <CreateVisualisationView
                snapshot={snapshot}
                departments={filteredDepartments}
                allDepartments={snapshot.departments}
                metrics={metrics}
                filters={filters}
                lang={lang}
                onChangeFilters={handleChangeFilters}
                onOpenDepartment={setActiveDeptId}
              />
            )}

            {activeView === 'matrix' && (
              <CorrelationMatrixView
                departments={filteredDepartments}
                metrics={metrics}
                matrix={matrix}
                selectedPair={selectedPair}
                filters={filters}
                lang={lang}
                onSelectPair={(xId, yId) => setSelectedPair({ xId, yId })}
                onOpenDepartment={setActiveDeptId}
              />
            )}

            {activeView === 'timelines' && (
              <TimelinesView
                snapshot={snapshot}
                departments={filteredDepartments}
                activeYear={filters.year}
                identityGroup={filters.identityGroup}
                lang={lang}
                onSelectYear={(yr) => handleChangeFilters({ year: yr })}
                onOpenDepartment={setActiveDeptId}
              />
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 min-w-0">
              {activeView === 'conclusions' && (
                <ConclusionsAtlasView
                  snapshot={snapshot}
                  departments={filteredDepartments}
                  conclusions={conclusions}
                  identityGroup={filters.identityGroup}
                  lang={lang}
                  onAction={handleInsightAction}
                  onOpenDepartment={setActiveDeptId}
                />
              )}

              {activeView === 'barriers' && (
                <IdentityBarriersView
                  snapshot={snapshot}
                  departments={filteredDepartments}
                  year={filters.year}
                  lang={lang}
                  onOpenDepartment={setActiveDeptId}
                />
              )}

              {activeView === 'branches' && (
                <BranchesSectorsView
                  snapshot={snapshot}
                  departments={filteredDepartments}
                  allDepartments={snapshot.departments}
                  identityGroup={filters.identityGroup}
                  activeSector={filters.sector}
                  year={filters.year}
                  lang={lang}
                  onSelectSector={(sector) => handleChangeFilters({ sector })}
                  onOpenDepartment={setActiveDeptId}
                />
              )}
            </div>

            <div className="xl:col-span-4 xl:sticky xl:top-20">
              <SmartInsightsPanel
                insights={insights}
                lang={lang}
                onAction={handleInsightAction}
              />
            </div>
          </div>
        )}
      </main>

      <SourcesFooter snapshot={snapshot} lang={lang} />

      <DepartmentDossierModal
        department={activeDepartment}
        allDepartments={snapshot.departments}
        isPinned={Boolean(activeDepartment && pins.some((p) => p.id === `dept-${activeDepartment.id}`))}
        onTogglePin={handleTogglePinDepartment}
        onCompareDepartment={(deptId) => {
          setActiveDeptId(null);
          setCompareInitialDeptId(deptId);
          setCompareModalOpen(true);
        }}
        lang={lang}
        onClose={() => setActiveDeptId(null)}
      />

      <DepartmentCompareModal
        open={compareModalOpen}
        departments={snapshot.departments}
        initialDeptAId={compareInitialDeptId}
        lang={lang}
        onClose={() => setCompareModalOpen(false)}
        onPinDepartment={handleTogglePinDepartment}
        onOpenDossier={(deptId) => setActiveDeptId(deptId)}
      />

      <PlainLanguageGuide
        open={guideOpen}
        lang={lang}
        onClose={() => setGuideOpen(false)}
      />

      <QuickFinderModal
        open={quickFinderOpen}
        departments={snapshot.departments}
        lang={lang}
        onClose={() => setQuickFinderOpen(false)}
        onSelectResult={handleQuickFinderSelect}
      />

      <BriefingPinboardModal
        open={briefingOpen}
        pins={pins}
        departments={snapshot.departments}
        lang={lang}
        onClose={() => setBriefingOpen(false)}
        onPinCurrentView={handlePinCurrentView}
        onRemovePin={(id) => setPins((prev) => prev.filter((p) => p.id !== id))}
        onClearAll={() => setPins([])}
        onOpenDepartment={setActiveDeptId}
      />

      {showBackToTop && (
        <button
          type="button"
          onClick={() =>
            window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
          }
          aria-label={t(lang, 'Back to top', 'Retour en haut')}
          className="no-print fixed bottom-4 right-4 z-30 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] border border-white/25 rounded-lg shadow-md cursor-pointer"
        >
          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{t(lang, 'Top', 'Haut')}</span>
        </button>
      )}
    </div>
  );
}
