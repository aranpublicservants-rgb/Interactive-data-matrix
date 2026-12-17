import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Building2,
  Grid3x3,
  Layers,
  Search,
  Users,
} from 'lucide-react';
import {
  DepartmentRecord,
  GcEquitySnapshot,
  Language,
  SystemicBarrierThemeId,
  ViewTab,
} from '../types/equity';
import { formatInt, t } from '../utils/i18n';
import { SYSTEMIC_BARRIER_THEMES } from '../utils/systemicBarriers';
import {
  EvidenceTabId,
  QuickFinderResult,
  searchHubIndex,
} from '../utils/userFriendlyTools';

interface HomeLandingViewProps {
  snapshot: GcEquitySnapshot;
  departments: DepartmentRecord[];
  lang: Language;
  pinnedCount: number;
  onSelectView: (view: ViewTab, evidenceTab?: EvidenceTabId) => void;
  onSelectTheme: (themeId: SystemicBarrierThemeId) => void;
  onQuickFinderSelect: (result: QuickFinderResult) => void;
  onOpenGuide: () => void;
  onOpenBriefing: () => void;
  onOpenCompare: () => void;
}

export function HomeLandingView({
  snapshot,
  departments,
  lang,
  pinnedCount,
  onSelectView,
  onSelectTheme,
  onQuickFinderSelect,
  onOpenGuide,
  onOpenBriefing,
  onOpenCompare,
}: HomeLandingViewProps) {
  const [questionQuery, setQuestionQuery] = useState('');

  const quickResults = useMemo(() => {
    const q = questionQuery.trim();
    if (!q) return [];
    const base = searchHubIndex(q, departments, lang);
    const lower = q.toLowerCase();
    const matchedThemes = SYSTEMIC_BARRIER_THEMES.filter((th) =>
      `${th.titleEn} ${th.titleFr} ${th.summaryEn} ${th.summaryFr} ${th.slugs.join(' ')}`
        .toLowerCase()
        .includes(lower)
    ).slice(0, 3);
    return { base: base.slice(0, 6), matchedThemes };
  }, [questionQuery, departments, lang]);

  const cpaOrgs = useMemo(
    () => departments.filter((d) => typeof d.employees === 'number' && d.employees > 0),
    [departments]
  );
  const totalCpaStaff = useMemo(
    () => cpaOrgs.reduce((acc, d) => acc + (d.employees ?? 0), 0),
    [cpaOrgs]
  );

  const SUGGESTION_CHIPS: Array<{
    en: string;
    fr: string;
    action: () => void;
  }> = [
    {
      en: 'Discrimination',
      fr: 'Discrimination',
      action: () => onSelectTheme('racism'),
    },
    {
      en: 'Promotions & career',
      fr: 'Promotions et carrière',
      action: () => onSelectTheme('career'),
    },
    {
      en: 'Accommodations',
      fr: 'Mesures d’adaptation',
      action: () => onSelectTheme('accommodations'),
    },
    {
      en: 'Representation',
      fr: 'Représentation',
      action: () => onSelectTheme('representation'),
    },
    {
      en: 'Complaint safety',
      fr: 'Sécurité des plaintes',
      action: () => onSelectTheme('recourse'),
    },
    {
      en: 'Workforce reductions',
      fr: 'Réductions d’effectifs',
      action: () => onSelectTheme('austerity'),
    },
  ];

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Hero & Plain-Language Question Search */}
      <section className="gc-card overflow-hidden">
        <div className="gc-hero-banner px-5 py-6 sm:px-8 sm:py-9 space-y-5">
          <div className="max-w-3xl space-y-2.5">
            <div className="text-xs sm:text-sm font-bold tracking-[0.06em] text-[#9c3442]">
              {t(lang, 'GC Equity · Équité GC', 'Équité GC · GC Equity')}
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#173044] leading-[1.15]">
              {t(lang, 'Interactive Data Matrix', 'Matrice interactive de données')}
            </h1>
            <p className="text-base sm:text-lg text-[#2d4d65] leading-relaxed">
              {t(
                lang,
                'Explore federal public service equity data. Compare organizations, employee experiences and systemic barriers.',
                'Explorez les données d’équité de la fonction publique fédérale. Comparez les organisations, les expériences du personnel et les obstacles systémiques.'
              )}
            </p>
            <p className="text-xs sm:text-sm text-[#486174]">
              {t(
                lang,
                `${formatInt(departments.length, 'en')} federal organizations (${formatInt(totalCpaStaff, 'en')} CPA employees in 2025) · 2024 Employee Survey (PSES) · 2025 Hiring Survey (SNPS) · Independent resource, not an official Government of Canada website.`,
                `${formatInt(departments.length, 'fr')} organisations fédérales (${formatInt(totalCpaStaff, 'fr')} employés de l’APC en 2025) · Sondage SAFF 2024 · Sondage SDNP 2025 · Ressource indépendante, non officielle du gouvernement du Canada.`
              )}
            </p>
          </div>

          {/* Question-Based Investigation Search */}
          <div className="max-w-3xl space-y-2.5 pt-1">
            <label
              htmlFor="home-investigate-input"
              className="block text-sm sm:text-base font-bold text-[#173044]"
            >
              {t(
                lang,
                'What would you like to investigate?',
                'Que souhaitez-vous analyser aujourd’hui ?'
              )}
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 sm:w-5 sm:h-5 text-[#0a5795] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="home-investigate-input"
                type="search"
                value={questionQuery}
                onChange={(e) => setQuestionQuery(e.target.value)}
                placeholder={t(
                  lang,
                  'Discrimination, promotions, accommodations, representation...',
                  'Discrimination, promotions, adaptation, représentation...'
                )}
                className="w-full h-12 sm:h-13 pl-11 pr-4 text-sm sm:text-base text-[#173044] bg-white border border-[#2D6099] rounded-lg placeholder:text-[#486174]"
              />
            </div>

            {/* Instant Search Results Panel */}
            {questionQuery.trim().length > 0 && !Array.isArray(quickResults) && (
              <div
                role="region"
                aria-label={t(lang, 'Matching investigations', 'Analyses correspondantes')}
                className="bg-white border border-[#b9cad8] rounded-lg divide-y divide-[#d3e1ed] shadow-sm overflow-hidden"
              >
                {quickResults.matchedThemes.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => onSelectTheme(th.id)}
                    className="w-full text-left px-4 py-3 hover:bg-[#eaf3fb] flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#083c6b]">
                        {lang === 'fr' ? th.titleFr : th.titleEn}
                      </div>
                      <div className="text-xs text-[#486174] line-clamp-1">
                        {lang === 'fr' ? th.summaryFr : th.summaryEn}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#0a5795] whitespace-nowrap shrink-0">
                      {t(lang, 'Systemic barrier →', 'Obstacle systémique →')}
                    </span>
                  </button>
                ))}
                {quickResults.base.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => onQuickFinderSelect(res)}
                    className="w-full text-left px-4 py-3 hover:bg-[#eaf3fb] flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#173044]">{res.title}</div>
                      <div className="text-xs text-[#486174] line-clamp-1">{res.subtitle}</div>
                    </div>
                    <span className="text-xs font-semibold text-[#486174] whitespace-nowrap shrink-0">
                      {res.badge}
                    </span>
                  </button>
                ))}
                {quickResults.matchedThemes.length === 0 && quickResults.base.length === 0 && (
                  <div className="px-4 py-3 text-sm text-[#486174]">
                    {t(
                      lang,
                      'No direct matches found. Try searching a department acronym (ESDC, CBSA, CSC) or pick one of the five starting points below.',
                      'Aucun résultat direct. Essayez un sigle ministériel (EDSC, ASFC, SCC) ou choisissez l’une des cinq options ci-dessous.'
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Quick-start plain-language buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-semibold text-[#486174]">
                {t(lang, 'Common starting points:', 'Sujets fréquents :')}
              </span>
              {SUGGESTION_CHIPS.map((chip) => (
                <button
                  key={chip.en}
                  type="button"
                  onClick={chip.action}
                  className="px-3 py-1.5 text-xs sm:text-sm font-medium text-[#083c6b] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'fr' ? chip.fr : chip.en}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Five Clear Primary Actions: 2 Prominent Primary Cards + 3 Core Investigation Cards */}
        <div className="p-5 sm:p-8 space-y-5 bg-white">
          {/* Top Row: Two Most Prominent Entry Points */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <button
              type="button"
              onClick={() => onSelectView('matrix')}
              className="group text-left p-5 sm:p-6 bg-[#f7fafd] hover:bg-[#eaf3fb] border border-[#2D6099] border-t-4 border-t-[#2D6099] rounded-xl transition-colors cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0a5795]">
                    {t(lang, 'Primary analytical engine', 'Moteur d’analyse principal')}
                  </span>
                  <Grid3x3 className="w-5 h-5 text-[#2D6099] shrink-0" aria-hidden="true" />
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-[#173044] group-hover:text-[#083c6b]">
                  {t(lang, 'Explore the Full Matrix', 'Explorer la matrice complète')}
                </h2>
                <p className="text-sm sm:text-base text-[#2d4d65] leading-relaxed">
                  {t(
                    lang,
                    'Discover relationships across datasets. Inspect correlations, scatter plots, outlier checks, and accessible data tables across 75 federal organizations.',
                    'Découvrez les liens entre jeux de données. Consultez corrélations, nuages de points, tests de sensibilité et tableaux accessibles sur 75 organisations.'
                  )}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#083c6b]">
                <span>{t(lang, 'Open Full Matrix', 'Ouvrir la matrice complète')}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => onSelectView('builder')}
              className="group text-left p-5 sm:p-6 bg-[#f7fafd] hover:bg-[#eaf3fb] border border-[#2D6099] border-t-4 border-t-[#B23844] rounded-xl transition-colors cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#9c3442]">
                    {t(lang, 'Guided custom visualizations', 'Visualisations guidées sur mesure')}
                  </span>
                  <BarChart3 className="w-5 h-5 text-[#B23844] shrink-0" aria-hidden="true" />
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-[#173044] group-hover:text-[#083c6b]">
                  {t(lang, 'Build Your Own Chart', 'Créer votre propre graphique')}
                </h2>
                <p className="text-sm sm:text-base text-[#2d4d65] leading-relaxed">
                  {t(
                    lang,
                    'Choose measures, equity groups, benchmarks and years in a guided builder with automatic chart recommendations, data tables, and PNG/CSV export.',
                    'Choisissez indicateurs, groupes d’équité, repères et années dans un atelier guidé avec recommandations automatiques, tableaux et export PNG/CSV.'
                  )}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#9c3442]">
                <span>{t(lang, 'Open Chart Builder', 'Ouvrir l’atelier graphique')}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </div>
            </button>
          </div>

          {/* Second Row: Three Core Investigation Workspaces */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            <button
              type="button"
              onClick={() => onSelectView('overview')}
              className="group text-left p-5 bg-white hover:bg-[#f7fafd] border border-[#b9cad8] hover:border-[#2D6099] rounded-xl transition-colors cursor-pointer flex flex-col justify-between gap-3.5"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Building2 className="w-5 h-5 text-[#0a5795]" aria-hidden="true" />
                  <span className="text-xs font-medium text-[#486174]">
                    {t(lang, '75 orgs · 1,297 branches', '75 org. · 1 297 directions')}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-[#173044] group-hover:text-[#083c6b]">
                  {t(lang, 'Compare Organizations', 'Comparer les organisations')}
                </h2>
                <p className="text-sm text-[#2d4d65] leading-relaxed">
                  {t(
                    lang,
                    'Departments, agencies and internal branches compared against federal benchmarks.',
                    'Ministères, organismes et directions internes comparés aux repères fédéraux.'
                  )}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0a5795]">
                <span>{t(lang, 'Compare departments', 'Comparer les ministères')}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => onSelectView('barriers')}
              className="group text-left p-5 bg-white hover:bg-[#f7fafd] border border-[#b9cad8] hover:border-[#2D6099] rounded-xl transition-colors cursor-pointer flex flex-col justify-between gap-3.5"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Users className="w-5 h-5 text-[#0a5795]" aria-hidden="true" />
                  <span className="text-xs font-medium text-[#486174]">
                    {t(lang, '7 groups · 68+ intersectional', '7 groupes · 68+ profils')}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-[#173044] group-hover:text-[#083c6b]">
                  {t(lang, 'Compare Equity Groups', 'Comparer les groupes d’équité')}
                </h2>
                <p className="text-sm text-[#2d4d65] leading-relaxed">
                  {t(
                    lang,
                    'Disparities, equity gaps in percentage points, and intersectional experiences.',
                    'Écarts d’équité en points de pourcentage et expériences intersectionnelles.'
                  )}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0a5795]">
                <span>{t(lang, 'Explore equity groups', 'Explorer les groupes')}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => onSelectView('investigate')}
              className="group text-left p-5 bg-white hover:bg-[#f7fafd] border border-[#b9cad8] hover:border-[#2D6099] rounded-xl transition-colors cursor-pointer flex flex-col justify-between gap-3.5"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Layers className="w-5 h-5 text-[#9c3442]" aria-hidden="true" />
                  <span className="text-xs font-medium text-[#486174]">
                    {t(lang, '12 themes · Multi-source', '12 thèmes · Multi-sources')}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-[#173044] group-hover:text-[#083c6b]">
                  {t(lang, 'Investigate Systemic Barriers', 'Enquêter sur les obstacles systémiques')}
                </h2>
                <p className="text-sm text-[#2d4d65] leading-relaxed">
                  {t(
                    lang,
                    'Connect evidence from multiple independent sources, staffing funnels, and systemic heatmaps.',
                    'Reliez les preuves de sources indépendantes, entonnoirs de dotation et cartes thermiques.'
                  )}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0a5795]">
                <span>{t(lang, 'Investigate barriers', 'Enquêter sur les obstacles')}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </div>
            </button>
          </div>

          {/* Secondary Utility Links Strip (matching proposed layout exactly) */}
          <nav
            aria-label={t(lang, 'Additional analytical tools', 'Outils d’analyse complémentaires')}
            className="pt-4 border-t border-[#d3e1ed] flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#0a5795]"
          >
            <button
              type="button"
              onClick={() => onSelectView('timelines')}
              className="font-semibold hover:text-[#083c6b] underline-offset-4 hover:underline cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'Historical trends', 'Tendances historiques')}
            </button>
            <span aria-hidden="true" className="text-[#b9cad8]">·</span>
            <button
              type="button"
              onClick={() => onSelectView('datasets', 'canada')}
              className="font-semibold hover:text-[#083c6b] underline-offset-4 hover:underline cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'Dataset directory', 'Répertoire des jeux de données')}
            </button>
            <span aria-hidden="true" className="text-[#b9cad8]">·</span>
            <button
              type="button"
              onClick={onOpenGuide}
              className="font-semibold hover:text-[#083c6b] underline-offset-4 hover:underline cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'Methodology', 'Méthodologie')}
            </button>
            <span aria-hidden="true" className="text-[#b9cad8]">·</span>
            <button
              type="button"
              onClick={() => onSelectView('spatial')}
              className="font-semibold hover:text-[#083c6b] underline-offset-4 hover:underline cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'Advanced analysis (4D & Scenarios)', 'Analyse avancée (4D et scénarios)')}
            </button>
            <span aria-hidden="true" className="text-[#b9cad8]">·</span>
            <button
              type="button"
              onClick={onOpenBriefing}
              className="font-semibold hover:text-[#083c6b] underline-offset-4 hover:underline cursor-pointer whitespace-nowrap"
            >
              {t(
                lang,
                `Saved briefings${pinnedCount > 0 ? ` (${pinnedCount})` : ''}`,
                `Dossiers enregistrés${pinnedCount > 0 ? ` (${pinnedCount})` : ''}`
              )}
            </button>
            <span aria-hidden="true" className="text-[#b9cad8]">·</span>
            <button
              type="button"
              onClick={() => onSelectView('stories')}
              className="font-semibold hover:text-[#083c6b] underline-offset-4 hover:underline cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'Guided stories', 'Parcours narratifs')}
            </button>
            <span aria-hidden="true" className="text-[#b9cad8]">·</span>
            <button
              type="button"
              onClick={onOpenCompare}
              className="font-semibold hover:text-[#083c6b] underline-offset-4 hover:underline cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'Compare 2–4 departments', 'Comparer 2 à 4 ministères')}
            </button>
          </nav>
        </div>
      </section>

      {/* Organize Investigations Around 12 Recognizable Workplace Issues */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold text-[#173044]">
              {t(
                lang,
                'Investigate by workplace issue',
                'Enquêter par enjeu en milieu de travail'
              )}
            </h2>
            <p className="text-sm sm:text-base text-[#2d4d65]">
              {t(
                lang,
                'Start from a workplace barrier rather than survey codes. Each topic connects published employment equity, employee survey, staffing, and oversight evidence.',
                'Commencez par un enjeu concret plutôt que par des sigles de sondages. Chaque thème relie effectif, sondages, dotation et surveillance.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectView('branches')}
            className="text-sm font-semibold text-[#0a5795] hover:text-[#083c6b] underline-offset-4 hover:underline cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            {t(lang, 'Inspect branch-level hotspots →', 'Voir les foyers par direction →')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {SYSTEMIC_BARRIER_THEMES.map((theme) => (
            <button
              key={theme.id}
              type="button"
              onClick={() => onSelectTheme(theme.id)}
              className="group text-left p-4 sm:p-5 bg-white hover:bg-[#f7fafd] border border-[#b9cad8] hover:border-[#2D6099] rounded-xl transition-colors cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#173044] group-hover:text-[#083c6b]">
                  {lang === 'fr' ? theme.titleFr : theme.titleEn}
                </h3>
                <ArrowRight
                  className="w-4 h-4 text-[#0a5795] shrink-0 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
              <p className="text-sm text-[#486174] leading-snug line-clamp-2">
                {lang === 'fr' ? theme.summaryFr : theme.summaryEn}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Transparent Platform Scope & Statistical Integrity Summary */}
      <section className="gc-card p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#173044]">
              {t(lang, 'Separated years & universes', 'Années et univers distincts')}
            </h3>
            <p className="text-sm text-[#486174] leading-relaxed">
              {t(
                lang,
                `Workforce EE (${snapshot.meta.periods.workforce}, CPA 71 orgs), Employee Survey (PSES 2024, 52.1% response rate), and Hiring Survey (SNPS 2025, 26.8% response rate) are labeled separately alongside military vs. civilian regime notices.`,
                `L’effectif ÉE (${snapshot.meta.periods.workforce}, 71 org. APC), le SAFF 2024 (taux de réponse 52,1 %) et le SDNP 2025 (26,8 %) sont toujours distingués, tout comme les régimes militaires et civils.`
              )}
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#173044]">
              {t(lang, 'No suppressed zeros or causal overclaims', 'Aucun zéro fabriqué ni causalité abusive')}
            </h3>
            <p className="text-sm text-[#486174] leading-relaxed">
              {t(
                lang,
                'Suppressed or unavailable cells stay blank—never zero. Correlations report sample size (n), weighting, and multiple-comparison FDR checks without presenting association as causation.',
                'Les cellules supprimées restent vides, jamais à zéro. Les corrélations affichent la taille d’échantillon (n), la pondération et la correction FDR sans affirmer de causalité.'
              )}
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#173044]">
              {t(lang, 'Direct GC Equity integration', 'Intégration directe avec Équité-GC')}
            </h3>
            <p className="text-sm text-[#486174] leading-relaxed">
              {t(
                lang,
                'Every equity group, department, and systemic barrier view supports shareable deep links so GC Equity pages can open the Matrix with filters preselected.',
                'Chaque groupe d’équité, ministère et thème d’obstacle prend en charge les liens profonds afin qu’Équité-GC ouvre la Matrice avec les filtres présélectionnés.'
              )}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
