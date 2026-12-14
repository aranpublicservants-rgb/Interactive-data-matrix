import { ExternalLink } from 'lucide-react';
import { GcEquitySnapshot, Language } from '../types/equity';
import { t } from '../utils/i18n';

interface SourcesFooterProps {
  snapshot: GcEquitySnapshot;
  lang: Language;
}

export function SourcesFooter({ snapshot, lang }: SourcesFooterProps) {
  return (
    <footer className="mt-10 border-t border-slate-200 bg-white">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-4 text-xs text-slate-600">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl space-y-1">
            <p className="font-medium text-[#0F1D2E]">
              {t(
                lang,
                'Independent companion analytics page built for GC-Equity-Equite-GC.',
                'Page d’analyse complémentaire indépendante conçue pour Équité-GC.'
              )}
            </p>
            <p className="leading-relaxed">
              {t(
                lang,
                'All metrics come directly from published Government of Canada datasets hosted on GC-Equity-Equite-GC (TBS Employment Equity 2017–2025, PSES 2022 & 2024, SNPS 2025, Salary Disproportionality Index 2017–2025, and PSES Branch Q65 extracts). Populations, suppression rules, and reference periods vary by publisher. Not an official Government of Canada website.',
                'Tous les indicateurs proviennent directement des jeux de données publiés par le gouvernement du Canada et hébergés sur Équité-GC (SCT 2017–2025, SAFF 2022 et 2024, SDIP 2025, indice de disproportionnalité salariale 2017–2025 et extraits par direction Q65). Ce site n’est pas un site officiel du gouvernement du Canada.'
              )}
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
            <a
              href={`https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/sources.html?lang=${lang}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#0F2942] hover:underline"
            >
              <span>{t(lang, 'Source register & methodology on GC Equity', 'Registre des sources et méthodologie')}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
              {snapshot.meta.departmentCount} {t(lang, 'organizations', 'organisations')} ·{' '}
              {snapshot.meta.departmentsWithPses} PSES · {snapshot.meta.departmentsWithSnps} SNPS ·{' '}
              {snapshot.meta.departmentsWithBranches} {t(lang, 'branch profiles', 'profils directions')}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
