import { ExternalLink } from 'lucide-react';
import { GcEquitySnapshot, Language } from '../types/equity';
import { t } from '../utils/i18n';

interface SourcesFooterProps {
  snapshot: GcEquitySnapshot;
  lang: Language;
}

export function SourcesFooter({ snapshot, lang }: SourcesFooterProps) {
  return (
    <footer className="mt-10 border-t border-[#b9cad8] bg-white">
      <div className="max-w-[1260px] mx-auto px-3 sm:px-6 py-6 space-y-4 text-xs text-[#486174]">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <p className="font-bold text-[#173044]">
              {t(
                lang,
                'Independent resource using published Government of Canada data. Not an official Government of Canada website.',
                'Ressource indépendante utilisant des données publiées du gouvernement du Canada. Ce site n’est pas un site officiel du gouvernement du Canada.'
              )}
            </p>
            <p className="leading-relaxed text-[#2d4d65]">
              {t(
                lang,
                'A companion to GC Equity and the Anti-Racism Ambassadors Network. It brings together published federal results on representation, staffing, pay and workplace experience. Comparisons describe the available data and do not establish causes.',
                'Un outil complémentaire à Équité-GC et au Réseau des ambassadeurs de l’antiracisme. Il réunit des résultats fédéraux sur la représentation, la dotation, la rémunération et le vécu au travail. Les comparaisons décrivent les données disponibles sans établir de liens de cause à effet.'
              )}
            </p>
          </div>

          <div className="flex flex-col lg:items-end gap-2 lg:shrink-0 min-w-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <a
                href={`https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/sources.html?lang=${lang}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#0a5795] hover:text-[#083c6b] underline underline-offset-2"
              >
                <span>{t(lang, 'Where the data come from', 'Provenance des données')}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <a
                href={`https://aranpublicservants-rgb.github.io/aran-raar/?lang=${lang}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#0a5795] hover:text-[#083c6b] underline underline-offset-2"
              >
                <span>{t(lang, 'Anti-Racism Ambassadors Network (ARAN)', 'Réseau des ambassadeurs antiracisme (RAAR)')}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <a
                href="#workspace-top"
                className="font-semibold text-[#0a5795] hover:text-[#083c6b] underline underline-offset-2"
              >
                {t(lang, 'Back to top', 'Haut de page')}
              </a>
            </div>
            <div className="text-[11px] text-[#486174] tabular-nums">
              {snapshot.datasetCatalogue?.length ?? 0} {t(lang, 'datasets', 'jeux')} ·{' '}
              {snapshot.meta.departmentCount} {t(lang, 'organizations', 'organisations')} ·{' '}
              {snapshot.meta.departmentsWithPses} {t(lang, 'employee surveys', 'sondages employés')} ·{' '}
              {snapshot.meta.departmentsWithSnps} {t(lang, 'hiring surveys', 'sondages dotation')} ·{' '}
              {snapshot.meta.departmentsWithBranches} {t(lang, 'branch datasets', 'jeux par direction')}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
