import { useEffect } from 'react';
import { BookOpen, X } from 'lucide-react';
import { Language } from '../types/equity';
import { t } from '../utils/i18n';

interface PlainLanguageGuideProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

const KEY_TERMS: Array<{
  termEn: string;
  termFr: string;
  meaningEn: string;
  meaningFr: string;
}> = [
  {
    termEn: 'Percentage points vs. percent',
    termFr: 'Points de pourcentage c. pour cent',
    meaningEn:
      'If discrimination rises from 10% to 15%, that is a difference of +5 percentage points (written "+5 pts"). Using percentage points avoids confusion when comparing two percentages directly.',
    meaningFr:
      'Si la discrimination passe de 10 % à 15 %, l’écart est de +5 points de pourcentage (« +5 pts »). Cela évite toute ambiguïté lorsqu’on compare deux pourcentages.',
  },
  {
    termEn: 'Canadian Labour Market Benchmark',
    termFr: 'Repère du marché du travail canadien',
    meaningEn:
      'The share of qualified workers across Canada who belong to an equity group (published by the Treasury Board using Statistics Canada Census data). A negative gap means a department employs fewer people from that group than are available in the Canadian workforce.',
    meaningFr:
      'La part de travailleurs qualifiés au Canada appartenant à un groupe d’équité (publiée par le Secrétariat du Conseil du Trésor selon le recensement). Un écart négatif signifie une sous-représentation.',
  },
  {
    termEn: 'Workplace Discrimination & Harassment Rates',
    termFr: 'Taux de discrimination et de harcèlement au travail',
    meaningEn:
      'The share of federal employees who reported experiencing discrimination or harassment on the job during the previous 12 months in the 2024 Public Service Employee Survey.',
    meaningFr:
      'La part des fonctionnaires ayant déclaré avoir subi de la discrimination ou du harcèlement au travail au cours des 12 derniers mois dans le Sondage auprès des fonctionnaires fédéraux 2024.',
  },
  {
    termEn: 'Bias in Hiring',
    termFr: 'Préjugés et obstacles lors de l’embauche',
    meaningEn:
      'The share of applicants and employees who said they experienced unfair bias or barriers during a federal hiring process in the 2025 Staffing and Non-Partisanship Survey.',
    meaningFr:
      'La part des candidats ayant indiqué avoir subi des préjugés ou obstacles inéquitables lors d’un processus de dotation dans le Sondage sur la dotation 2025.',
  },
  {
    termEn: 'Feel Safe Filing a Complaint',
    termFr: 'Se sentir en sécurité pour porter plainte',
    meaningEn:
      'The share of employees who believe they can start a formal workplace complaint or grievance without facing career retaliation or negative consequences.',
    meaningFr:
      'La part du personnel qui estime pouvoir amorcer un recours officiel sans craindre de représailles ou de conséquences sur sa carrière.',
  },
  {
    termEn: 'Workplace Accommodation Satisfaction Gap',
    termFr: 'Écart de satisfaction en mesures d’adaptation',
    meaningEn:
      'The difference in satisfaction with how a department handled workplace accommodation requests (such as ergonomic equipment, flexible schedules, or disability supports). A negative number means equity-group staff are less satisfied than coworkers.',
    meaningFr:
      'La différence de satisfaction concernant le traitement des demandes d’adaptation au travail. Un nombre négatif indique une satisfaction moindre que chez les collègues.',
  },
  {
    termEn: 'Branch Gap (Hidden Hotspot)',
    termFr: 'Écart par direction (foyer caché)',
    meaningEn:
      'Inside a single branch or operational unit, the equity group’s discrimination rate minus their coworkers’ rate in the exact same branch. Large branch gaps often stay invisible when you only look at a department-wide average.',
    meaningFr:
      'Dans une même direction, le taux de discrimination d’un groupe d’équité moins celui de ses collègues de la même direction. Ces pics demeurent souvent invisibles dans la moyenne du ministère.',
  },
  {
    termEn: 'Link Strength (Correlation, -1.00 to +1.00)',
    termFr: 'Force du lien (corrélation, -1,00 à +1,00)',
    meaningEn:
      'Measures how closely two separate datasets move together across departments. Close to +1.00 means both rise together; close to -1.00 means one rises as the other falls; near 0 means no consistent link. Correlation reveals patterns, not automatic cause and effect.',
    meaningFr:
      'Mesure à quel point deux jeux de données évoluent ensemble d’un ministère à l’autre. Près de +1,00 : ils augmentent ensemble; près de -1,00 : sens inverse; près de 0 : aucun lien net.',
  },
  {
    termEn: 'Pay Band Representation Ratio (1.00 = Equal Share)',
    termFr: 'Indice de représentation par tranche salariale (1,00 = part égale)',
    meaningEn:
      'Compares a group’s share of a salary bracket to its share of the whole public service. Above 1.00 in the lowest pay tier and below 1.00 in the highest pay tier means the group is concentrated in lower-paid positions.',
    meaningFr:
      'Compare la part d’un groupe dans une tranche salariale à sa part dans l’ensemble de la fonction publique. Au-dessus de 1,00 au bas et sous 1,00 au sommet indique une concentration dans les postes moins rémunérés.',
  },
  {
    termEn: 'Executive Levels 1 to 5',
    termFr: 'Niveaux de direction 1 à 5',
    meaningEn:
      'Federal senior management ranks from Executive Level 1 (Director) up to Executive Level 5 (Senior Assistant Deputy Minister). Comparing workforce share to executive share shows where the leadership glass ceiling begins.',
    meaningFr:
      'Niveaux de la haute direction fédérale, du niveau 1 (directeur) au niveau 5 (sous-ministre adjoint principal). Comparer l’effectif global à la direction révèle le plafond de verre.',
  },
  {
    termEn: 'Representation Illusion',
    termFr: 'Illusion de représentation',
    meaningEn:
      'When an organization meets or exceeds Canadian labour market hiring targets on paper, yet employees still report high workplace discrimination or low confidence in filing a safe complaint.',
    meaningFr:
      'Lorsqu’une organisation atteint ou dépasse sur papier ses cibles d’embauche, mais que le personnel continue de déclarer une forte discrimination ou de craindre les représailles en portant plainte.',
  },
  {
    termEn: 'Silencing Risk Ratio & Unreported Harm Burden',
    termFr: 'Indice de silence et fardeau de préjudice non signalé',
    meaningEn:
      'Combines workplace discrimination rates with the share of staff who do not feel safe filing a formal complaint. High values identify workplaces where harm happens frequently while formal complaint channels go unused.',
    meaningFr:
      'Combine les taux de discrimination avec la part du personnel qui ne se sent pas en sécurité pour porter plainte. Des valeurs élevées révèlent des milieux où les préjudices restent sous-déclarés.',
  },
  {
    termEn: 'Branch Hotspot Multiplier',
    termFr: 'Multiplicateur de foyer caché par direction',
    meaningEn:
      'Divides an organization’s worst single-branch discrimination gap by its overall department average. A multiplier of 4.5× or higher means a severe localized problem is being hidden by a calm overall average.',
    meaningFr:
      'Divise le pire écart de discrimination dans une direction par la moyenne globale du ministère. Un multiplicateur de 4,5× ou plus indique un problème local grave masqué par une moyenne calme.',
  },
  {
    termEn: 'Simultaneous Driver Model',
    termFr: 'Modèle simultané des facteurs',
    meaningEn:
      'Tests several workplace factors at the exact same time (such as staff size, hiring bias, complaint safety, and representation) so you can see which single factor still drives outcomes after accounting for all the others.',
    meaningFr:
      'Teste plusieurs facteurs en même temps (taille, biais à l’embauche, sécurité des plaintes et représentation) afin d’isoler quel levier explique encore les résultats une fois les autres contrôlés.',
  },
];

export function PlainLanguageGuide({ open, lang, onClose }: PlainLanguageGuideProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
      className="fixed inset-0 z-50 flex justify-end bg-[#173044]/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-[#b9cad8] flex flex-col">
        <div className="sticky top-0 z-10 gc-hero-banner border-b border-[#b9cad8] px-5 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0a5795]">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>{t(lang, 'Plain-Language Reader Guide', 'Guide en langage clair')}</span>
            </div>
            <h2 id="guide-modal-title" className="mt-0.5 font-display text-lg font-bold text-[#173044]">
              {t(
                lang,
                'What Every Term, Number & Federal Dataset Means',
                'Ce que signifie chaque terme, chiffre et jeu de données fédéral'
              )}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'Close plain-language guide', 'Fermer le guide')}
            className="p-2 text-[#173044] hover:bg-white/70 rounded-md cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs">
          <p className="text-[#2d4d65] leading-relaxed bg-[#eaf3fb]/65 border border-[#d3e1ed] rounded-md p-3.5">
            {t(
              lang,
              'Every chart and table in the Interactive Data Visualisation Hub is written in everyday language—no unexplained survey question numbers or technical acronyms. Use this quick reference whenever you want to verify how an indicator is measured.',
              'Chaque graphique et tableau du Carrefour interactif de visualisation des données est rédigé en langage courant, sans codes de sondage ni sigles inexpliqués. Utilisez ce guide pour vérifier la définition de chaque indicateur.'
            )}
          </p>

          <dl className="divide-y divide-[#d3e1ed] border border-[#b9cad8] rounded-md overflow-hidden">
            {KEY_TERMS.map((item) => (
              <div key={item.termEn} className="p-3.5 bg-white">
                <dt className="font-display text-[13px] font-bold text-[#173044]">
                  {lang === 'fr' ? item.termFr : item.termEn}
                </dt>
                <dd className="mt-1 text-xs text-[#2d4d65] leading-relaxed">
                  {lang === 'fr' ? item.meaningFr : item.meaningEn}
                </dd>
              </div>
            ))}
          </dl>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-md cursor-pointer"
            >
              {t(lang, 'Return to Hub', 'Retour au carrefour')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
