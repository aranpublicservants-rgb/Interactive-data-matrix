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
    if (sev === 'critical') return 'text-[#B91C1C]';
    if (sev === 'elevated') return 'text-[#B45309]';
    return 'text-[#0F766E]';
  };

  const categoryIcon = (cat: InsightCategory) => {
    if (cat === 'correlation') return <GitCompareArrows className="w-3.5 h-3.5 text-[#0F2942] shrink-0" aria-hidden="true" />;
    if (cat === 'anomaly') return <AlertTriangle className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" aria-hidden="true" />;
    return <Layers className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />;
  };

  return (
    <aside
      aria-label={t(lang, 'Smart Insights Panel', 'Panneau d’analyses automatisées')}
      className="bg-white border border-slate-200 rounded-lg flex flex-col"
    >
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#0F1D2E]">
            {t(lang, 'Smart Insights', 'Analyses intelligentes')}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            {t(
              lang,
              'Automated statistical scan of correlations, z-score anomalies, sector gaps, and hidden branch spikes.',
              'Analyse statistique automatique des corrélations, anomalies z, écarts sectoriels et pics par direction.'
            )}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={t(lang, 'Insight categories', 'Catégories d’analyses')}
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto"
        >
          {(
            [
              { id: 'all', en: 'All', fr: 'Tout' },
              { id: 'correlation', en: 'Correlations', fr: 'Corrélations' },
              { id: 'anomaly', en: 'Anomalies', fr: 'Anomalies' },
              { id: 'structural', en: 'Sectors & Pay', fr: 'Secteurs' },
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
                  ? 'bg-white text-[#0F2942] font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'fr' ? item.fr : item.en}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-slate-200 max-h-[760px] overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            {t(
              lang,
              'No statistical anomalies or signals match this category for the current filter selection. Broaden the sector or search filter to run cross-departmental analysis.',
              'Aucun signal statistique ne correspond à cette catégorie pour les filtres actuels. Élargissez le secteur ou la recherche.'
            )}
          </div>
        ) : (
          filtered.map((item) => (
            <article key={item.id} className="p-4 hover:bg-slate-50/70 transition-colors">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                {categoryIcon(item.category)}
                <span className={severityTone(item.severity)}>{severityLabel(item.severity)}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{lang === 'fr' ? item.contextTagFr : item.contextTag}</span>
              </div>

              <h3 className="mt-1.5 font-display text-sm font-semibold text-[#0F1D2E] leading-snug">
                {lang === 'fr' ? item.headlineFr : item.headline}
              </h3>

              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                {lang === 'fr' ? item.summaryFr : item.summary}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <span className="font-mono text-[11px] font-medium text-slate-700 tabular-nums">
                  {item.statLabel}
                </span>

                {item.action && (
                  <button
                    type="button"
                    onClick={() => onAction(item.action!)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2942] hover:underline whitespace-nowrap cursor-pointer"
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
