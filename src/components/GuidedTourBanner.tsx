import { ArrowLeft, ArrowRight, CheckCircle2, Compass, X } from 'lucide-react';
import { Language, ViewTab } from '../types/equity';
import { t } from '../utils/i18n';
import { EvidenceTabId } from '../utils/userFriendlyTools';

export interface TourStep {
  titleEn: string;
  titleFr: string;
  bodyEn: string;
  bodyFr: string;
  targetView: ViewTab;
  targetEvidenceTab?: EvidenceTabId;
}

export const GUIDED_TOUR_STEPS: TourStep[] = [
  {
    titleEn: '1. Compare Any Two Federal Organizations',
    titleFr: '1. Comparez deux organisations fédérales',
    bodyEn:
      'Pick a topic, choose a plain-language measure, and select Organization A and Organization B to see how they stand across the federal public service.',
    bodyFr:
      'Choisissez un thème, une mesure en langage clair et deux organisations (A et B) pour les situer dans la fonction publique fédérale.',
    targetView: 'overview',
  },
  {
    titleEn: '2. Explore Canada, Staffing, Cuts & Pay',
    titleFr: '2. Explorez le Canada, la dotation, les coupures et les salaires',
    bodyEn:
      'See where federal jobs and bilingual roles are located across Canada, which departments are cutting jobs, how hiring and promotions compare, and how employee networks are supported.',
    bodyFr:
      'Voyez la répartition régionale et bilingue des emplois, quels ministères réduisent leurs effectifs, les résultats d’embauche et le soutien aux réseaux.',
    targetView: 'datasets',
    targetEvidenceTab: 'canada',
  },
  {
    titleEn: '3. Build Your Own Chart',
    titleFr: '3. Créez votre propre graphique',
    bodyEn:
      'Pick a ready-made question or choose any federal measure and department to generate a clean comparison chart with a written takeaway and CSV download.',
    bodyFr:
      'Choisissez une question prête à l’emploi ou vos propres mesures pour créer un graphique clair avec un résumé écrit et un téléchargement CSV.',
    targetView: 'builder',
  },
  {
    titleEn: '4. Spot Patterns & Hidden Barriers',
    titleFr: '4. Repérez les tendances et les obstacles cachés',
    bodyEn:
      'See how workplace health, discrimination, hiring fairness, and complaint safety move together across federal departments — explained in plain language.',
    bodyFr:
      'Voyez comment la santé au travail, la discrimination, l’équité en dotation et la sécurité des plaintes évoluent ensemble dans les ministères.',
    targetView: 'matrix',
  },
  {
    titleEn: '5. Save Organizations to My Briefing',
    titleFr: '5. Enregistrez vos constats dans Mon dossier',
    bodyEn:
      'Click any department name anywhere on the site to open its full plain-language summary, save it to "My Briefing", or download a clean CSV.',
    bodyFr:
      'Cliquez sur n’importe quel ministère pour lire son bilan en langage clair, l’enregistrer dans « Mon dossier » ou télécharger un fichier CSV.',
    targetView: 'branches',
  },
];

interface GuidedTourBannerProps {
  open: boolean;
  stepIndex: number;
  lang: Language;
  onGoToStep: (nextIndex: number) => void;
  onClose: () => void;
}

export function GuidedTourBanner({
  open,
  stepIndex,
  lang,
  onGoToStep,
  onClose,
}: GuidedTourBannerProps) {
  if (!open) return null;

  const step = GUIDED_TOUR_STEPS[stepIndex] || GUIDED_TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === GUIDED_TOUR_STEPS.length - 1;

  return (
    <section
      aria-label={t(lang, 'Guided Hub Tour', 'Visite guidée du carrefour')}
      className="gc-card-accent p-3.5 sm:p-4 bg-[#eaf3fb]/60 no-print"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-[#0a5795]">
            <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {t(
                lang,
                `Quick Guided Tour · Step ${stepIndex + 1} of ${GUIDED_TOUR_STEPS.length}`,
                `Visite guidée · Étape ${stepIndex + 1} sur ${GUIDED_TOUR_STEPS.length}`
              )}
            </span>
          </div>
          <h2 className="text-sm sm:text-[15px] font-bold text-[#173044]">
            {lang === 'fr' ? step.titleFr : step.titleEn}
          </h2>
          <p className="text-xs sm:text-[13px] text-[#2d4d65] leading-relaxed max-w-3xl">
            {lang === 'fr' ? step.bodyFr : step.bodyEn}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {!isFirst && (
            <button
              type="button"
              onClick={() => onGoToStep(stepIndex - 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Back', 'Précédent')}</span>
            </button>
          )}
          {!isLast ? (
            <button
              type="button"
              onClick={() => onGoToStep(stepIndex + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-[0.48rem] cursor-pointer"
            >
              <span>{t(lang, 'Next step', 'Étape suivante')}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-[0.48rem] cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Finish tour', 'Terminer')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'Dismiss guided tour', 'Fermer la visite guidée')}
            className="p-1.5 text-[#486174] hover:text-[#173044] bg-white border border-[#b9cad8] rounded-[0.48rem] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Progress dots */}
      <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
        {GUIDED_TOUR_STEPS.map((s, idx) => (
          <button
            key={s.titleEn}
            type="button"
            onClick={() => onGoToStep(idx)}
            tabIndex={-1}
            className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
              idx <= stepIndex ? 'bg-[#2D6099]' : 'bg-[#d3e1ed]'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
