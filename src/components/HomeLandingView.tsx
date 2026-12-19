import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  GitBranch,
  Scale,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  CorrelationCell,
  DepartmentRecord,
  GcEquitySnapshot,
  Language,
  SystemicBarrierThemeId,
  ViewTab,
} from '../types/equity';
import { buildSalaryDistributionSeries } from '../utils/disproportionalityIndex';
import { formatCorr, formatDec, formatInt, formatPct, t } from '../utils/i18n';
import { getThemeSections, NavSectionId } from '../utils/navigation';
import { SYSTEMIC_BARRIER_THEMES } from '../utils/systemicBarriers';
import {
  EvidenceTabId,
  QuickFinderResult,
  searchHubIndex,
} from '../utils/userFriendlyTools';

interface HomeLandingViewProps {
  snapshot: GcEquitySnapshot;
  departments: DepartmentRecord[];
  matrix: Record<string, CorrelationCell>;
  lang: Language;
  pinnedCount: number;
  onSelectView: (view: ViewTab, evidenceTab?: EvidenceTabId) => void;
  onSelectTheme: (themeId: SystemicBarrierThemeId) => void;
  onExploreMatrixPair: (xId: string, yId: string) => void;
  onQuickFinderSelect: (result: QuickFinderResult) => void;
  onOpenGuide: () => void;
  onOpenBriefing: () => void;
  onOpenCompare: () => void;
}

const THEME_ICONS: Record<Exclude<NavSectionId, 'home'>, typeof GitBranch> = {
  connect: GitBranch,
  'pay-hiring': Scale,
  organizations: Building2,
  groups: Users,
  'rights-data': ShieldCheck,
};

export function HomeLandingView({
  snapshot,
  departments,
  matrix,
  lang,
  pinnedCount,
  onSelectView,
  onSelectTheme,
  onExploreMatrixPair,
  onQuickFinderSelect,
  onOpenGuide,
  onOpenBriefing,
  onOpenCompare,
}: HomeLandingViewProps) {
  const [questionQuery, setQuestionQuery] = useState('');

  const themes = useMemo(() => getThemeSections(), []);

  const quickResults = useMemo(() => {
    const q = questionQuery.trim();
    if (!q) return null;
    const base = searchHubIndex(q, departments, lang);
    const lower = q.toLowerCase();
    const matchedThemes = SYSTEMIC_BARRIER_THEMES.filter((th) =>
      `${th.titleEn} ${th.titleFr} ${th.summaryEn} ${th.summaryFr} ${th.slugs.join(' ')}`
        .toLowerCase()
        .includes(lower)
    ).slice(0, 3);
    return { base: base.slice(0, 6), matchedThemes };
  }, [questionQuery, departments, lang]);

  const totalCpaStaff = useMemo(
    () =>
      departments
        .filter((d) => typeof d.employees === 'number' && d.employees > 0)
        .reduce((acc, d) => acc + (d.employees ?? 0), 0),
    [departments]
  );

  // Live Chart 1 Data: 2025 Salary Disproportionality Index (Bottom <$70K vs Top >$115K)
  const salaryPreviewRows = useMemo(() => {
    const dist = buildSalaryDistributionSeries(snapshot, 2025);
    const low = dist[0];
    const high = dist[dist.length - 1];
    if (!low || !high) return [];
    const groups: Array<{
      key: 'black' | 'indigenous' | 'pwd' | 'vm' | 'nonVm';
      en: string;
      fr: string;
    }> = [
      { key: 'black', en: 'Black', fr: 'Noirs' },
      { key: 'indigenous', en: 'Indigenous', fr: 'Autochtones' },
      { key: 'pwd', en: 'Disabilities', fr: 'Handicap' },
      { key: 'vm', en: 'Racialized', fr: 'Racisés' },
      { key: 'nonVm', en: 'Non-VM', fr: 'Non-MV' },
    ];
    return groups.map((g) => ({
      ...g,
      lowDi: low.values[g.key].di ?? 1,
      highDi: high.values[g.key].di ?? 1,
    }));
  }, [snapshot]);

  // Live Chart 2 Data: Hiring Bias (SNPS 2025) vs Discrimination (PSES 2024)
  const scatterPreview = useMemo(() => {
    const cell =
      matrix['snps_sta14a__pses_q65'] ||
      matrix['pses_q65__snps_sta14a'] ||
      Object.values(matrix).find((c) => c.r !== null && c.n >= 20 && c.xId !== c.yId);
    if (!cell || cell.points.length < 5) return null;
    const xs = cell.points.map((p) => p.x);
    const ys = cell.points.map((p) => p.y);
    return {
      cell,
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minY: Math.min(...ys),
      maxY: Math.max(...ys),
    };
  }, [matrix]);

  // Live Chart 3 Data: Workplace Discrimination & Harassment by Equity Group (PSES 2024)
  const groupSurveyRows = useMemo(() => {
    const g = snapshot.publicServiceBenchmark.psesGroups;
    const all = snapshot.publicServiceBenchmark.psesAll;
    const items: Array<{
      id: string;
      en: string;
      fr: string;
      disc: number | null;
      harass: number | null;
      isBench?: boolean;
    }> = [
      {
        id: 'black',
        en: 'Black',
        fr: 'Noirs',
        disc: g?.black?.Q65 ?? null,
        harass: g?.black?.Q58 ?? null,
      },
      {
        id: 'pwd',
        en: 'Disabilities',
        fr: 'Handicap',
        disc: g?.pwd?.Q65 ?? null,
        harass: g?.pwd?.Q58 ?? null,
      },
      {
        id: 'ind',
        en: 'Indigenous',
        fr: 'Autochtones',
        disc: g?.ind?.Q65 ?? null,
        harass: g?.ind?.Q58 ?? null,
      },
      {
        id: 'rac',
        en: 'Racialized',
        fr: 'Racisés',
        disc: g?.rac?.Q65 ?? null,
        harass: g?.rac?.Q58 ?? null,
      },
      {
        id: 'all',
        en: 'All Staff',
        fr: 'Tous',
        disc: all?.Q65 ?? null,
        harass: all?.Q58 ?? null,
        isBench: true,
      },
    ];
    return items.filter((r) => r.disc !== null || r.harass !== null);
  }, [snapshot]);

  const blackLow = salaryPreviewRows.find((r) => r.key === 'black')?.lowDi ?? 1.46;
  const blackHigh = salaryPreviewRows.find((r) => r.key === 'black')?.highDi ?? 0.59;
  const blackLowPctMore = Math.round((blackLow - 1) * 100);
  const blackHighPctLess = Math.round((1 - blackHigh) * 100);

  return (
    <div className="space-y-5" data-testid="home-landing-view">
      {/* ================================================================= */}
      {/* TOP HERO + SEARCH + 5 THEMED BUTTONS WITH SUB-DATASET SHORTCUTS   */}
      {/* ================================================================= */}
      <section className="gc-card overflow-hidden">
        <div className="gc-hero-banner px-5 py-4 sm:px-6 sm:py-5 space-y-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="max-w-2xl space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#173044] leading-tight">
                {t(
                  lang,
                  'See Where Federal Workplace Barriers Connect',
                  'Visualisez où les obstacles fédéraux se relient'
                )}
              </h1>
              <p className="text-xs sm:text-sm text-[#2d4d65] leading-relaxed">
                {t(
                  lang,
                  'Explore published data on workplace experiences, hiring and pay in the federal public service.',
                  'Explorez les données publiées sur les expériences au travail, la dotation et la rémunération dans la fonction publique fédérale.'
                )}
              </p>
            </div>

            {/* Compact Plain-Language Search */}
            <div className="relative w-full lg:w-96 shrink-0">
              <label htmlFor="home-investigate-input" className="sr-only">
                {t(lang, 'Search a department, topic, or group', 'Rechercher un ministère, un enjeu ou un groupe')}
              </label>
              <Search
                className="w-4 h-4 text-[#0a5795] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="home-investigate-input"
                type="search"
                value={questionQuery}
                onChange={(e) => setQuestionQuery(e.target.value)}
                placeholder={t(
                  lang,
                  'Search department (ESDC, CBSA), barrier, or group…',
                  'Chercher ministère (EDSC, ASFC), enjeu ou groupe…'
                )}
                className="w-full h-10 pl-9 pr-3 text-xs sm:text-sm text-[#173044] bg-white border border-[#2D6099] rounded-lg placeholder:text-[#486174]"
              />
            </div>
          </div>

          {quickResults && (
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
                  className="w-full text-left px-4 py-2.5 hover:bg-[#eaf3fb] flex items-center justify-between gap-3 cursor-pointer"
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
                    {t(lang, 'Open barrier →', 'Ouvrir →')}
                  </span>
                </button>
              ))}
              {quickResults.base.map((res) => (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => onQuickFinderSelect(res)}
                  className="w-full text-left px-4 py-2.5 hover:bg-[#eaf3fb] flex items-center justify-between gap-3 cursor-pointer"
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
                <div className="px-4 py-3 text-xs text-[#486174]">
                  {t(
                    lang,
                    'No direct matches found. Try an acronym (ESDC, CBSA, CSC) or click any themed button below.',
                    'Aucun résultat direct. Essayez un sigle (EDSC, ASFC, SCC) ou choisissez un thème ci-dessous.'
                  )}
                </div>
              )}
            </div>
          )}

          <section aria-labelledby="matrix-start-heading" data-testid="matrix-start" className="space-y-2 border-t border-[#b9cad8] pt-3">
            <h2 id="matrix-start-heading" className="text-sm font-bold text-[#173044]">
              {t(lang, 'Start with a question', 'Commencez par une question')}
            </h2>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <li className="min-w-0">
                <button type="button" onClick={() => onSelectView('builder')}
                  className="min-h-11 w-full rounded-md border border-[#2D6099] bg-white p-2.5 text-left hover:bg-[#eef5fb]">
                  <span className="block text-sm font-bold text-[#083c6b]">
                    {t(lang, 'Build your own chart', 'Créez votre graphique')}
                  </span>
                  <span className="block text-xs text-[#39556c]">
                    {t(lang, 'Try reported discrimination by organization in the 2024 employee survey.',
                      'Essayez la discrimination signalée par organisme dans le sondage de 2024 auprès des fonctionnaires.')}
                  </span>
                </button>
              </li>
              <li className="min-w-0">
                <button type="button" onClick={() => onSelectView('matrix')}
                  className="min-h-11 w-full rounded-md border border-[#2D6099] bg-white p-2.5 text-left hover:bg-[#eef5fb]">
                  <span className="block text-sm font-bold text-[#083c6b]">
                    {t(lang, 'Explore the full Matrix', 'Explorez la Matrice complète')}
                  </span>
                  <span className="block text-xs text-[#39556c]">
                    {t(lang, 'See whether reported harassment and discrimination tend to vary together.',
                      'Voyez si le harcèlement et la discrimination signalés tendent à varier ensemble.')}
                  </span>
                </button>
              </li>
              <li className="min-w-0">
                <button type="button" onClick={onOpenCompare}
                  className="min-h-11 w-full rounded-md border border-[#2D6099] bg-white p-2.5 text-left hover:bg-[#eef5fb]">
                  <span className="block text-sm font-bold text-[#083c6b]">
                    {t(lang, 'Compare departments', 'Comparez des ministères')}
                  </span>
                  <span className="block text-xs text-[#39556c]">
                    {t(lang, 'Pick two to four organizations and compare representation or survey responses.',
                      'Choisissez de deux à quatre organismes et comparez leur représentation ou leurs réponses aux sondages.')}
                  </span>
                </button>
              </li>
            </ul>
          </section>
        </div>

        {/* 5 THEMED NAVIGATION BUTTONS WITH CLICKABLE SUB-DATASET BUTTONS INSIDE EACH */}
        <div className="p-4 sm:p-5 bg-white">
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3"
            data-testid="themed-hub-grid"
          >
            {themes.map((theme) => {
              const Icon = THEME_ICONS[theme.id as Exclude<NavSectionId, 'home'>];
              const isCrimson = theme.accent === 'crimson';
              return (
                <div
                  key={theme.id}
                  className="rounded-xl border border-[#b9cad8] bg-[#f7fafd] hover:border-[#2D6099] transition-colors flex flex-col justify-between overflow-hidden"
                >
                  {/* Clickable Theme Header Button */}
                  <button
                    type="button"
                    onClick={() => onSelectView(theme.defaultView, theme.defaultEvidenceTab)}
                    className={`w-full text-left px-3.5 py-3 border-b border-[#d3e1ed] transition-colors cursor-pointer ${
                      isCrimson
                        ? 'bg-[#fdf4f5] hover:bg-[#fae7e9]'
                        : 'bg-[#eef5fb] hover:bg-[#e1edf8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-bold leading-snug ${
                          isCrimson ? 'text-[#88222d]' : 'text-[#083c6b]'
                        }`}
                      >
                        {lang === 'fr' ? theme.fr : theme.en}
                      </span>
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isCrimson ? 'text-[#B23844]' : 'text-[#2D6099]'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-[#39556c] leading-snug line-clamp-2">
                      {lang === 'fr' ? theme.descFr : theme.descEn}
                    </p>
                  </button>

                  {/* Sub-Dataset Mini-Buttons Directly Inside Each Themed Button */}
                  <div className="p-2.5 flex flex-col gap-1.5 flex-1">
                    {theme.subTabs.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => onSelectView(sub.view, sub.evidenceTab)}
                        className="group w-full text-left px-3 py-2 rounded-md bg-white hover:bg-[#eaf3fb] border border-[#d6e3ee] hover:border-[#2D6099] transition-colors cursor-pointer flex items-center justify-between gap-1.5"
                      >
                        <span className="text-sm font-semibold text-[#173044] group-hover:text-[#083c6b] truncate">
                          {lang === 'fr' ? sub.fr : sub.en}
                        </span>
                        <ArrowRight
                          className="w-3.5 h-3.5 text-[#0a5795] shrink-0 opacity-70 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3 LIVE VISUAL CHARTS — IMMEDIATE EVIDENCE AT A GLANCE             */}
      {/* ================================================================= */}
      <section aria-label={t(lang, 'Live visual highlights', 'Faits saillants visuels en direct')} className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#173044]">
              {t(lang, 'Key Findings You Can See Right Away', 'Constats clés visibles en un coup d’œil')}
            </h2>
            <p className="text-xs text-[#486174]">
              {t(
                lang,
                `Live charts from ${formatInt(departments.length, 'en')} organizations (${formatInt(totalCpaStaff, 'en')} CPA staff) · Click any visual to explore deeper.`,
                `Graphiques en direct de ${formatInt(departments.length, 'fr')} organisations (${formatInt(totalCpaStaff, 'fr')} employés APC) · Cliquez pour approfondir.`
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#0a5795]">
            <button
              type="button"
              onClick={onOpenCompare}
              className="hover:text-[#083c6b] hover:underline cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'Compare 2–4 departments', 'Comparer 2 à 4 ministères')}
            </button>
            <button
              type="button"
              onClick={onOpenBriefing}
              className="hover:text-[#083c6b] hover:underline cursor-pointer whitespace-nowrap"
            >
              {t(
                lang,
                `Saved briefings${pinnedCount > 0 ? ` (${pinnedCount})` : ''}`,
                `Dossiers enregistrés${pinnedCount > 0 ? ` (${pinnedCount})` : ''}`
              )}
            </button>
            <button
              type="button"
              onClick={onOpenGuide}
              className="hover:text-[#083c6b] hover:underline cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'How to read these charts', 'Comment lire ces graphiques')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4" data-testid="home-live-charts">
          {/* LIVE CHART 1: PAY LADDER DISPROPORTIONALITY (2025) */}
          <article className="gc-card p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#9c3442]">
                {t(lang, 'Pay Ladder · 2025 TBS Data', 'Échelle salariale · SCT 2025')}
              </div>
              <h3 className="text-base font-bold text-[#173044]">
                {t(lang, 'Who Reaches Top Pay ($115K+)?', 'Qui atteint les hauts salaires (115 k$+) ?')}
              </h3>
              <p className="text-sm text-[#39556c] leading-snug">
                {t(
                  lang,
                  `29 in 100 Black employees earn under $70K (vs. 20 expected), and ${blackHighPctLess}% fewer than expected reach top pay ($115K+).`,
                  `29 employés noirs sur 100 gagnent moins de 70 k$ (c. 20 attendus), et ${blackHighPctLess} % de moins que prévu atteignent 115 k$+.`
                )}
              </p>
            </div>

            <div className="bg-[#f8fbfd] border border-[#dde7ef] rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#486174]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#B23844] inline-block" aria-hidden="true" />
                  {t(lang, 'Lower pay (<$70K)', 'Bas salaire (<70 k$)')}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#2D6099] inline-block" aria-hidden="true" />
                  {t(lang, 'Top pay (>$115K)', 'Haut salaire (>115 k$)')}
                </span>
              </div>

              <svg
                viewBox="0 0 320 158"
                className="w-full h-auto block"
                role="img"
                aria-label={t(
                  lang,
                  '2025 Salary Disproportionality Index comparing lower pay versus top pay by equity group',
                  'Indice de disproportionnalité salariale 2025 comparant bas et hauts salaires par groupe'
                )}
              >
                {/* Reference Fair Share Line at DI = 1.00 */}
                {(() => {
                  const padL = 74;
                  const maxDi = 1.65;
                  const plotW = 212;
                  const x = (v: number) => padL + (Math.min(maxDi, v) / maxDi) * plotW;
                  const xOne = x(1.0);
                  return (
                    <>
                      <line
                        x1={xOne}
                        y1={4}
                        x2={xOne}
                        y2={138}
                        stroke="#173044"
                        strokeWidth="1.3"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={xOne}
                        y={152}
                        textAnchor="middle"
                        className="fill-[#173044] text-[9px] font-bold"
                      >
                        {t(lang, '1.00 Fair Share', '1,00 Équitable')}
                      </text>
                      {salaryPreviewRows.map((row, i) => {
                        const yBase = 8 + i * 26;
                        return (
                          <g key={row.key}>
                            <text
                              x={padL - 6}
                              y={yBase + 11}
                              textAnchor="end"
                              className="fill-[#173044] text-[10px] font-semibold"
                            >
                              {lang === 'fr' ? row.fr : row.en}
                            </text>
                            <rect
                              x={padL}
                              y={yBase}
                              width={Math.max(4, x(row.lowDi) - padL)}
                              height={9}
                              rx={2}
                              fill="#B23844"
                            >
                              <title>{`${lang === 'fr' ? row.fr : row.en} <$70K DI: ${row.lowDi.toFixed(2)}`}</title>
                            </rect>
                            <text
                              x={x(row.lowDi) + 4}
                              y={yBase + 8}
                              className="fill-[#7a1d26] text-[9px] font-bold"
                            >
                              {formatDec(row.lowDi, lang, 2)}
                            </text>
                            <rect
                              x={padL}
                              y={yBase + 11}
                              width={Math.max(4, x(row.highDi) - padL)}
                              height={9}
                              rx={2}
                              fill="#2D6099"
                            >
                              <title>{`${lang === 'fr' ? row.fr : row.en} >$115K DI: ${row.highDi.toFixed(2)}`}</title>
                            </rect>
                            <text
                              x={x(row.highDi) + 4}
                              y={yBase + 19}
                              className="fill-[#083c6b] text-[9px] font-bold"
                            >
                              {formatDec(row.highDi, lang, 2)}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </svg>
            </div>

            <button
              type="button"
              onClick={() => onSelectView('salary-di')}
              className="w-full py-2 px-3 rounded-lg bg-[#fdf2f3] hover:bg-[#fae2e5] border border-[#e5b3b8] text-xs font-bold text-[#88222d] flex items-center justify-between cursor-pointer transition-colors"
            >
              <span>{t(lang, 'Explore Salary Fairness (DI)', 'Explorer l’équité salariale (ID)')}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </article>

          {/* LIVE CHART 2: CROSS-DATASET CORRELATION SCATTER PREVIEW */}
          <article className="gc-card p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#0a5795]">
                {t(lang, 'Cross-Dataset Link · SNPS 2025 × PSES 2024', 'Lien inter-sources · SDNP 2025 × SAFF 2024')}
              </div>
              <h3 className="text-base font-bold text-[#173044]">
                {t(lang, 'Hiring Bias & Discrimination Move Together', 'Préjugés d’embauche et discrimination liés')}
              </h3>
              <p className="text-sm text-[#39556c] leading-snug">
                {scatterPreview?.cell.r != null
                  ? t(
                      lang,
                      `Across ${scatterPreview.cell.n} federal departments, higher perceived hiring bias tracks closely with higher workplace discrimination.`,
                      `Dans ${scatterPreview.cell.n} ministères, plus les préjugés d’embauche sont élevés, plus la discrimination au travail l’est aussi.`
                    )
                  : t(
                      lang,
                      'Each dot is a federal organization plotted across two independent surveys.',
                      'Chaque point représente une organisation fédérale selon deux sondages indépendants.'
                    )}
              </p>
            </div>

            <div className="bg-[#f8fbfd] border border-[#dde7ef] rounded-lg p-3">
              {scatterPreview ? (
                <svg
                  viewBox="0 0 320 176"
                  className="w-full h-auto block"
                  role="img"
                  aria-label={t(
                    lang,
                    'Scatter plot of federal departments comparing hiring bias versus discrimination',
                    'Nuage de points des ministères comparant préjugés d’embauche et discrimination'
                  )}
                >
                  {(() => {
                    const padL = 34;
                    const padR = 14;
                    const padT = 12;
                    const padB = 28;
                    const W = 320;
                    const H = 176;
                    const spanX = Math.max(1, scatterPreview.maxX - scatterPreview.minX);
                    const spanY = Math.max(1, scatterPreview.maxY - scatterPreview.minY);
                    const xP = (v: number) =>
                      padL + ((v - scatterPreview.minX) / spanX) * (W - padL - padR);
                    const yP = (v: number) =>
                      H - padB - ((v - scatterPreview.minY) / spanY) * (H - padT - padB);
                    const slope = scatterPreview.cell.slope;
                    const intercept = scatterPreview.cell.intercept;

                    return (
                      <>
                        {/* Subtle grid */}
                        <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#b9cad8" />
                        <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#b9cad8" />
                        {slope !== null && intercept !== null && (
                          <line
                            x1={xP(scatterPreview.minX)}
                            y1={yP(slope * scatterPreview.minX + intercept)}
                            x2={xP(scatterPreview.maxX)}
                            y2={yP(slope * scatterPreview.maxX + intercept)}
                            stroke="#B23844"
                            strokeWidth="2"
                            strokeDasharray="4 3"
                          />
                        )}
                        {scatterPreview.cell.points.map((pt) => (
                          <circle
                            key={pt.deptId}
                            cx={xP(pt.x)}
                            cy={yP(pt.y)}
                            r={4}
                            fill="#2D6099"
                            fillOpacity="0.78"
                            stroke="#ffffff"
                            strokeWidth="1"
                          >
                            <title>{`${lang === 'fr' ? pt.nameFr : pt.name}: ${pt.x}% / ${pt.y}%`}</title>
                          </circle>
                        ))}
                        <text
                          x={(padL + W - padR) / 2}
                          y={H - 7}
                          textAnchor="middle"
                          className="fill-[#486174] text-[9.5px] font-semibold"
                        >
                          {t(lang, 'Hiring Bias (SNPS 2025, %) →', 'Préjugés d’embauche (SDNP 2025, %) →')}
                        </text>
                        <text
                          x={11}
                          y={(padT + H - padB) / 2}
                          textAnchor="middle"
                          transform={`rotate(-90 11 ${(padT + H - padB) / 2})`}
                          className="fill-[#486174] text-[9.5px] font-semibold"
                        >
                          {t(lang, 'Discrimination (%)', 'Discrimination (%)')}
                        </text>
                      </>
                    );
                  })()}
                </svg>
              ) : (
                <div className="h-40 flex items-center justify-center text-xs text-[#486174]">
                  {t(lang, 'Open the Correlation Matrix to explore links.', 'Ouvrez la Matrice pour explorer les liens.')}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onExploreMatrixPair('snps_sta14a', 'pses_q65')}
              className="w-full py-2 px-3 rounded-lg bg-[#eaf3fb] hover:bg-[#dceaf8] border border-[#b7d3ec] text-xs font-bold text-[#083c6b] flex items-center justify-between cursor-pointer transition-colors"
            >
              <span>{t(lang, 'Open Interactive Correlation Matrix', 'Ouvrir la Matrice de corrélation')}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </article>

          {/* LIVE CHART 3: WORKPLACE BARRIER GAPS BY EQUITY GROUP (PSES 2024) */}
          <article className="gc-card p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#0a5795]">
                {t(lang, 'Employee Experiences · PSES 2024', 'Expériences au travail · SAFF 2024')}
              </div>
              <h3 className="text-base font-bold text-[#173044]">
                {t(lang, 'Hidden Gaps Across Equity Groups', 'Écarts cachés entre groupes d’équité')}
              </h3>
              <p className="text-sm text-[#39556c] leading-snug">
                {t(
                  lang,
                  'Public-service averages hide steep disparities in reported discrimination and harassment experienced by equity-deserving staff.',
                  'Les moyennes globales masquent de forts écarts de discrimination et de harcèlement vécus par les groupes en quête d’équité.'
                )}
              </p>
            </div>

            <div className="bg-[#f8fbfd] border border-[#dde7ef] rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#486174]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#B23844] inline-block" aria-hidden="true" />
                  {t(lang, 'Discrimination (Q65)', 'Discrimination (Q65)')}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#2D6099] inline-block" aria-hidden="true" />
                  {t(lang, 'Harassment (Q58)', 'Harcèlement (Q58)')}
                </span>
              </div>

              <svg
                viewBox="0 0 320 158"
                className="w-full h-auto block"
                role="img"
                aria-label={t(
                  lang,
                  '2024 PSES discrimination and harassment rates by equity group',
                  'Taux de discrimination et de harcèlement SAFF 2024 par groupe d’équité'
                )}
              >
                {(() => {
                  const padL = 74;
                  const plotW = 204;
                  const maxVal = Math.max(
                    30,
                    ...groupSurveyRows.flatMap((r) => [r.disc ?? 0, r.harass ?? 0])
                  );
                  const w = (v: number) => Math.max(3, (v / maxVal) * plotW);
                  return groupSurveyRows.map((row, i) => {
                    const yBase = 8 + i * 29;
                    return (
                      <g key={row.id}>
                        <text
                          x={padL - 6}
                          y={yBase + 12}
                          textAnchor="end"
                          className={`text-[10px] ${
                            row.isBench
                              ? 'fill-[#486174] font-bold'
                              : 'fill-[#173044] font-semibold'
                          }`}
                        >
                          {lang === 'fr' ? row.fr : row.en}
                        </text>
                        {row.disc !== null && (
                          <>
                            <rect
                              x={padL}
                              y={yBase}
                              width={w(row.disc)}
                              height={9}
                              rx={2}
                              fill={row.isBench ? '#7a91a3' : '#B23844'}
                            />
                            <text
                              x={padL + w(row.disc) + 4}
                              y={yBase + 8}
                              className="fill-[#7a1d26] text-[9px] font-bold"
                            >
                              {formatPct(row.disc, lang, 0)}
                            </text>
                          </>
                        )}
                        {row.harass !== null && (
                          <>
                            <rect
                              x={padL}
                              y={yBase + 11}
                              width={w(row.harass)}
                              height={9}
                              rx={2}
                              fill={row.isBench ? '#486174' : '#2D6099'}
                            />
                            <text
                              x={padL + w(row.harass) + 4}
                              y={yBase + 19}
                              className="fill-[#083c6b] text-[9px] font-bold"
                            >
                              {formatPct(row.harass, lang, 0)}
                            </text>
                          </>
                        )}
                      </g>
                    );
                  });
                })()}
              </svg>
            </div>

            <button
              type="button"
              onClick={() => onSelectView('barriers')}
              className="w-full py-2 px-3 rounded-lg bg-[#eaf3fb] hover:bg-[#dceaf8] border border-[#b7d3ec] text-xs font-bold text-[#083c6b] flex items-center justify-between cursor-pointer transition-colors"
            >
              <span>{t(lang, 'Compare All Equity Groups & 68+ Profiles', 'Comparer tous les groupes et 68+ profils')}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </article>
        </div>
      </section>

      {/* Concise Data Integrity Note */}
      <section className="px-1 text-xs text-[#486174]">
        <p>
          {t(
            lang,
            'Independent public-interest resource built from published Government of Canada datasets (TBS EE 2017–2025, PSES 2024, SNPS 2025, PSC, PBO). Survey years and workforce years remain separate, and privacy-suppressed values are never treated as zero.',
            'Ressource indépendante fondée sur les données publiées du gouvernement du Canada (SCT ÉE 2017–2025, SAFF 2024, SDNP 2025, CFP, DPB). Les années de sondage et d’effectif restent distinctes et les cellules supprimées ne valent jamais zéro.'
          )}
        </p>
      </section>
    </div>
  );
}
