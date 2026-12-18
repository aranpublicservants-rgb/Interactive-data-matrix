import { useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { GcEquitySnapshot, Language } from '../types/equity';
import { t } from '../utils/i18n';

interface SourcesFooterProps {
  snapshot: GcEquitySnapshot;
  lang: Language;
}

type FooterModalTab = 'sources' | 'methodology' | 'contributors' | 'licensing';

export function SourcesFooter({ snapshot, lang }: SourcesFooterProps) {
  const [modalTab, setModalTab] = useState<FooterModalTab | null>(null);

  return (
    <>
      <footer className="mt-10 border-t border-[#b9cad8] bg-white">
        <div className="max-w-[1260px] mx-auto px-3 sm:px-6 py-6 space-y-3 text-xs text-[#486174]">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="max-w-2xl space-y-1.5">
              <p className="font-bold text-[#173044]">
                {t(
                  lang,
                  'GC Equity / Équité-GC — Anti-Racism Ambassadors Network (ARAN / RAAR). Independent public-interest resource using published Government of Canada data. Not an official Government of Canada website.',
                  'Équité-GC / GC Equity — Réseau des ambassadeurs antiracisme (RAAR / ARAN). Ressource indépendante d’intérêt public utilisant des données publiées du gouvernement du Canada. Ce site n’est pas un site officiel du gouvernement du Canada.'
                )}
              </p>
              <p className="leading-relaxed text-[#2d4d65]">
                {t(
                  lang,
                  'Original software under the MIT License; original analytical content under CC BY 4.0; Government of Canada data under the Open Government Licence – Canada. Includes Disproportionality Index methodology and analysis originally developed by Dr. Martin Nicholas, Catalina Albury, Brittny Vongdara, and Shamir Kanji.',
                  'Code source original sous licence MIT; contenu analytique original sous licence CC BY 4.0; données du gouvernement du Canada sous la Licence du gouvernement ouvert – Canada. Inclut la méthodologie et l’analyse de l’indice de disproportionnalité élaborées par le Dr Martin Nicholas, Catalina Albury, Brittny Vongdara et Shamir Kanji.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 lg:shrink-0 min-w-0">
              <button
                type="button"
                onClick={() => setModalTab('sources')}
                className="font-semibold text-[#0a5795] hover:text-[#083c6b] underline underline-offset-2 cursor-pointer"
              >
                {t(lang, 'Sources', 'Sources')}
              </button>
              <span aria-hidden="true" className="text-[#b9cad8]">|</span>
              <button
                type="button"
                onClick={() => setModalTab('methodology')}
                className="font-semibold text-[#0a5795] hover:text-[#083c6b] underline underline-offset-2 cursor-pointer"
              >
                {t(lang, 'Methodology', 'Méthodologie')}
              </button>
              <span aria-hidden="true" className="text-[#b9cad8]">|</span>
              <button
                type="button"
                onClick={() => setModalTab('contributors')}
                className="font-semibold text-[#0a5795] hover:text-[#083c6b] underline underline-offset-2 cursor-pointer"
              >
                {t(lang, 'Contributors', 'Contributions')}
              </button>
              <span aria-hidden="true" className="text-[#b9cad8]">|</span>
              <button
                type="button"
                onClick={() => setModalTab('licensing')}
                className="font-semibold text-[#0a5795] hover:text-[#083c6b] underline underline-offset-2 cursor-pointer"
              >
                {t(lang, 'Licensing', 'Licences')}
              </button>
              <span aria-hidden="true" className="text-[#b9cad8]">|</span>
              <a
                href={`https://aranpublicservants-rgb.github.io/aran-raar/?lang=${lang}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#0a5795] hover:text-[#083c6b] underline underline-offset-2"
              >
                <span>{t(lang, 'ARAN', 'RAAR')}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <span aria-hidden="true" className="text-[#b9cad8]">|</span>
              <a
                href="#workspace-top"
                className="font-semibold text-[#0a5795] hover:text-[#083c6b] underline underline-offset-2"
              >
                {t(lang, 'Back to top', 'Haut de page')}
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Discreet Governance, Attribution & Licensing Modal */}
      {modalTab && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t(
            lang,
            'Sources, Methodology, Contributors and Licensing',
            'Sources, méthodologie, contributions et licences'
          )}
          className="fixed inset-0 z-50 bg-[#0b1f30]/55 flex items-center justify-center p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalTab(null);
          }}
        >
          <div className="bg-white border border-[#b9cad8] rounded-xl shadow-xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 py-3.5 bg-[#f4f8fb] border-b border-[#d3e1ed] flex items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5" role="tablist">
                {(
                  [
                    { id: 'sources', en: 'Sources', fr: 'Sources' },
                    { id: 'methodology', en: 'Methodology', fr: 'Méthodologie' },
                    { id: 'contributors', en: 'Contributors', fr: 'Contributions' },
                    { id: 'licensing', en: 'Licensing', fr: 'Licences' },
                  ] as Array<{ id: FooterModalTab; en: string; fr: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={modalTab === tab.id}
                    onClick={() => setModalTab(tab.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                      modalTab === tab.id
                        ? 'bg-[#2D6099] text-white'
                        : 'text-[#2d4d65] hover:bg-[#e4eff9]'
                    }`}
                  >
                    {lang === 'fr' ? tab.fr : tab.en}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setModalTab(null)}
                aria-label={t(lang, 'Close dialog', 'Fermer la fenêtre')}
                className="p-1.5 text-[#2d4d65] hover:text-[#173044] hover:bg-[#e4eff9] rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto text-xs text-[#2d4d65] leading-relaxed space-y-4">
              {modalTab === 'sources' && (
                <div className="space-y-3">
                  <h2 className="font-display text-base font-bold text-[#173044]">
                    {t(lang, 'Published Data Sources', 'Sources de données publiées')}
                  </h2>
                  <p>
                    {t(
                      lang,
                      'All visualizations rely exclusively on published federal public-service datasets (Treasury Board of Canada Secretariat, Public Service Commission, PSES, SNPS, Parliamentary Budget Officer, GC InfoBase, and oversight bodies).',
                      'Toutes les visualisations reposent exclusivement sur des jeux de données publiés de la fonction publique fédérale (SCT, CFP, SAFF, SDNP, DPB, InfoBase GC et organismes de surveillance).'
                    )}
                  </p>
                  <ul className="space-y-1.5">
                    {snapshot.sources.slice(0, 12).map((src) => (
                      <li key={src.u} className="flex items-start justify-between gap-2 border-b border-[#edf3f8] pb-1.5">
                        <div>
                          <div className="font-semibold text-[#173044]">
                            {lang === 'fr' ? src.nf : src.n}
                          </div>
                          <div className="text-[11px] text-[#546e82]">{src.d}</div>
                        </div>
                        <a
                          href={src.u}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#0a5795] font-semibold hover:underline shrink-0"
                        >
                          <span>{t(lang, 'Open', 'Ouvrir')}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                  <a
                    href={`https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/sources.html?lang=${lang}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#0a5795] hover:underline"
                  >
                    <span>
                      {t(lang, 'View complete GC Equity source catalogue', 'Consulter le catalogue complet des sources Équité-GC')}
                    </span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
              )}

              {modalTab === 'methodology' && (
                <div className="space-y-3">
                  <h2 className="font-display text-base font-bold text-[#173044]">
                    {t(lang, 'Analytical & Methodological Safeguards', 'Garde-fous analytiques et méthodologiques')}
                  </h2>
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li>
                      {t(
                        lang,
                        'Population & year separation: Core Public Administration (CPA) aggregates (e.g., salary distributions, DI) are never attributed to individual departments or separate agencies.',
                        'Séparation des univers et années : les données agrégées de l’APC (ex. tranches salariales, ID) ne sont jamais attribuées à des ministères précis.'
                      )}
                    </li>
                    <li>
                      {t(
                        lang,
                        'Suppression integrity: Official TBS/PSES privacy suppressions remain null/suppressed and are never plotted or exported as 0.',
                        'Intégrité des suppressions : les cellules supprimées pour confidentialité restent nulles et ne sont jamais converties en 0.'
                      )}
                    </li>
                    <li>
                      {t(
                        lang,
                        'Statistical guardrails: Cross-dataset comparisons run an automatic compatibility check before calculating Pearson r and Spearman ρ. Overlapping equity groups or cross-scope comparisons are either descriptive-only or blocked.',
                        'Garde-fous statistiques : un vérificateur automatique contrôle la compatibilité avant de calculer r de Pearson et ρ de Spearman. Les comparaisons invalides sont bloquées ou limitées au mode descriptif.'
                      )}
                    </li>
                    <li>
                      {t(
                        lang,
                        'Disproportionality Index (DI) interpretation: DI > 1.00 in lower salary tiers indicates higher concentration in lower-paid roles, not an advantage. Estimated medians reflect base salary only and are not observed individual medians. Non-Visible Minorities is not equivalent to White employees.',
                        'Interprétation de l’ID : ID > 1,00 dans les tranches inférieures indique une surconcentration dans les bas salaires, non un avantage. Les médianes estimées portent sur le salaire de base seulement. Non-minorités visibles ≠ personnes blanches.'
                      )}
                    </li>
                  </ul>
                </div>
              )}

              {modalTab === 'contributors' && (
                <div className="space-y-3">
                  <h2 className="font-display text-base font-bold text-[#173044]">
                    {t(lang, 'Contributors & Original Research Attribution', 'Contributions et reconnaissance de la recherche originale')}
                  </h2>
                  <p>
                    {t(
                      lang,
                      'The Salary Distribution and Disproportionality Index (DI) analytical suite integrates and permanently recognizes the foundational public-interest research created by the Employment Equity research team:',
                      'La suite sur la distribution salariale et l’indice de disproportionnalité (ID) intègre et reconnaît de façon permanente la recherche d’intérêt public créée par l’équipe Équité en matière d’emploi :'
                    )}
                  </p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>
                      <strong>Dr. Martin Nicholas</strong> —{' '}
                      {t(lang, 'Disproportionality Index (DI) methodology and analytical guidance', 'Méthodologie de l’indice de disproportionnalité (ID) et orientation analytique')}
                    </li>
                    <li>
                      <strong>Catalina Albury</strong> —{' '}
                      {t(lang, 'Original analysis website development and maintenance', 'Développement et maintenance du site d’analyse original')}
                    </li>
                    <li>
                      <strong>Brittny Vongdara</strong> —{' '}
                      {t(lang, 'Visualization feedback and French translation', 'Rétroaction visuelle et traduction française')}
                    </li>
                    <li>
                      <strong>Shamir Kanji</strong> —{' '}
                      {t(lang, 'Analytical feedback and advocacy', 'Rétroaction analytique et plaidoyer')}
                    </li>
                  </ul>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {[
                      { label: 'employment-equity.github.io', href: 'https://employment-equity.github.io/' },
                      { label: 'Visualizations', href: 'https://employment-equity.github.io/Visualizations.html' },
                      { label: 'DI Methodology', href: 'https://employment-equity.github.io/DI.html' },
                      { label: 'FAQ', href: 'https://employment-equity.github.io/FAQ.html' },
                      { label: 'GitHub Repository', href: 'https://github.com/Employment-Equity/employment-equity.github.io' },
                    ].map((l) => (
                      <a
                        key={l.href}
                        href={l.href}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#f1f6fb] border border-[#c7dbed] rounded text-[#0a5795] font-semibold hover:bg-[#e1edf7]"
                      >
                        <span>{l.label}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {modalTab === 'licensing' && (
                <div className="space-y-3">
                  <h2 className="font-display text-base font-bold text-[#173044]">
                    {t(lang, 'Differentiated Open Licensing Framework', 'Cadre de licences ouvertes différencié')}
                  </h2>
                  <p>
                    {t(
                      lang,
                      'Different components of this platform carry distinct licences so reuse rights and official data terms remain legally accurate:',
                      'Les différentes composantes de cette plateforme relèvent de licences distinctes afin de respecter les droits de réutilisation et les conditions officielles des données :'
                    )}
                  </p>
                  <div className="space-y-2.5">
                    <div className="border border-[#dce6ef] rounded-lg p-3 bg-[#f8fbfd]">
                      <div className="font-bold text-[#173044]">
                        1. {t(lang, 'Original Software & Interactive Visualizations — MIT License', 'Code source original et visualisations interactives — Licence MIT')}
                      </div>
                      <p className="mt-0.5">
                        {t(
                          lang,
                          'Original source code, analytical modules, and interface components created for the Interactive Data Matrix are provided under the MIT License.',
                          'Le code source original, les modules analytiques et les composants d’interface de la Matrice interactive sont offerts sous licence MIT.'
                        )}{' '}
                        <a
                          href="https://opensource.org/license/mit"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0a5795] underline font-semibold"
                        >
                          opensource.org/license/mit
                        </a>
                      </p>
                    </div>
                    <div className="border border-[#dce6ef] rounded-lg p-3 bg-[#f8fbfd]">
                      <div className="font-bold text-[#173044]">
                        2. {t(lang, 'Original Written Content & Analytical Commentary — CC BY 4.0', 'Contenu rédactionnel original et commentaires — CC BY 4.0')}
                      </div>
                      <p className="mt-0.5">
                        {t(
                          lang,
                          'Eligible original explanatory copy, methodological summaries, and plain-language documentation are shared under Creative Commons Attribution 4.0 International (CC BY 4.0).',
                          'Les textes explicatifs originaux, synthèses méthodologiques et documents en langage clair sont partagés sous licence Creative Commons Attribution 4.0 International (CC BY 4.0).'
                        )}{' '}
                        <a
                          href="https://creativecommons.org/licenses/by/4.0/"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0a5795] underline font-semibold"
                        >
                          creativecommons.org/licenses/by/4.0/
                        </a>
                      </p>
                    </div>
                    <div className="border border-[#dce6ef] rounded-lg p-3 bg-[#f8fbfd]">
                      <div className="font-bold text-[#173044]">
                        3. {t(lang, 'Government of Canada Datasets — Open Government Licence – Canada', 'Jeux de données du gouvernement du Canada — Licence du gouvernement ouvert – Canada')}
                      </div>
                      <p className="mt-0.5">
                        {t(
                          lang,
                          'Underlying TBS, PSC, PSES, SNPS, PBO, and Statistics Canada data remain subject to Crown copyright and the Open Government Licence – Canada.',
                          'Les données sous-jacentes du SCT, de la CFP, du SAFF, du SDNP, du DPB et de Statistique Canada demeurent assujetties au droit d’auteur de la Couronne et à la Licence du gouvernement ouvert – Canada.'
                        )}{' '}
                        <a
                          href="https://open.canada.ca/en/open-government-licence-canada"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0a5795] underline font-semibold"
                        >
                          open.canada.ca/en/open-government-licence-canada
                        </a>
                      </p>
                    </div>
                    <div className="border border-[#dce6ef] rounded-lg p-3 bg-[#f8fbfd]">
                      <div className="font-bold text-[#173044]">
                        4. {t(lang, 'Third-Party Open-Source Research — Employment Equity Team (MIT)', 'Recherche open source tierce — Équipe Équité en matière d’emploi (MIT)')}
                      </div>
                      <p className="mt-0.5">
                        {t(
                          lang,
                          'The original employment-equity.github.io repository by Catalina Albury, Dr. Martin Nicholas, Brittny Vongdara, and Shamir Kanji is licensed under the MIT License; its original attribution and methodological definitions are preserved verbatim.',
                          'Le dépôt original employment-equity.github.io de Catalina Albury, Dr Martin Nicholas, Brittny Vongdara et Shamir Kanji est publié sous licence MIT; son attribution et ses définitions méthodologiques sont intégralement préservées.'
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
