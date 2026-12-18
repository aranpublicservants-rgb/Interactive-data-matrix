import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Database,
  Layers,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { Language, ViewTab } from '../types/equity';
import { t } from '../utils/i18n';
import {
  DATASET_ATLAS_ENTRIES,
  DATASET_DOMAINS,
  DatasetDomainId,
  filterDatasetAtlas,
  HUB_TOOL_CARDS,
  HubToolCard,
} from '../utils/hubDirectory';
import { EvidenceTabId } from '../utils/userFriendlyTools';

interface HubFeatureAndDatasetMapProps {
  lang: Language;
  defaultTab?: 'tools' | 'datasets';
  mode?: 'inline' | 'modal';
  open?: boolean;
  onClose?: () => void;
  onNavigate: (view: ViewTab, evidenceTab?: EvidenceTabId) => void;
  onOpenCompare: () => void;
  onOpenBriefing: () => void;
}

export function HubFeatureAndDatasetMap({
  lang,
  defaultTab = 'tools',
  mode = 'inline',
  open = true,
  onClose,
  onNavigate,
  onOpenCompare,
  onOpenBriefing,
}: HubFeatureAndDatasetMapProps) {
  const [activeTab, setActiveTab] = useState<'tools' | 'datasets'>(defaultTab);
  const [domainFilter, setDomainFilter] = useState<DatasetDomainId | 'all' | 'new'>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab, open]);

  useEffect(() => {
    if (mode !== 'modal' || !open || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, open, onClose]);

  const filteredDatasets = useMemo(
    () => filterDatasetAtlas(DATASET_ATLAS_ENTRIES, { domain: domainFilter, search }),
    [domainFilter, search]
  );

  const handleToolClick = (card: HubToolCard) => {
    if (mode === 'modal' && onClose) onClose();
    if (card.actionType === 'compare_modal') {
      onOpenCompare();
    } else if (card.actionType === 'briefing') {
      onOpenBriefing();
    } else {
      onNavigate(card.view, card.evidenceTab);
    }
  };

  const handleDatasetJump = (view: ViewTab, evidenceTab?: EvidenceTabId) => {
    if (mode === 'modal' && onClose) onClose();
    onNavigate(view, evidenceTab);
  };

  if (mode === 'modal' && !open) return null;

  const content = (
    <section
      aria-label={t(
        lang,
        'What you can do and all 50 verified datasets',
        'Fonctionnalités du carrefour et les 50 jeux de données vérifiés'
      )}
      className={
        mode === 'inline'
          ? 'gc-card gc-card-accent p-4 sm:p-5 space-y-4'
          : 'bg-white w-full max-w-5xl max-h-[88vh] flex flex-col border border-[#b9cad8] rounded-xl overflow-hidden shadow-xl'
      }
    >
      {/* Header + 2 Clear Mode Switcher Tabs */}
      <div
        className={
          mode === 'modal'
            ? 'gc-hero-banner border-b border-[#b9cad8] px-5 py-4 space-y-3 shrink-0'
            : 'space-y-3'
        }
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#0a5795]">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {t(
                  lang,
                  'Clear Directory · 9 Interactive Tools & 50 Verified Datasets',
                  'Répertoire clair · 9 outils interactifs et 50 jeux de données vérifiés'
                )}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#173044]">
              {t(
                lang,
                'Everything You Can Do Here — and Every Dataset Included',
                'Tout ce que vous pouvez faire ici — et chaque jeu de données inclus'
              )}
            </h2>
            <p className="text-xs text-[#486174] max-w-3xl leading-relaxed">
              {t(
                lang,
                'No hidden menus or guesswork. Pick a tool below by what you want to accomplish, or switch to the Dataset Atlas to see all 50 verified Government of Canada datasets (including 8 newly added datasets) and jump straight to any one.',
                'Aucun outil caché. Choisissez un outil selon votre objectif ou ouvrez l’Atlas des jeux pour consulter les 50 jeux de données officiels vérifiés (dont 8 nouveaux) et y accéder en un clic.'
              )}
            </p>
          </div>
          {mode === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t(lang, 'Close directory', 'Fermer le répertoire')}
              className="p-2 text-[#173044] bg-white/85 hover:bg-white border border-[#b9cad8] rounded-md cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label={t(lang, 'Choose Tools or Datasets view', 'Choisir Outils ou Jeux de données')}
          className="inline-flex flex-wrap items-center gap-1.5 p-1 bg-[#eaf3fb] border border-[#b9cad8] rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tools'}
            onClick={() => setActiveTab('tools')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-[0.42rem] transition-colors cursor-pointer ${
              activeTab === 'tools'
                ? 'bg-[#2D6099] text-white'
                : 'text-[#2d4d65] hover:text-[#083c6b] hover:bg-white/70'
            }`}
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {t(lang, 'What You Can Do (9 Tools)', 'Que puis-je faire? (9 outils)')}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'datasets'}
            onClick={() => setActiveTab('datasets')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-[0.42rem] transition-colors cursor-pointer ${
              activeTab === 'datasets'
                ? 'bg-[#2D6099] text-white'
                : 'text-[#2d4d65] hover:text-[#083c6b] hover:bg-white/70'
            }`}
          >
            <Database className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {t(
                lang,
                'All 50 Verified Datasets Included (8 New)',
                'Les 50 jeux vérifiés inclus (8 nouveaux)'
              )}
            </span>
          </button>
        </div>
      </div>

      {/* Body Area */}
      <div className={mode === 'modal' ? 'p-5 overflow-y-auto flex-1 space-y-4' : 'space-y-4'}>
        {activeTab === 'tools' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {HUB_TOOL_CARDS.map((card) => {
              const isHighlighted =
                card.id === 'tool-compare' || card.id === 'tool-deep-datasets';
              return (
                <article
                  key={card.id}
                  className={`flex flex-col justify-between gap-3 rounded-lg border p-3.5 transition-colors ${
                    isHighlighted
                      ? 'bg-[#f7fafd] border-[#2D6099] border-l-4 border-l-[#B23844]'
                      : 'bg-white border-[#d3e1ed] hover:border-[#2D6099]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wide ${
                          isHighlighted ? 'text-[#9c3442]' : 'text-[#0a5795]'
                        }`}
                      >
                        {lang === 'fr' ? card.tagFr : card.tagEn}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#173044] leading-snug">
                      {lang === 'fr' ? card.titleFr : card.titleEn}
                    </h3>
                    <p className="text-xs text-[#2d4d65] leading-relaxed">
                      {lang === 'fr' ? card.purposeFr : card.purposeEn}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#eaf3fb] flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#486174] leading-tight">
                      <strong className="text-[#173044]">
                        {t(lang, 'Best for: ', 'Utile pour : ')}
                      </strong>
                      {lang === 'fr' ? card.bestForFr : card.bestForEn}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToolClick(card)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-[0.42rem] shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      <span>{lang === 'fr' ? card.ctaFr : card.ctaEn}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Search + Domain Filter Chips */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-3.5 h-3.5 text-[#486174] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label={t(
                    lang,
                    'Search all 50 datasets by topic, year, or publisher',
                    'Rechercher parmi les 50 jeux de données'
                  )}
                  placeholder={t(
                    lang,
                    'Search 50 datasets (e.g. youth, disability, salary, NRC, cuts, 2025)…',
                    'Rechercher (ex. jeunesse, handicap, salaire, CNRC, coupures, 2025)…'
                  )}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#b9cad8] rounded-md text-[#173044] focus:outline-none focus:border-[#2D6099]"
                />
              </div>
              <div className="text-xs font-semibold text-[#173044] tabular-nums shrink-0">
                {t(
                  lang,
                  `Showing ${filteredDatasets.length} of ${DATASET_ATLAS_ENTRIES.length} verified datasets`,
                  `Affichage de ${filteredDatasets.length} sur ${DATASET_ATLAS_ENTRIES.length} jeux vérifiés`
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDomainFilter('all')}
                aria-pressed={domainFilter === 'all'}
                className={`px-2.5 py-1 text-xs font-semibold rounded border cursor-pointer ${
                  domainFilter === 'all'
                    ? 'bg-[#083c6b] text-white border-[#083c6b]'
                    : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099]'
                }`}
              >
                {t(lang, `All (${DATASET_ATLAS_ENTRIES.length})`, `Tous (${DATASET_ATLAS_ENTRIES.length})`)}
              </button>

              <button
                type="button"
                onClick={() => setDomainFilter('new')}
                aria-pressed={domainFilter === 'new'}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded border cursor-pointer ${
                  domainFilter === 'new'
                    ? 'bg-[#B23844] text-white border-[#B23844]'
                    : 'bg-[#fbf2f3] text-[#9c3442] border-[#d89aa1] hover:border-[#B23844]'
                }`}
              >
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span>{t(lang, 'Newly Added (8)', 'Nouveaux ajouts (8)')}</span>
              </button>

              {DATASET_DOMAINS.map((dom) => {
                const count = DATASET_ATLAS_ENTRIES.filter((d) => d.domain === dom.id).length;
                const active = domainFilter === dom.id;
                return (
                  <button
                    key={dom.id}
                    type="button"
                    onClick={() => setDomainFilter(dom.id)}
                    aria-pressed={active}
                    className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                      active
                        ? 'bg-[#2D6099] text-white border-[#2D6099] font-semibold'
                        : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099]'
                    }`}
                  >
                    {lang === 'fr' ? dom.fr : dom.en} ({count})
                  </button>
                );
              })}
            </div>

            {/* Dataset Cards Grid */}
            {filteredDatasets.length === 0 ? (
              <div className="border border-[#d3e1ed] bg-[#f7fafd] rounded-lg p-6 text-center text-xs text-[#486174]">
                {t(
                  lang,
                  'No datasets match that search. Try clearing the search box or choosing "All".',
                  'Aucun jeu ne correspond à cette recherche. Essayez d’effacer le filtre.'
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
                {filteredDatasets.map((ds) => {
                  const domMeta = DATASET_DOMAINS.find((d) => d.id === ds.domain);
                  return (
                    <div
                      key={ds.id}
                      className={`flex flex-col justify-between gap-2.5 rounded-lg border p-3 bg-white ${
                        ds.isNew
                          ? 'border-[#d89aa1] border-l-4 border-l-[#B23844]'
                          : 'border-[#d3e1ed]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                          <span className="font-bold uppercase tracking-wide text-[#0a5795]">
                            {domMeta ? (lang === 'fr' ? domMeta.fr : domMeta.en) : ds.domain}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {ds.isNew && (
                              <span className="px-1.5 py-0.5 font-bold uppercase text-white bg-[#B23844] rounded">
                                {t(lang, 'New', 'Nouveau')}
                              </span>
                            )}
                            <span className="font-semibold text-[#486174] tabular-nums">
                              {ds.years}
                            </span>
                          </div>
                        </div>

                        <h3 className="text-xs sm:text-[13px] font-bold text-[#173044] leading-snug">
                          {lang === 'fr' ? ds.titleFr : ds.titleEn}
                        </h3>

                        <p className="text-[11px] text-[#2d4d65] leading-relaxed">
                          {lang === 'fr' ? ds.plainSummaryFr : ds.plainSummaryEn}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#eaf3fb] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="text-[#486174] min-w-0 truncate">
                          <span className="font-semibold text-[#173044]">
                            {lang === 'fr' ? ds.publisherFr : ds.publisherEn}
                          </span>
                          {' · '}
                          <span>{lang === 'fr' ? ds.scopeFr : ds.scopeEn}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDatasetJump(ds.targetView, ds.targetEvidenceTab)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0a5795] bg-[#eaf3fb] hover:bg-[#2D6099] hover:text-white border border-[#b9cad8] rounded cursor-pointer transition-colors shrink-0"
                        >
                          <span>{t(lang, 'Open Dataset', 'Ouvrir')}</span>
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );

  if (mode === 'inline') return content;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'All Tools and 50 Datasets Directory', 'Répertoire des outils et 50 jeux')}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#173044]/55"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      {content}
    </div>
  );
}
