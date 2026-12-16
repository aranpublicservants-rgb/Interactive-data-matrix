import { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { DepartmentRecord, Language } from '../types/equity';
import { extractDepartmentMetric } from '../utils/analytics';
import { t } from '../utils/i18n';
import { triggerCsvDownload } from '../utils/partitionLoader';
import {
  buildBriefingCsv,
  buildBriefingPlainText,
  PinnedNoteItem,
} from '../utils/userFriendlyTools';

interface BriefingPinboardModalProps {
  open: boolean;
  pins: PinnedNoteItem[];
  departments: DepartmentRecord[];
  lang: Language;
  onClose: () => void;
  onPinCurrentView: () => void;
  onRemovePin: (id: string) => void;
  onClearAll: () => void;
  onOpenDepartment: (deptId: string) => void;
}

export function BriefingPinboardModal({
  open,
  pins,
  departments,
  lang,
  onClose,
  onPinCurrentView,
  onRemovePin,
  onClearAll,
  onOpenDepartment,
}: BriefingPinboardModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const pinnedDepartments = pins
    .filter((p) => p.deptId)
    .map((p) => departments.find((d) => d.id === p.deptId))
    .filter((d): d is DepartmentRecord => Boolean(d));

  const handleCopyBriefing = async () => {
    const text = buildBriefingPlainText(pins, departments, lang);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback copy via temporary textarea
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildBriefingCsv(pins, departments, lang);
    triggerCsvDownload(`gc-equity-briefing-${lang}.csv`, csv);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="briefing-modal-title"
      className="fixed inset-0 z-50 flex justify-end bg-[#173044]/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-[#b9cad8] flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-10 gc-hero-banner border-b border-[#b9cad8] px-5 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0a5795]">
              <Bookmark className="w-4 h-4" aria-hidden="true" />
              <span>{t(lang, 'Personal Briefing Workspace', 'Mon dossier de synthèse')}</span>
            </div>
            <h2 id="briefing-modal-title" className="mt-0.5 text-lg font-bold text-[#173044]">
              {t(lang, 'My Saved Briefing Notes & Comparisons', 'Mes notes et comparaisons épinglées')}
            </h2>
            <p className="mt-0.5 text-xs text-[#486174]">
              {t(
                lang,
                'Saved locally in your browser. Compare pinned organizations, copy a plain-language summary, or export CSV.',
                'Enregistré localement dans votre navigateur. Comparez les ministères épinglés, copiez un résumé ou exportez en CSV.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'Close My Briefing', 'Fermer Mon dossier')}
            className="p-2 text-[#173044] bg-white/80 hover:bg-white border border-[#b9cad8] rounded-md cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Action bar */}
        <div className="px-5 py-3 border-b border-[#d3e1ed] bg-[#f1f6f9] flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPinCurrentView}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-[0.48rem] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(lang, 'Pin Current View', 'Épingler cette vue')}</span>
          </button>

          {pins.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleCopyBriefing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-[0.48rem] cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {copied
                    ? t(lang, 'Briefing copied!', 'Synthèse copiée!')
                    : t(lang, 'Copy Plain-Language Text', 'Copier le texte clair')}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'Export CSV', 'Exporter CSV')}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'Print / PDF', 'Imprimer / PDF')}</span>
              </button>

              <button
                type="button"
                onClick={onClearAll}
                className="ml-auto text-xs font-semibold text-[#9c3442] underline cursor-pointer"
              >
                {t(lang, 'Clear all', 'Tout effacer')}
              </button>
            </>
          )}
        </div>

        {/* Content */}
        <div className="p-5 space-y-5 flex-1">
          {pins.length === 0 ? (
            <div className="gc-card p-6 text-center space-y-2.5 bg-[#f1f6f9]/60">
              <p className="text-sm font-bold text-[#173044]">
                {t(lang, 'Your Briefing Pinboard is empty', 'Votre dossier de synthèse est vide')}
              </p>
              <p className="text-xs text-[#2d4d65] leading-relaxed max-w-md mx-auto">
                {t(
                  lang,
                  'Click "Pin Current View" above, or open any federal organization profile anywhere in the Hub and click "Pin to My Briefing" to build a side-by-side comparison you can copy into emails, briefing notes, or slides.',
                  'Cliquez sur « Épingler cette vue » ci-dessus, ou ouvrez le profil de n’importe quel ministère et cliquez sur « Épingler dans Mon dossier » pour comparer côte à côte et copier vos notes.'
                )}
              </p>
            </div>
          ) : (
            <>
              {/* Side-by-side comparison table for pinned departments */}
              {pinnedDepartments.length >= 1 && (
                <section className="space-y-2">
                  <h3 className="text-sm font-bold text-[#173044]">
                    {t(
                      lang,
                      `Side-by-Side Comparison (${pinnedDepartments.length} pinned ${pinnedDepartments.length === 1 ? 'organization' : 'organizations'})`,
                      `Comparaison côte à côte (${pinnedDepartments.length} ${pinnedDepartments.length === 1 ? 'organisation épinglée' : 'organisations épinglées'})`
                    )}
                  </h3>
                  <div className="overflow-x-auto border border-[#b9cad8] rounded-md">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#eaf3fb] border-b border-[#b9cad8] text-[#173044]">
                          <th className="text-left py-2 px-2.5 font-semibold">
                            {t(lang, 'Organization', 'Organisation')}
                          </th>
                          <th className="text-right py-2 px-2 font-semibold">
                            {t(lang, 'Staff', 'Effectif')}
                          </th>
                          <th className="text-right py-2 px-2 font-semibold">
                            {t(lang, 'Discrim.', 'Discrim.')}
                          </th>
                          <th className="text-right py-2 px-2 font-semibold">
                            {t(lang, 'Psych Health', 'Santé psych.')}
                          </th>
                          <th className="text-right py-2 px-2 font-semibold">
                            {t(lang, 'Safe Complain', 'Sécurité plaintes')}
                          </th>
                          <th className="text-right py-2 px-2 font-semibold">
                            {t(lang, 'Hiring Bias', 'Biais dotation')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eaf3fb] tabular-nums">
                        {pinnedDepartments.map((d) => {
                          const bias =
                            d.snps2025?.all && typeof d.snps2025.all !== 'string'
                              ? d.snps2025.all.STA_14A
                              : null;
                          const psychHealth = extractDepartmentMetric(d, 'pses_q81', 'all', 2025);
                          return (
                            <tr key={d.id} className="bg-white">
                              <td className="py-2 px-2.5 font-semibold text-[#0a5795]">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onOpenDepartment(d.id);
                                  }}
                                  className="text-left hover:underline cursor-pointer"
                                >
                                  {lang === 'fr' ? d.nameFr : d.name}
                                </button>
                              </td>
                              <td className="py-2 px-2 text-right text-[#2d4d65]">
                                {d.employees ? d.employees.toLocaleString() : '—'}
                              </td>
                              <td
                                className={`py-2 px-2 text-right font-semibold ${
                                  (d.psesAll?.Q65 ?? 0) >= 10 ? 'text-[#9c3442]' : 'text-[#173044]'
                                }`}
                              >
                                {d.psesAll?.Q65 != null ? `${d.psesAll.Q65}%` : '—'}
                              </td>
                              <td
                                className={`py-2 px-2 text-right font-semibold ${
                                  psychHealth != null && psychHealth < 55 ? 'text-[#9c3442]' : 'text-[#173044]'
                                }`}
                              >
                                {psychHealth != null ? `${psychHealth}%` : '—'}
                              </td>
                              <td
                                className={`py-2 px-2 text-right font-semibold ${
                                  d.psesAll?.Q42 != null && d.psesAll.Q42 <= 45
                                    ? 'text-[#9c3442]'
                                    : 'text-[#173044]'
                                }`}
                              >
                                {d.psesAll?.Q42 != null ? `${d.psesAll.Q42}%` : '—'}
                              </td>
                              <td className="py-2 px-2 text-right text-[#173044]">
                                {bias != null ? `${bias}%` : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Pinned item cards */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Saved Notes & Bookmarks', 'Notes et signets enregistrés')} ({pins.length})
                </h3>
                <div className="space-y-2.5">
                  {pins.map((pin) => (
                    <article
                      key={pin.id}
                      className="border border-[#b9cad8] rounded-lg p-3.5 bg-white flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#eaf3fb] text-[#083c6b]">
                            {pin.kind === 'department'
                              ? t(lang, 'Organization', 'Organisation')
                              : t(lang, 'Saved View', 'Vue enregistrée')}
                          </span>
                          <h4 className="text-xs sm:text-[13px] font-bold text-[#173044]">
                            {lang === 'fr' ? pin.titleFr : pin.titleEn}
                          </h4>
                        </div>
                        <p className="text-xs text-[#2d4d65] leading-relaxed">
                          {lang === 'fr' ? pin.summaryFr : pin.summaryEn}
                        </p>
                        {pin.deptId && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenDepartment(pin.deptId!);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0a5795] hover:underline cursor-pointer pt-0.5"
                          >
                            <span>{t(lang, 'Open full profile', 'Ouvrir le profil complet')}</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemovePin(pin.id)}
                        aria-label={t(lang, `Remove ${pin.titleEn}`, `Retirer ${pin.titleFr}`)}
                        className="p-1.5 text-[#486174] hover:text-[#9c3442] rounded cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </article>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
