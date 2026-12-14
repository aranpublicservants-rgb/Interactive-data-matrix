import { useState } from 'react';
import { ArrowUpRight, AlertTriangle, GitCompareArrows, Layers } from 'lucide-react';
import { InsightCategory, Language, SmartInsight } from '../types/equity';
import { t } from '../utils/i18n';

interface SmartInsightsPanelProps {
  insights: SmartInsight[];
  lang: Language;
  onAction: (action: NonNullable<SmartInsight['action']>) => void;
}

type InsightTab = 'all' | 'correlation' | 'anomaly' | 'structural';

export function SmartInsightsPanel({ insights, lang, onAction }: SmartInsightsPanelProps) {
  const [tab, setTab] = useState<InsightTab>('all');

  const filtered = insights.filter((item) => {
    if (tab === 'all') return true;
    if (tab === 'correlation') return item.category === 'correlation';
    if (tab === 'anomaly') return item.category === 'anomaly';
    return item.category === 'sector' || item.category === 'branch' || item.category === 'timeline';
  });

  const severityLabel = (sev: SmartInsight['severity']) => {
    if (sev === 'critical') return t(lang, 'High priority', 'Priorité élevée');
    if (sev === 'elevated') return t(lang, 'Elevated', 'Élevé');
    return t(lang, 'Notable', 'Notable');
  };

  const severityTone = (sev: SmartInsight['severity']) => {
    if (sev === 'critical') return 'text-[#9c3442] font-semibold';
    if (sev === 'elevated') return 'text-[#0a5795] font-semibold';
    return 'text-[#486174] font-semibold';
  };

  const categoryIcon = (cat: InsightCategory) => {
    if (cat === 'correlation') return <GitCompareArrows className="w-3.5 h-3.5 text-[#2D6099] shrink-0" aria-hidden="true" />;
    if (cat === 'anomaly') return <AlertTriangle className="w-3.5 h-3.5 text-[#9c3442] shrink-0" aria-hidden="true" />;
    return <Layers className="w-3.5 h-3.5 text-[#486174] shrink-0" aria-hidden="true" />;
  };

  return (
    <aside
      aria-label={t(lang, 'Plain-Language Insights Panel', 'Panneau d’analyses en langage clair')}
      className="gc-card-accent flex flex-col"
    >
      <div className="p-4 border-b border-[#d3e1ed] space-y-3 bg-[#f1f6f9]/70">
        <div>
          <h2 className="font-display text-base font-bold text-[#173044]">
            {t(lang, 'Plain-Language Insights', 'Analyses en langage clair')}
          </h2>
          <p className="mt-0.5 text-xs text-[#486174]">
            {t(
              lang,
              'Key patterns, standout departments, and hidden branch gaps detected automatically from the active filters.',
              'Tendances clés, ministères marquants et écarts cachés par direction détectés automatiquement selon vos filtres.'
            )}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={t(lang, 'Insight categories', 'Catégories d’analyses')}
          className="flex items-center gap-1 p-1 bg-[#eaf3fb] border border-[#b9cad8] rounded-md overflow-x-auto"
        >
          {(
            [
              { id: 'all', en: 'All', fr: 'Tout' },
              { id: 'correlation', en: 'Links', fr: 'Liens' },
              { id: 'anomaly', en: 'Standouts', fr: 'Cas marquants' },
              { id: 'structural', en: 'Branches & Sectors', fr: 'Directions et secteurs' },
            ] as Array<{ id: InsightTab; en: string; fr: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'bg-[#2D6099] text-white font-semibold'
                  : 'text-[#2d4d65] hover:text-[#173044]'
              }`}
            >
              {lang === 'fr' ? item.fr : item.en}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-[#d3e1ed] max-h-[760px] overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#486174]">
            {t(
              lang,
              'No barrier signals match this category for the current filter selection. Broaden the sector or search filter to run cross-departmental analysis.',
              'Aucun signal ne correspond à cette catégorie pour les filtres actuels. Élargissez le secteur ou la recherche.'
            )}
          </div>
        ) : (
          filtered.map((item) => (
            <article key={item.id} className="p-4 hover:bg-[#f1f6f9]/70 transition-colors">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#486174]">
                {categoryIcon(item.category)}
                <span className={severityTone(item.severity)}>{severityLabel(item.severity)}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{lang === 'fr' ? item.contextTagFr : item.contextTag}</span>
              </div>

              <h3 className="mt-1.5 font-display text-sm font-semibold text-[#173044] leading-snug">
                {lang === 'fr' ? item.headlineFr : item.headline}
              </h3>

              <p className="mt-1.5 text-xs text-[#2d4d65] leading-relaxed">
                {lang === 'fr' ? item.summaryFr : item.summary}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#eaf3fb]">
                <span className="font-mono text-[11px] font-medium text-[#173044] tabular-nums">
                  {item.statLabel}
                </span>

                {item.action && (
                  <button
                    type="button"
                    onClick={() => onAction(item.action!)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0a5795] hover:text-[#083c6b] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    <span>{lang === 'fr' ? item.action.labelFr : item.action.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </aside>
  );
}
