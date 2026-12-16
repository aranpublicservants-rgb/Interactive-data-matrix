import { Bookmark, Compass, Database, Scale, Search } from 'lucide-react';
import { Language } from '../types/equity';
import { t } from '../utils/i18n';

interface HubDockBarProps {
  lang: Language;
  pinnedCount: number;
  onOpenQuickFinder: () => void;
  onOpenDatasetAtlas: () => void;
  onOpenCompare: () => void;
  onOpenBriefing: () => void;
  onStartTour: () => void;
}

/**
 * Always-visible, clearly labeled Workspace Quick-Action Strip placed at the top of
 * every page so core Hub tools and all 50 datasets are immediately discoverable —
 * never hidden in thin utility headers or halfway down long pages.
 */
export function HubDockBar({
  lang,
  pinnedCount,
  onOpenQuickFinder,
  onOpenDatasetAtlas,
  onOpenCompare,
  onOpenBriefing,
  onStartTour,
}: HubDockBarProps) {
  return (
    <section
      aria-label={t(lang, 'Quick workspace tools', 'Outils rapides du carrefour')}
      className="no-print bg-white border border-[#b9cad8] rounded-xl px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xs"
    >
      <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#486174] hidden lg:block">
        {t(lang, 'Quick Tools', 'Outils rapides')}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 flex-1 lg:flex-initial">
        <button
          type="button"
          onClick={onOpenQuickFinder}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#173044] bg-[#f1f6f9] hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Search className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
          <span>{t(lang, 'Ask / Find Org', 'Rechercher')}</span>
        </button>

        <button
          type="button"
          onClick={onOpenDatasetAtlas}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-[0.48rem] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Database className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t(lang, 'All 50 Datasets & Tools', '50 jeux et outils')}</span>
        </button>

        <button
          type="button"
          onClick={onOpenCompare}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#9c3442] bg-[#fbf2f3] hover:bg-[#f4dfe2] border border-[#d89aa1] rounded-[0.48rem] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Scale className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t(lang, 'Compare 2 Depts', 'Comparer 2 ministères')}</span>
        </button>

        <button
          type="button"
          onClick={onOpenBriefing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Bookmark className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
          <span>{t(lang, 'My Briefing', 'Mon dossier')}</span>
          {pinnedCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-[#B23844] rounded-full tabular-nums">
              {pinnedCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onStartTour}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Compass className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t(lang, 'Guided Tour', 'Visite guidée')}</span>
        </button>
      </div>
    </section>
  );
}
