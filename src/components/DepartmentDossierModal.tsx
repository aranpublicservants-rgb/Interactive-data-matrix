import { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { DepartmentRecord, Language } from '../types/equity';
import { t } from '../utils/i18n';

interface DepartmentDossierModalProps {
  department: DepartmentRecord | null;
  lang: Language;
  onClose: () => void;
}

const KEY_PSES_QUESTIONS: Array<{ code: string; en: string; fr: string; higherIsBad: boolean }> = [
  { code: 'Q65', en: 'Discrimination (past 12 mos)', fr: 'Discrimination (12 derniers mois)', higherIsBad: true },
  { code: 'Q58', en: 'Harassment (past 12 mos)', fr: 'Harcèlement (12 derniers mois)', higherIsBad: true },
  { code: 'Q42', en: 'Formal recourse without reprisal', fr: 'Recours officiel sans représailles', higherIsBad: false },
  { code: 'Q24', en: 'Safe speaking about racism', fr: 'Parler de racisme sans crainte', higherIsBad: false },
  { code: 'Q45', en: 'Opportunities for promotion', fr: 'Possibilités de promotion', higherIsBad: false },
  { code: 'Q49', en: 'Anti-racism initiatives', fr: 'Initiatives antiracisme', higherIsBad: false },
];

export function DepartmentDossierModal({
  department,
  lang,
  onClose,
}: DepartmentDossierModalProps) {
  useEffect(() => {
    if (!department) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [department, onClose]);

  if (!department) return null;

  const historyYears = Object.keys(department.repHistory || {}).sort();
  const snpsAll =
    department.snps2025?.all && typeof department.snps2025.all !== 'string'
      ? department.snps2025.all
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dossier-title"
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">
              {department.sector}
              {department.acronym ? ` · ${department.acronym}` : ''}
              {department.employees
                ? ` · ${department.employees.toLocaleString()} ${t(lang, 'employees (2025)', 'employés (2025)')}`
                : ''}
            </div>
            <h2 id="dossier-title" className="mt-0.5 font-display text-lg font-bold text-[#0F1D2E]">
              {lang === 'fr' ? department.nameFr : department.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'Close department dossier', 'Fermer le dossier')}
            className="p-2 text-slate-500 hover:text-[#0F1D2E] hover:bg-slate-100 rounded-md cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-6 text-xs">
          {department.note && (
            <p className="text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3">
              {department.note}
            </p>
          )}

          {/* 2025 Representation vs WFA */}
          <section className="space-y-2.5">
            <h3 className="font-display text-sm font-bold text-[#0F1D2E]">
              {t(lang, '2025 Workforce Representation vs. WFA', 'Représentation 2025 c. DMT')}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  { k: 'w', en: 'Women', fr: 'Femmes' },
                  { k: 'i', en: 'Indigenous', fr: 'Autochtones' },
                  { k: 'd', en: 'Disabilities', fr: 'Handicap' },
                  { k: 'v', en: 'Racialized', fr: 'Racisés' },
                ] as const
              ).map((g) => {
                const rep = department.rep2025[g.k];
                const wfa = department.wfa2025?.[g.k] ?? null;
                const gap = department.wfaGap2025?.[g.k] ?? null;
                return (
                  <div key={g.k} className="border border-slate-200 rounded-md p-3">
                    <div className="text-slate-500 font-medium">{lang === 'fr' ? g.fr : g.en}</div>
                    <div className="mt-1 font-mono text-lg font-semibold text-[#0F1D2E] tabular-nums">
                      {rep !== null ? `${rep}%` : '—'}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                      WFA: {wfa !== null ? `${wfa}%` : '—'}{' '}
                      {gap !== null && (
                        <span className={gap < 0 ? 'text-[#B91C1C] font-semibold' : 'text-[#0F766E]'}>
                          ({gap > 0 ? '+' : ''}
                          {gap})
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {historyYears.length >= 2 && (
              <p className="text-[11px] text-slate-500 font-mono">
                {t(
                  lang,
                  `Published TBS history available across ${historyYears[0]}–${historyYears[historyYears.length - 1]} (${historyYears.length} reference years).`,
                  `Historique SCT publié pour ${historyYears[0]}–${historyYears[historyYears.length - 1]} (${historyYears.length} années).`
                )}
              </p>
            )}
          </section>

          {/* PSES 2024 Equity Group Matrix */}
          {department.psesAll && (
            <section className="space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[#0F1D2E]">
                {t(lang, 'PSES 2024 Workplace Barriers by Identity Group', 'Obstacles SAFF 2024 par groupe d’identité')}
              </h3>
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="text-left py-2 px-3 font-semibold">{t(lang, 'Question', 'Question')}</th>
                      <th className="text-right py-2 px-2 font-semibold">{t(lang, 'All', 'Tous')}</th>
                      <th className="text-right py-2 px-2 font-semibold">PwD</th>
                      <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Indig.', 'Autoch.')}</th>
                      <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Racial.', 'Racisés')}</th>
                      <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Black', 'Noirs')}</th>
                      <th className="text-right py-2 px-2 font-semibold">2SLGBTQIA+</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {KEY_PSES_QUESTIONS.map((q) => {
                      const allV = department.psesAll?.[q.code];
                      const yoy = department.psesYoy?.[q.code];
                      const delta =
                        yoy?.a != null && yoy?.b != null ? yoy.b - yoy.a : null;
                      return (
                        <tr key={q.code}>
                          <td className="py-2 px-3 font-sans text-slate-800">
                            <div>{lang === 'fr' ? q.fr : q.en}</div>
                            {delta !== null && (
                              <div className="text-[10px] text-slate-500">
                                2022→2024: {delta > 0 ? '+' : ''}
                                {delta} pp
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right font-semibold text-[#0F1D2E]">
                            {allV ?? '—'}%
                          </td>
                          {(['pwd', 'ind', 'rac', 'black', 'lgbt'] as const).map((gk) => {
                            const gv = department.psesGroups?.[gk]?.[q.code];
                            const bad =
                              gv !== undefined &&
                              allV !== undefined &&
                              (q.higherIsBad ? gv - allV >= 5 : allV - gv >= 6);
                            return (
                              <td
                                key={gk}
                                className={`py-2 px-2 text-right ${
                                  bad ? 'text-[#B91C1C] font-semibold' : 'text-slate-700'
                                }`}
                              >
                                {gv !== undefined ? `${gv}%` : '—'}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* SNPS 2025 Staffing Fairness */}
          {snpsAll && (
            <section className="space-y-2">
              <h3 className="font-display text-sm font-bold text-[#0F1D2E]">
                {t(lang, '2025 Staffing & Non-Partisanship Survey (SNPS)', 'Sondage sur la dotation 2025 (SDIP)')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="border border-slate-200 rounded-md p-3">
                  <div className="text-slate-500">{t(lang, 'Experienced staffing bias (STA_14A)', 'Préjugés en dotation (STA_14A)')}</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#B91C1C] tabular-nums">
                    {snpsAll.STA_14A ?? '—'}%
                  </div>
                </div>
                <div className="border border-slate-200 rounded-md p-3">
                  <div className="text-slate-500">{t(lang, 'Processes reduce bias (STA_13)', 'Réduction des préjugés (STA_13)')}</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#0F1D2E] tabular-nums">
                    {snpsAll.STA_13 ?? '—'}%
                  </div>
                </div>
                <div className="border border-slate-200 rounded-md p-3">
                  <div className="text-slate-500">{t(lang, 'Work-unit selection fair (STA_01E)', 'Sélection équitable (STA_01E)')}</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#0F1D2E] tabular-nums">
                    {snpsAll.STA_01E ?? '—'}%
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Branch-level Q65 disparities */}
          {department.branchSummary && department.branchSummary.rows.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[#0F1D2E]">
                {t(
                  lang,
                  `Published Branch Discrimination Gaps (${department.branchSummary.branchesCount} branches)`,
                  `Écarts de discrimination par direction (${department.branchSummary.branchesCount} directions)`
                )}
              </h3>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {department.branchSummary.rows.slice(0, 8).map((br) => (
                  <div
                    key={`${br.branchId}-${br.group}`}
                    className="p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#0F1D2E] truncate">
                        {lang === 'fr' ? br.branchFr : br.branchEn}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {br.group === '2SLBGTQIA+' ? '2SLGBTQIA+' : br.group} · {br.groupPct}% vs {br.otherPct}% (n ≈ {br.groupN})
                      </div>
                    </div>
                    <span
                      className={`font-mono font-semibold tabular-nums shrink-0 ${
                        br.gapPP >= 10 ? 'text-[#B91C1C]' : 'text-slate-700'
                      }`}
                    >
                      {br.gapPP > 0 ? '+' : ''}
                      {br.gapPP} pp
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Outbound link back to GC-Equity-Equite-GC */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
            <a
              href={`https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/index.html?lang=${lang}#department-data`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#0F2942] hover:underline"
            >
              <span>
                {t(
                  lang,
                  'View full organization profile on GC-Equity-Equite-GC',
                  'Voir le profil complet sur Équité-GC'
                )}
              </span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              {t(lang, 'Close', 'Fermer')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
