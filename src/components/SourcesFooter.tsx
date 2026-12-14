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
                'Built as an interactive visual companion for GC Equity (GC-Equity-Equite-GC) and the Anti-Racism Ambassadors Network (ARAN). Figures are drawn directly from 20 published federal datasets covering workforce representation (2017–2025), Public Service Employee Surveys (2019–2024), 68 intersectional groups, 15 disability types, workplace accommodations, the 2025 Hiring Fairness Survey, salary bands, Call to Action reports, 2026–27 Departmental Plans, 2SLGBTQIA+ experience, official languages, student hiring, harassment prevention, recourse tribunals, and 1,297 branch comparisons.',
                'Conçu comme compagnon visuel interactif pour Équité-GC (GC-Equity-Equite-GC) et le Réseau des ambassadeurs antiracisme (RAAR). Chaque chiffre provient directement des 20 jeux de données fédéraux publiés sur Équité-GC.'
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
              {snapshot.datasetCatalogue?.length || 20} {t(lang, 'datasets', 'jeux')} ·{' '}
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
