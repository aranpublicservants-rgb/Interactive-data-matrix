import { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { DepartmentRecord, Language } from '../types/equity';
import { t } from '../utils/i18n';

interface DepartmentDossierModalProps {
  department: DepartmentRecord | null;
  lang: Language;
  onClose: () => void;
}

const KEY_SURVEY_QUESTIONS: Array<{ code: string; en: string; fr: string; higherIsBad: boolean }> = [
  { code: 'Q65', en: 'Experienced workplace discrimination (past 12 months)', fr: 'Discrimination au travail (12 derniers mois)', higherIsBad: true },
  { code: 'Q58', en: 'Experienced workplace harassment (past 12 months)', fr: 'Harcèlement au travail (12 derniers mois)', higherIsBad: true },
  { code: 'Q42', en: 'Feel safe filing a formal complaint without reprisal', fr: 'Confiance pour déposer un recours sans représailles', higherIsBad: false },
  { code: 'Q24', en: 'Feel safe speaking openly about racism', fr: 'Parler ouvertement de racisme sans crainte', higherIsBad: false },
  { code: 'Q45', en: 'Believe they have fair opportunities for promotion', fr: 'Possibilités équitables de promotion', higherIsBad: false },
  { code: 'Q49', en: 'See real anti-racism action in their organization', fr: 'Initiatives antiracisme concrètes dans l’organisation', higherIsBad: false },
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
      className="fixed inset-0 z-50 flex justify-end bg-[#173044]/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-[#b9cad8] flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-10 gc-hero-banner border-b border-[#b9cad8] px-5 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#2d4d65]">
              {department.sector}
              {department.employees
                ? ` · ${department.employees.toLocaleString()} ${t(lang, 'public servants (2025)', 'employés (2025)')}`
                : ''}
            </div>
            <h2 id="dossier-title" className="mt-0.5 font-display text-lg font-bold text-[#173044]">
              {lang === 'fr' ? department.nameFr : department.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'Close organization profile', 'Fermer le profil')}
            className="p-2 text-[#173044] bg-white/80 hover:bg-white border border-[#b9cad8] rounded-md cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-6 text-xs">
          {department.note && (
            <p className="text-[#2d4d65] bg-[#f1f6f9] border border-[#d3e1ed] rounded-md p-3">
              {department.note}
            </p>
          )}

          {/* 2025 Representation vs Labour Market Benchmark */}
          <section className="space-y-2.5">
            <h3 className="font-display text-sm font-bold text-[#173044]">
              {t(
                lang,
                '2025 Workforce Share vs. Canadian Labour Market Benchmark',
                'Part de l’effectif 2025 c. disponibilité sur le marché du travail'
              )}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  { k: 'w', en: 'Women', fr: 'Femmes' },
                  { k: 'i', en: 'Indigenous', fr: 'Autochtones' },
                  { k: 'd', en: 'Persons with Disabilities', fr: 'Personnes en situation de handicap' },
                  { k: 'v', en: 'Racialized', fr: 'Personnes racisées' },
                ] as const
              ).map((g) => {
                const rep = department.rep2025[g.k];
                const wfa = department.wfa2025?.[g.k] ?? null;
                const gap = department.wfaGap2025?.[g.k] ?? null;
                return (
                  <div key={g.k} className="border border-[#d3e1ed] bg-[#f1f6f9] rounded-md p-3">
                    <div className="text-[#486174] font-medium leading-tight">{lang === 'fr' ? g.fr : g.en}</div>
                    <div className="mt-1 font-mono text-lg font-semibold text-[#173044] tabular-nums">
                      {rep !== null ? `${rep}%` : '—'}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#486174]">
                      {t(lang, 'Benchmark:', 'Cible :')} {wfa !== null ? `${wfa}%` : '—'}{' '}
                      {gap !== null && (
                        <span className={gap < 0 ? 'text-[#9c3442] font-semibold' : 'text-[#0a5795] font-semibold'}>
                          ({gap > 0 ? '+' : ''}
                          {gap} {t(lang, 'pts', 'pts')})
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {historyYears.length >= 2 && (
              <p className="text-[11px] text-[#486174]">
                {t(
                  lang,
                  `Published Treasury Board workforce history spans ${historyYears[0]}–${historyYears[historyYears.length - 1]} (${historyYears.length} annual snapshots).`,
                  `Historique officiel du Conseil du Trésor publié pour ${historyYears[0]}–${historyYears[historyYears.length - 1]} (${historyYears.length} années).`
                )}
              </p>
            )}
          </section>

          {/* 2024 Employee Survey Equity Group Matrix */}
          {department.psesAll && (
            <section className="space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[#173044]">
                {t(
                  lang,
                  '2024 Public Service Employee Survey — Workplace Experience by Group',
                  'Sondage auprès des fonctionnaires fédéraux 2024 — Expérience par groupe'
                )}
              </h3>
              <div className="overflow-x-auto border border-[#d3e1ed] rounded-md">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#eaf3fb] border-b border-[#d3e1ed] text-[#173044]">
                      <th className="text-left py-2 px-3 font-semibold">{t(lang, 'Workplace Measure', 'Indicateur')}</th>
                      <th className="text-right py-2 px-2 font-semibold">{t(lang, 'All Staff', 'Tous')}</th>
                      <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Disabilities', 'Handicap')}</th>
                      <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Indigenous', 'Autoch.')}</th>
                      <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Racialized', 'Racisés')}</th>
                      <th className="text-right py-2 px-2 font-semibold">{t(lang, 'Black', 'Noirs')}</th>
                      <th className="text-right py-2 px-2 font-semibold">2SLGBTQIA+</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eaf3fb] font-mono tabular-nums">
                    {KEY_SURVEY_QUESTIONS.map((q) => {
                      const allV = department.psesAll?.[q.code];
                      const yoy = department.psesYoy?.[q.code];
                      const delta =
                        yoy?.a != null && yoy?.b != null ? yoy.b - yoy.a : null;
                      return (
                        <tr key={q.code}>
                          <td className="py-2 px-3 font-sans text-[#173044]">
                            <div>{lang === 'fr' ? q.fr : q.en}</div>
                            {delta !== null && (
                              <div className="text-[10px] text-[#486174]">
                                {t(lang, 'Change from 2022 to 2024:', 'Variation 2022 à 2024 :')}{' '}
                                {delta > 0 ? '+' : ''}
                                {delta} {t(lang, 'pts', 'pts')}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right font-semibold text-[#173044]">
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
                                  bad ? 'text-[#9c3442] font-semibold' : 'text-[#2d4d65]'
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

          {/* 2025 Hiring Fairness Survey */}
          {snpsAll && (
            <section className="space-y-2">
              <h3 className="font-display text-sm font-bold text-[#173044]">
                {t(
                  lang,
                  '2025 Hiring Fairness Survey (Staffing & Non-Partisanship)',
                  'Sondage 2025 sur l’équité en dotation'
                )}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="border border-[#d3e1ed] bg-[#f1f6f9] rounded-md p-3">
                  <div className="text-[#486174]">{t(lang, 'Experienced bias in hiring', 'Ont vécu des préjugés en dotation')}</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#9c3442] tabular-nums">
                    {snpsAll.STA_14A ?? '—'}%
                  </div>
                </div>
                <div className="border border-[#d3e1ed] bg-[#f1f6f9] rounded-md p-3">
                  <div className="text-[#486174]">{t(lang, 'Say hiring processes reduce bias', 'Processus réduisent les préjugés')}</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#173044] tabular-nums">
                    {snpsAll.STA_13 ?? '—'}%
                  </div>
                </div>
                <div className="border border-[#d3e1ed] bg-[#f1f6f9] rounded-md p-3">
                  <div className="text-[#486174]">{t(lang, 'Say team hiring is fair', 'Sélection équitable dans l’unité')}</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#173044] tabular-nums">
                    {snpsAll.STA_01E ?? '—'}%
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Accountability, Accommodations, Languages & 2SLGBTQIA+ */}
          {(department.cta || department.plan2026 || department.dta2024 || department.fol2024 || department.pride2024) && (
            <section className="space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[#173044]">
                {t(
                  lang,
                  'Leadership Pledges, Accommodations, Official Languages & 2SLGBTQIA+',
                  'Engagements, mesures d’adaptation, langues officielles et 2ELGBTQIA+'
                )}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {department.cta && (
                  <div className="border border-[#d3e1ed] bg-[#f1f6f9] rounded-md p-3 space-y-1">
                    <div className="text-[#486174] font-medium">
                      {t(lang, 'Call to Action Equity Pledges (2021–2025)', 'Engagements de l’Appel à l’action (2021–2025)')}
                    </div>
                    <div className="font-mono text-sm font-semibold text-[#173044]">
                      {department.cta.totalActions} / 19 {t(lang, 'reported action areas', 'domaines d’action déclarés')}
                    </div>
                    <div className="text-[11px] text-[#2d4d65]">
                      {t(lang, '2021–2025 workforce change:', 'Variation 2021–2025 :')}{' '}
                      {t(lang, 'Racialized', 'Racisés')}{' '}
                      {department.cta.chgVisibleMin2125 != null
                        ? `${department.cta.chgVisibleMin2125 > 0 ? '+' : ''}${department.cta.chgVisibleMin2125}`
                        : '—'}{' '}
                      · {t(lang, 'Disabilities', 'Handicap')}{' '}
                      {department.cta.chgDisability2125 != null
                        ? `${department.cta.chgDisability2125 > 0 ? '+' : ''}${department.cta.chgDisability2125}`
                        : '—'}{' '}
                      {t(lang, 'pts', 'pts')}
                    </div>
                  </div>
                )}
                {department.plan2026 && (
                  <div className="border border-[#d3e1ed] bg-[#f1f6f9] rounded-md p-3 space-y-1">
                    <div className="text-[#486174] font-medium">
                      {t(lang, '2026–27 Departmental Plan', 'Plan ministériel 2026–2027')}
                    </div>
                    <div className="font-mono text-sm font-semibold text-[#173044]">
                      {department.plan2026.indicatorTargets} {t(lang, 'measurable equity targets', 'cibles d’équité mesurables')}
                    </div>
                    <div className="text-[11px] text-[#2d4d65]">
                      {department.plan2026.totalMentions} {t(lang, 'equity mentions in text', 'mentions d’équité dans le texte')}
                    </div>
                  </div>
                )}
                {department.dta2024 && (
                  <div className="border border-[#d3e1ed] bg-[#f1f6f9] rounded-md p-3 space-y-1">
                    <div className="text-[#486174] font-medium">
                      {t(lang, 'Workplace Accommodation Satisfaction', 'Satisfaction envers les mesures d’adaptation')}
                    </div>
                    <div className="font-mono text-sm font-semibold text-[#173044]">
                      {t(lang, 'Racialized', 'Racisés')}: {department.dta2024.rac?.satisfiedQ85 ?? '—'}%{' '}
                      {t(lang, 'vs.', 'c.')} {t(lang, 'Non-racialized', 'Non-racisés')}: {department.dta2024.nonRac?.satisfiedQ85 ?? '—'}%
                    </div>
                    {department.dta2024.racSatGapPP != null && (
                      <div className={`font-mono text-[11px] ${department.dta2024.racSatGapPP < -5 ? 'text-[#9c3442] font-semibold' : 'text-[#2d4d65]'}`}>
                        {t(lang, 'Gap:', 'Écart :')} {department.dta2024.racSatGapPP > 0 ? '+' : ''}
                        {department.dta2024.racSatGapPP} {t(lang, 'percentage points', 'points de pourcentage')}
                        {department.dta2024.black?.satisfiedQ85 != null
                          ? ` · ${t(lang, 'Black employees:', 'Employés noirs :')} ${department.dta2024.black.satisfiedQ85}%`
                          : ''}
                      </div>
                    )}
                  </div>
                )}
                {(department.fol2024 || department.pride2024) && (
                  <div className="border border-[#d3e1ed] bg-[#f1f6f9] rounded-md p-3 space-y-1">
                    <div className="text-[#486174] font-medium">
                      {t(lang, 'Official Languages & 2SLGBTQIA+ Experience', 'Langues officielles et expérience 2ELGBTQIA+')}
                    </div>
                    {department.fol2024 && (
                      <div className="text-[11px] text-[#2d4d65]">
                        {t(lang, 'Bilingual region discrimination:', 'Discrimination en région bilingue :')}{' '}
                        {t(lang, 'French first language', 'Francophones')} {department.fol2024.francoQ65 ?? '—'}%{' '}
                        {t(lang, 'vs. English', 'c. anglophones')} {department.fol2024.angloQ65 ?? '—'}%
                      </div>
                    )}
                    {department.pride2024 && (
                      <div className="text-[11px] text-[#2d4d65]">
                        {t(lang, '2SLGBTQIA+ discrimination:', 'Discrimination 2ELGBTQIA+ :')}{' '}
                        {department.pride2024.discriminationPct ?? '—'}%
                        {department.pride2024.discriminationGapPP != null
                          ? ` (${department.pride2024.discriminationGapPP > 0 ? '+' : ''}${department.pride2024.discriminationGapPP} ${t(lang, 'pts vs. coworkers', 'pts c. collègues')})`
                          : ''}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Branch-level discrimination disparities */}
          {department.branchSummary && department.branchSummary.rows.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[#173044]">
                {t(
                  lang,
                  `Branches to Watch Inside This Organization (${department.branchSummary.branchesCount} branches published)`,
                  `Directions à surveiller dans cette organisation (${department.branchSummary.branchesCount} directions publiées)`
                )}
              </h3>
              <div className="divide-y divide-[#eaf3fb] border border-[#d3e1ed] rounded-md">
                {department.branchSummary.rows.slice(0, 10).map((br) => (
                  <div
                    key={`${br.branchId}-${br.group}`}
                    className="p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#173044] truncate">
                        {lang === 'fr' ? br.branchFr : br.branchEn}
                      </div>
                      <div className="text-[11px] text-[#486174]">
                        {br.group === '2SLBGTQIA+' ? '2SLGBTQIA+' : br.group} · {br.groupPct}%{' '}
                        {t(lang, 'vs.', 'c.')} {br.otherPct}%{' '}
                        {t(lang, 'for coworkers', 'chez les collègues')} ({br.groupN}{' '}
                        {t(lang, 'respondents', 'répondants')})
                      </div>
                    </div>
                    <span
                      className={`font-mono font-semibold tabular-nums shrink-0 ${
                        br.gapPP >= 10 ? 'text-[#9c3442]' : 'text-[#2d4d65]'
                      }`}
                    >
                      {br.gapPP > 0 ? '+' : ''}
                      {br.gapPP} {t(lang, 'pts', 'pts')}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Outbound link back to GC-Equity-Equite-GC */}
          <div className="pt-3 border-t border-[#d3e1ed] flex items-center justify-between gap-3">
            <a
              href={`https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/index.html?lang=${lang}#department-data`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#0a5795] hover:text-[#083c6b] hover:underline"
            >
              <span>
                {t(
                  lang,
                  'View full organization profile on GC Equity Portal',
                  'Voir le profil complet sur le portail Équité-GC'
                )}
              </span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-md cursor-pointer"
            >
              {t(lang, 'Close', 'Fermer')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
