/**
 * Pure, deterministic analytical engine for:
 *  1) 12 Systemic Barrier Investigation Themes & 5-Part Epistemic Evidence Convergence
 *  2) Systemic Barrier Heatmap (Departments × Workplace Barriers, missing never = 0)
 *  3) Multi-Organization Comparison (2–4 departments + Public Service Benchmark)
 *  4) Automatic Chart Recommendation & Compatibility Guard for the Guided Chart Builder
 *  5) GC Equity Deep-Link Parser (thematic, equity-group, departmental, and advanced routes)
 */
import {
  CorrelationCell,
  DashboardFilters,
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityGroupKey,
  Language,
  MetricDefinition,
  SystemicBarrierThemeId,
  ViewTab,
} from '../types/equity';
import { extractDepartmentMetric, isTautologicalPair } from './analytics';
import { CustomChartType } from './chartBuilder';
import { getDeptAcronym, getGroupLabel, IDENTITY_GROUPS } from './i18n';
import {
  computePairDiagnostics,
  getMeasureMeta,
  summarizeOrganizationDistribution,
} from './measureRegistry';
import { EvidenceTabId } from './userFriendlyTools';

export interface SystemicBarrierTheme {
  id: SystemicBarrierThemeId;
  slugs: string[];
  titleEn: string;
  titleFr: string;
  summaryEn: string;
  summaryFr: string;
  primaryMetricIds: string[];
  defaultPair: { xId: string; yId: string };
  relatedView: ViewTab;
  relatedEvidenceTab?: EvidenceTabId;
  recommendedGroup?: IdentityGroupKey;
  documentedFindingsEn: Array<{ source: string; text: string }>;
  documentedFindingsFr: Array<{ source: string; text: string }>;
  questionsEn: string[];
  questionsFr: string[];
  evidenceGapsEn: string[];
  evidenceGapsFr: string[];
}

export const SYSTEMIC_BARRIER_THEMES: SystemicBarrierTheme[] = [
  {
    id: 'recruitment',
    slugs: ['recruitment', 'hiring', 'staffing', 'dotation', 'recrutement'],
    titleEn: 'Recruitment and hiring',
    titleFr: 'Recrutement et dotation',
    summaryEn:
      'Examine hiring bias reports, trust in bias-reduction measures, assessment stages, and appointment equity across PSEA organizations.',
    summaryFr:
      'Examinez les préjugés signalés en dotation, la confiance envers la réduction des biais, les étapes d’évaluation et l’équité des nominations.',
    primaryMetricIds: ['snps_sta14a', 'snps_sta13', 'wfa_gap', 'rep'],
    defaultPair: { xId: 'snps_sta14a', yId: 'pses_q65' },
    relatedView: 'datasets',
    relatedEvidenceTab: 'staffing',
    documentedFindingsEn: [
      {
        source: 'PSC Staffing and Non-Partisanship Survey (SNPS 2025)',
        text: 'Employees from equity-deserving groups consistently report higher rates of perceived bias or barriers in hiring processes than non-equity peers.',
      },
      {
        source: 'PSC Audit of Employment Equity Representation in Recruitment',
        text: 'Drop-offs vary sharply by staffing stage—including screening, written assessments, interviews, and second-language evaluation.',
      },
    ],
    documentedFindingsFr: [
      {
        source: 'Sondage sur la dotation et l’impartialité politique (SDNP 2025)',
        text: 'Les employés des groupes en quête d’équité signalent plus souvent des préjugés ou obstacles en dotation que leurs collègues.',
      },
      {
        source: 'Vérification de la CFP sur la représentation en recrutement',
        text: 'Les écarts varient fortement selon l’étape : présélection, examens écrits, entrevues et évaluation de langue seconde.',
      },
    ],
    questionsEn: [
      'Do organizations with higher reported hiring bias also show wider representation gaps against Canadian workforce availability?',
      'Which specific assessment stages (screening, interviews, official languages) produce the steepest drop-offs for each equity group?',
    ],
    questionsFr: [
      'Les organisations présentant plus de préjugés en dotation affichent-elles aussi des écarts plus marqués par rapport au marché du travail?',
      'Quelles étapes d’évaluation (présélection, entrevues, langues officielles) créent les plus fortes chutes pour chaque groupe?',
    ],
    evidenceGapsEn: [
      'SNPS 2025 covers Public Service Employment Act (PSEA) organizations (26.8% response rate) and excludes separate agencies such as CRA, Parks Canada, and CSIS.',
      'Cross-sectional hiring rates cannot be equated with individual longitudinal cohort progression without linked PSC applicant-to-appointment tracking.',
    ],
    evidenceGapsFr: [
      'Le SDNP 2025 couvre les organismes assujettis à la LEFP (taux de réponse de 26,8 %) et exclut les employeurs distincts comme l’ARC ou Parcs Canada.',
      'Les taux transversaux d’embauche ne remplacent pas un suivi longitudinal individuel des cohortes de candidats.',
    ],
  },
  {
    id: 'career',
    slugs: ['career', 'advancement', 'promotion', 'promotions', 'avancement'],
    titleEn: 'Career advancement',
    titleFr: 'Avancement professionnel',
    summaryEn:
      'Connect executive representation levels, perceived promotion fairness, acting and promotion rates, and reported staffing barriers.',
    summaryFr:
      'Reliez la représentation aux niveaux de direction (EX), l’équité perçue des promotions, les taux d’avancement et les obstacles en dotation.',
    primaryMetricIds: ['pses_q45', 'snps_sta14a', 'rep', 'cta_rep_chg'],
    defaultPair: { xId: 'pses_q45', yId: 'snps_sta13' },
    relatedView: 'timelines',
    documentedFindingsEn: [
      {
        source: 'TBS Employment Equity Workforce Data (2025)',
        text: 'Representation at executive (EX) levels remains lower than overall workforce representation for Indigenous, Black, racialized, and disabled employees across many departments.',
      },
      {
        source: 'PSC Promotion Rate Studies & PSES 2024 (Q45)',
        text: 'Longitudinal promotion rates and perceived promotion opportunities diverge markedly across equity groups, especially for Black employees and persons with disabilities.',
      },
    ],
    documentedFindingsFr: [
      {
        source: 'Données sur l’effectif en équité en emploi du SCT (2025)',
        text: 'La représentation au niveau de la direction (EX) demeure inférieure à la part globale de l’effectif pour plusieurs groupes en quête d’équité.',
      },
      {
        source: 'Études de la CFP sur les taux de promotion et SAFF 2024 (Q45)',
        text: 'Les taux longitudinaux de promotion et la perception des possibilités d’avancement varient nettement selon les groupes.',
      },
    ],
    questionsEn: [
      'Where does representation drop off most sharply between feeder classifications, EX-01 entry, and senior executive levels?',
      'Do organizations reporting formal sponsorship or leadership programs show measurable promotion improvements?',
    ],
    questionsFr: [
      'Où la représentation chute-t-elle le plus entre les groupes relève, l’entrée EX-01 et les cadres supérieurs?',
      'Les organisations déclarant des programmes de parrainage affichent-elles des progrès mesurables en promotion?',
    ],
    evidenceGapsEn: [
      'Cross-sectional EX-level snapshots show who holds executive roles today, not cohort promotion speed for identical entry cohorts.',
      'Several micro-agencies have suppressed EX counts for privacy protection and cannot be compared at the EX-01 to EX-05 level.',
    ],
    evidenceGapsFr: [
      'Les portraits transversaux par niveau EX montrent l’état actuel, pas la vitesse de promotion d’une même cohorte.',
      'Les données EX de plusieurs petits organismes sont supprimées pour confidentialité.',
    ],
  },
  {
    id: 'racism',
    slugs: ['racism', 'discrimination', 'anti-racism', 'racisme'],
    titleEn: 'Racism and discrimination',
    titleFr: 'Racisme et discrimination',
    summaryEn:
      'Compare reported workplace discrimination, comfort speaking about racism, internal branch spikes, and cross-survey staffing bias.',
    summaryFr:
      'Comparez la discrimination au travail, l’aisance à parler de racisme, les pics cachés par direction et les biais en dotation.',
    primaryMetricIds: ['pses_q65', 'pses_q24', 'branch_max_gap', 'snps_sta14a'],
    defaultPair: { xId: 'pses_q65', yId: 'pses_q24' },
    relatedView: 'matrix',
    recommendedGroup: 'black',
    documentedFindingsEn: [
      {
        source: 'PSES 2024 (Q65 & Q24)',
        text: 'Black (15%), Indigenous (16%), racialized (11%), and disabled (21%) employees report higher workplace discrimination than the 9% federal weighted average.',
      },
      {
        source: 'PSES 2024 Branch-Level Comparisons (51 Organizations)',
        text: 'Departmental averages frequently mask localized operational branches where discrimination gaps exceed +15 to +25 percentage points.',
      },
    ],
    documentedFindingsFr: [
      {
        source: 'SAFF 2024 (Q65 et Q24)',
        text: 'Les employés noirs (15 %), autochtones (16 %), racisés (11 %) et handicapés (21 %) signalent plus de discrimination que la moyenne fédérale pondérée (9 %).',
      },
      {
        source: 'Comparaisons par direction du SAFF 2024 (51 organisations)',
        text: 'Les moyennes ministérielles masquent souvent des directions opérationnelles où les écarts dépassent +15 à +25 points.',
      },
    ],
    questionsEn: [
      'Which operational branches inside otherwise moderate departments experience severe localized discrimination gaps?',
      'Why do some organizations with high racialized workforce share still show elevated discrimination and low comfort discussing racism?',
    ],
    questionsFr: [
      'Quelles directions opérationnelles présentent des écarts graves malgré une moyenne ministérielle modérée?',
      'Pourquoi certains ministères à forte représentation racisée conservent-ils des taux élevés de discrimination?',
    ],
    evidenceGapsEn: [
      'PSES 2017 used a 2-year recall window whereas 2019–2024 measure the past 12 months; direct 2017 vs. 2024 level comparisons must account for this wording change.',
      'Small organizations (<100 staff) can appear at 0% due to rounding or small respondent bases; check sample size (n) and confidence intervals.',
    ],
    evidenceGapsFr: [
      'Le SAFF 2017 utilisait une fenêtre de 2 ans contre 12 mois de 2019 à 2024; ce changement méthodologique limite les comparaisons directes.',
      'Les petits organismes (<100 employés) peuvent afficher 0 % par arrondissement ou petit échantillon.',
    ],
  },
  {
    id: 'harassment',
    slugs: ['harassment', 'reprisal', 'harcelement', 'represailles'],
    titleEn: 'Harassment and reprisal',
    titleFr: 'Harcèlement et représailles',
    summaryEn:
      'Examine workplace harassment alongside fear of reprisal, psychological safety, and organization-level patterns across 60+ departments.',
    summaryFr:
      'Examinez le harcèlement au travail en lien avec la crainte de représailles, la santé psychologique et les tendances par organisation.',
    primaryMetricIds: ['pses_q58', 'pses_q65', 'pses_q42', 'pses_q24'],
    defaultPair: { xId: 'pses_q58', yId: 'pses_q42' },
    relatedView: 'bias',
    documentedFindingsEn: [
      {
        source: 'PSES 2024 (Q58, Q65 & Q42)',
        text: 'Organizations with elevated workplace harassment closely overlap with higher discrimination and sharply lower confidence in starting formal recourse without fear of reprisal.',
      },
    ],
    documentedFindingsFr: [
      {
        source: 'SAFF 2024 (Q58, Q65 et Q42)',
        text: 'Les organisations où le harcèlement est élevé affichent aussi plus de discrimination et une confiance nettement plus faible envers un recours sans représailles.',
      },
    ],
    questionsEn: [
      'Where do high harassment rates combine with low confidence in retaliation-free recourse?',
      'How do non-reporting reasons differ for racialized, Black, and 2SLGBTQIA+ employees?',
    ],
    questionsFr: [
      'Où les taux élevés de harcèlement se combinent-ils à une faible confiance dans les recours sans représailles?',
      'Comment les motifs de non-signalement varient-ils selon les groupes?',
    ],
    evidenceGapsEn: [
      'Survey percentages reflect self-reported experiences and perceived recourse safety, not administrative counts of formal harassment notices filed.',
    ],
    evidenceGapsFr: [
      'Les pourcentages de sondage reflètent les expériences déclarées et la confiance perçue, et non le nombre administratif de plaintes déposées.',
    ],
  },
  {
    id: 'accommodations',
    slugs: ['accommodations', 'accommodation', 'dta', 'adaptation', 'disability'],
    titleEn: 'Duty to accommodate',
    titleFr: 'Obligation d’adaptation',
    summaryEn:
      'Compare accommodation requests, comfort requesting adjustments, satisfaction across disability types, and intersectional disparities.',
    summaryFr:
      'Comparez les demandes d’adaptation, l’aisance à demander des mesures, la satisfaction par type de handicap et les écarts intersectionnels.',
    primaryMetricIds: ['dta_sat_gap', 'pses_q65', 'pses_q24', 'pses_q42'],
    defaultPair: { xId: 'dta_sat_gap', yId: 'pses_q65' },
    relatedView: 'datasets',
    relatedEvidenceTab: 'justice',
    recommendedGroup: 'pwd',
    documentedFindingsEn: [
      {
        source: 'PSES 2024 Accommodation Series (Q84–Q88)',
        text: 'Persons with disabilities report the highest workplace discrimination rate (21%) among major designated groups, with wide variation across 15 specific disability types.',
      },
    ],
    documentedFindingsFr: [
      {
        source: 'Série adaptation du SAFF 2024 (Q84–Q88)',
        text: 'Les personnes en situation de handicap déclarent le taux de discrimination le plus élevé (21 %), avec d’importantes variations entre 15 types de handicaps.',
      },
    ],
    questionsEn: [
      'How do comfort requesting accommodations and satisfaction with implemented measures vary across departments and disability types?',
      'Do organizations with lower accommodation comfort also show lower psychological health and higher discrimination?',
    ],
    questionsFr: [
      'Comment l’aisance à demander une adaptation et la satisfaction varient-elles selon les ministères et types de handicaps?',
      'Les organisations où l’aisance à demander une adaptation est faible affichent-elles aussi une santé psychologique plus basse?',
    ],
    evidenceGapsEn: [
      'Department-level accommodation satisfaction gaps for racialized and Black employees remain under methodological verification and are held from cross-org correlation scoring until confirmed.',
      'Published PSES accommodation data do not include administrative turnaround times (days to fulfill a request).',
    ],
    evidenceGapsFr: [
      'Les écarts ministériels de satisfaction en adaptation pour les groupes racisés et noirs sont en cours de vérification méthodologique et exclus des corrélations.',
      'Les données du SAFF n’indiquent pas les délais administratifs de traitement des demandes.',
    ],
  },
  {
    id: 'representation',
    slugs: ['representation', 'workforce', 'ee', 'wfa', 'effectif'],
    titleEn: 'Representation',
    titleFr: 'Représentation',
    summaryEn:
      'Compare 2017–2025 Core Public Administration workforce representation against Canadian workforce availability benchmarks and 2021–2025 growth.',
    summaryFr:
      'Comparez la représentation de 2017 à 2025 dans l’APC aux repères de disponibilité sur le marché du travail et à la croissance 2021–2025.',
    primaryMetricIds: ['rep', 'wfa_gap', 'cta_rep_chg', 'plan_targets'],
    defaultPair: { xId: 'rep', yId: 'wfa_gap' },
    relatedView: 'overview',
    documentedFindingsEn: [
      {
        source: 'TBS Employment Equity in the Public Service (March 31, 2025)',
        text: 'Across 71 Core Public Administration organizations (266,935 employees), representation growth varies substantially by department, occupational category, and designated group.',
      },
    ],
    documentedFindingsFr: [
      {
        source: 'Équité en matière d’emploi dans la fonction publique du SCT (31 mars 2025)',
        text: 'Dans les 71 organisations de l’APC (266 935 employés), la progression varie fortement selon le ministère, la catégorie professionnelle et le groupe.',
      },
    ],
    questionsEn: [
      'Which organizations remain furthest below Canadian workforce availability despite headline public-service growth?',
      'Where does strong overall workforce share coexist with weak workplace safety ("representation without inclusion")?',
    ],
    questionsFr: [
      'Quelles organisations restent les plus éloignées des repères du marché du travail malgré la croissance globale?',
      'Où une forte représentation coexiste-t-elle avec des obstacles persistants en milieu de travail?',
    ],
    evidenceGapsEn: [
      'Separate agencies (e.g., CRA, Parks Canada, CFIA, NRC) report under distinct employer regimes outside the 266,935 CPA headcount and are flagged separately.',
      '2SLGBTQIA+ employees and disaggregated Black workforce availability benchmarks are not yet formally designated under the Employment Equity Act.',
    ],
    evidenceGapsFr: [
      'Les employeurs distincts (ARC, Parcs Canada, ACIA, CNRC) relèvent de régimes distincts hors des 266 935 employés de l’APC.',
      'Les personnes 2ELGBTQIA+ et les repères de disponibilité pour les employés noirs ne font pas encore partie des quatre groupes désignés de la Loi.',
    ],
  },
  {
    id: 'languages',
    slugs: ['languages', 'official-languages', 'bilingual', 'fol', 'langues'],
    titleEn: 'Official languages',
    titleFr: 'Langues officielles',
    summaryEn:
      'Analyze official-language discrimination gaps in bilingual regions, bilingual staffing requirements, and second-language evaluation barriers.',
    summaryFr:
      'Analysez les écarts de discrimination selon la langue officielle, les exigences de bilinguisme et les obstacles liés à la langue seconde.',
    primaryMetricIds: ['fol_q65_gap', 'pses_q45', 'snps_sta14a', 'pses_q65'],
    defaultPair: { xId: 'fol_q65_gap', yId: 'pses_q45' },
    relatedView: 'datasets',
    relatedEvidenceTab: 'canada',
    documentedFindingsEn: [
      {
        source: 'PSES 2024 Official Languages Slices & SNPS 2025 Staffing Stages',
        text: 'Second-language evaluation is repeatedly cited as a staffing barrier in SNPS 2025, while Anglophone vs. Francophone discrimination gaps vary across bilingual regions.',
      },
    ],
    documentedFindingsFr: [
      {
        source: 'Données langues officielles du SAFF 2024 et étapes du SDNP 2025',
        text: 'L’évaluation de langue seconde revient fréquemment comme obstacle en dotation dans le SDNP 2025.',
      },
    ],
    questionsEn: [
      'How do second-language evaluation barriers intersect with promotion opportunities for equity-deserving groups?',
      'Where in Canada are bilingual imperatives concentrated relative to regional workforce diversity?',
    ],
    questionsFr: [
      'Comment les obstacles liés à la langue seconde interagissent-ils avec les possibilités de promotion?',
      'Où les postes bilingues sont-ils concentrés par rapport à la diversité régionale?',
    ],
    evidenceGapsEn: [
      'Official-language discrimination slices are published for 47 organizations with sufficient bilingual-region respondents; smaller regional bodies are suppressed.',
    ],
    evidenceGapsFr: [
      'Les écarts par langue officielle sont publiés pour 47 organisations ayant assez de répondants en régions bilingues.',
    ],
  },
  {
    id: 'mental-health',
    slugs: ['mental-health', 'psych', 'wellbeing', 'sante-mentale', 'sante'],
    titleEn: 'Mental health',
    titleFr: 'Santé mentale',
    summaryEn:
      'Examine psychological workplace health, workload sustainability, and how mental-health scores track closely with discrimination and harassment.',
    summaryFr:
      'Examinez la santé psychologique au travail, la charge de travail et le lien étroit avec la discrimination et le harcèlement.',
    primaryMetricIds: ['pses_q24', 'pses_q42', 'pses_q65', 'pses_q58'],
    defaultPair: { xId: 'pses_q24', yId: 'pses_q65' },
    relatedView: 'matrix',
    documentedFindingsEn: [
      {
        source: 'PSES 2024 Psychological Health Series (Q81, Q77, Q78)',
        text: 'Positive psychological workplace health dropped from 68% in 2022 to 59% in 2024 across the federal public service and strongly tracks inversely with discrimination across organizations.',
      },
    ],
    documentedFindingsFr: [
      {
        source: 'Série santé psychologique du SAFF 2024 (Q81, Q77, Q78)',
        text: 'La santé psychologique positive a reculé de 68 % en 2022 à 59 % en 2024 et évolue fortement à l’inverse de la discrimination entre organisations.',
      },
    ],
    questionsEn: [
      'Which departments show the widest gap between executive and non-executive perceptions of psychological health?',
      'How did psychological health shift between 2019, 2022, and 2024 across equity-deserving groups?',
    ],
    questionsFr: [
      'Quels ministères affichent le plus grand écart entre cadres et personnel sur la santé psychologique?',
      'Comment la santé psychologique a-t-elle évolué entre 2019, 2022 et 2024 selon les groupes?',
    ],
    evidenceGapsEn: [
      'Organization-level correlation between mental health and discrimination reflects institutional patterns, not individual clinical causality.',
    ],
    evidenceGapsFr: [
      'La corrélation entre santé psychologique et discrimination au niveau ministériel reflète des tendances organisationnelles, pas une causalité clinique individuelle.',
    ],
  },
  {
    id: 'leadership',
    slugs: ['leadership', 'accountability', 'executives', 'cta', 'cadres'],
    titleEn: 'Leadership accountability',
    titleFr: 'Responsabilisation des dirigeants',
    summaryEn:
      'Compare executive vs. non-executive workplace perception gaps, Call to Action reported initiatives, and measurable 2026–27 Departmental Plan targets.',
    summaryFr:
      'Comparez les écarts de perception entre cadres et personnel, les initiatives de l’Appel à l’action et les cibles mesurables des plans 2026–2027.',
    primaryMetricIds: ['cta_actions', 'plan_targets', 'cta_rep_chg', 'pses_q42'],
    defaultPair: { xId: 'cta_actions', yId: 'pses_q42' },
    relatedView: 'bias',
    documentedFindingsEn: [
      {
        source: 'Call to Action Letters (2021–2024) & 2026–27 Departmental Plans',
        text: 'Self-reported equity action counts show weak organization-level correlation with subsequent representation growth or lower workplace discrimination.',
      },
    ],
    documentedFindingsFr: [
      {
        source: 'Lettres de l’Appel à l’action (2021–2024) et plans ministériels 2026–2027',
        text: 'Le nombre d’initiatives déclarées est faiblement corrélé avec la croissance réelle de la représentation ou la baisse de la discrimination.',
      },
    ],
    questionsEn: [
      'Where is the executive-vs-staff perception gap on psychological safety and inclusion widest?',
      'Do departments with measurable equity targets in their 2026–27 plans also fund employee networks?',
    ],
    questionsFr: [
      'Où l’écart de perception entre dirigeants et employés est-il le plus marqué?',
      'Les ministères dotés de cibles mesurables financent-ils aussi leurs réseaux d’employés?',
    ],
    evidenceGapsEn: [
      'Call to Action initiative counts measure reported activity volume rather than independently audited implementation fidelity.',
    ],
    evidenceGapsFr: [
      'Le décompte d’initiatives de l’Appel à l’action mesure le volume déclaré plutôt qu’une vérification indépendante des résultats.',
    ],
  },
  {
    id: 'austerity',
    slugs: ['austerity', 'cuts', 'reductions', 'fte', 'term', 'compressions'],
    titleEn: 'Workforce reductions',
    titleFr: 'Réductions d’effectifs',
    summaryEn:
      'Examine federal workforce contraction, term and youth employment vulnerability, and planned 3-year departmental FTE reductions without spending data.',
    summaryFr:
      'Examinez la contraction des effectifs fédéraux, la vulnérabilité des emplois temporaires et les réductions prévues d’ETP sur 3 ans.',
    primaryMetricIds: ['cta_rep_chg', 'rep', 'wfa_gap', 'pses_q45'],
    defaultPair: { xId: 'cta_rep_chg', yId: 'rep' },
    relatedView: 'datasets',
    relatedEvidenceTab: 'austerity',
    documentedFindingsEn: [
      {
        source: 'PBO Quarterly Headcount (2015–2026) & GC InfoBase Planned FTEs',
        text: 'Workforce reductions disproportionately affect term, casual, and newer employees—cohorts where equity-deserving and younger staff often hold higher shares.',
      },
    ],
    documentedFindingsFr: [
      {
        source: 'Effectifs trimestriels du DPB (2015–2026) et ETP prévus d’InfoBase GC',
        text: 'Les réductions d’effectifs touchent de façon disproportionnée les postes temporaires et le personnel récent.',
      },
    ],
    questionsEn: [
      'Which departments plan the sharpest FTE contractions over the next three fiscal years?',
      'How did historical fiscal contractions affect equity representation trends?',
    ],
    questionsFr: [
      'Quels ministères prévoient les plus fortes réductions d’ETP au cours des trois prochains exercices?',
      'Comment les compressions antérieures ont-elles influé sur la représentation?',
    ],
    evidenceGapsEn: [
      'Departmental equity spending and general-population fiscal datasets are deliberately excluded; analysis focuses strictly on employment headcounts, tenure, and FTEs.',
    ],
    evidenceGapsFr: [
      'Les données de dépenses budgétaires sont exclues; l’analyse porte strictement sur les effectifs, la durée d’emploi et les ETP.',
    ],
  },
  {
    id: 'recourse',
    slugs: ['recourse', 'complaints', 'grievance', 'safety', 'plaintes', 'recours'],
    titleEn: 'Recourse and complaints',
    titleFr: 'Recours et plaintes',
    summaryEn:
      'Connect formal recourse safety (fear of reprisal), reasons employees do not file complaints, discrimination levels, and tribunal/oversight context.',
    summaryFr:
      'Reliez la sécurité des recours officiels (crainte de représailles), les motifs de non-signalement, la discrimination et la surveillance.',
    primaryMetricIds: ['pses_q42', 'pses_q65', 'pses_q58', 'pses_q24'],
    defaultPair: { xId: 'pses_q42', yId: 'pses_q65' },
    relatedView: 'bias',
    documentedFindingsEn: [
      {
        source: 'PSES 2024 (Q42 & Reasons for Not Filing)',
        text: 'Lack of confidence that action would be taken and fear of reprisal remain the leading barriers preventing employees from initiating formal recourse.',
      },
    ],
    documentedFindingsFr: [
      {
        source: 'SAFF 2024 (Q42 et motifs de non-signalement)',
        text: 'Le manque de confiance envers un suivi concret et la crainte de représailles demeurent les principaux freins au recours officiel.',
      },
    ],
    questionsEn: [
      'Which organizations combine high discrimination with the lowest confidence in retaliation-free recourse?',
      'How strongly does complaint safety track with trust in fair hiring across independent surveys?',
    ],
    questionsFr: [
      'Quelles organisations cumulent forte discrimination et faible confiance envers un recours sans représailles?',
      'Dans quelle mesure la sécurité des plaintes est-elle liée à la confiance en dotation?',
    ],
    evidenceGapsEn: [
      'PSES Q42 measures perceived ability to initiate formal recourse without fear of reprisal, not actual resolution rates or legal outcomes.',
    ],
    evidenceGapsFr: [
      'La question Q42 mesure la perception de sécurité pour entamer un recours, pas le taux de résolution des dossiers.',
    ],
  },
  {
    id: 'intersectionality',
    slugs: ['intersectionality', 'intersectional', 'groups', 'subgroups', 'intersectionnalite'],
    titleEn: 'Intersectionality',
    titleFr: 'Intersectionnalité',
    summaryEn:
      'Compare 68+ intersectional identity profiles, 15 disability types, disaggregated racialized communities, and 2SLGBTQIA+ subgroups.',
    summaryFr:
      'Comparez plus de 68 profils intersectionnels, 15 types de handicaps, les communautés racisées désagrégées et les sous-groupes 2ELGBTQIA+.',
    primaryMetricIds: ['pses_q65', 'pses_q58', 'pses_q42', 'pses_q45'],
    defaultPair: { xId: 'pses_q65', yId: 'pses_q42' },
    relatedView: 'barriers',
    recommendedGroup: 'black',
    documentedFindingsEn: [
      {
        source: 'PSES 2024 Disaggregated & Intersectional Tables',
        text: 'Employees holding overlapping marginalized identities—such as Indigenous or Black persons with disabilities or transgender/non-binary staff—experience compounding disparities far steeper than broad group averages.',
      },
    ],
    documentedFindingsFr: [
      {
        source: 'Tableaux désagrégés et intersectionnels du SAFF 2024',
        text: 'Les personnes cumulant plusieurs identités marginalisées vivent des écarts nettement plus marqués que les moyennes par grand groupe.',
      },
    ],
    questionsEn: [
      'Which disaggregated racialized communities and disability types face the steepest workplace gaps?',
      'How do overlapping gender, Indigenous, Black, disability, and 2SLGBTQIA+ identities compound workplace barriers?',
    ],
    questionsFr: [
      'Quelles communautés racisées et quels types de handicaps subissent les plus forts écarts?',
      'Comment les identités croisées amplifient-elles les obstacles au travail?',
    ],
    evidenceGapsEn: [
      'Intersectional tables are published primarily at the public-service-wide level because department-by-intersectional cells are frequently suppressed for confidentiality (n < 10).',
    ],
    evidenceGapsFr: [
      'Les données intersectionnelles sont surtout publiées à l’échelle globale car les cellules ministérielles croisées sont souvent supprimées (n < 10).',
    ],
  },
];

export interface ConvergingEvidenceItem {
  metricId: string;
  label: string;
  sourceLabel: string;
  sourceUrl: string;
  year: string;
  weightedValue: number | null;
  unweightedOrgMean: number | null;
  ci95HalfWidth: number | null;
  benchmarkAll: number | null;
  gapVsBenchmarkPP: number | null;
  orgCount: number;
  unit: '%' | 'pp' | 'count';
  higherIsBarrier: boolean;
}

export interface ConvergenceCorrelationItem {
  xId: string;
  yId: string;
  xLabel: string;
  yLabel: string;
  r: number;
  n: number;
  passesFdr: boolean;
  fdrQValue: number | null;
}

export interface ThemeConvergenceDossier {
  theme: SystemicBarrierTheme;
  convergingEvidence: ConvergingEvidenceItem[];
  quantitativeCorrelations: ConvergenceCorrelationItem[];
  documentedFindings: Array<{ source: string; text: string }>;
  questionsToInvestigate: string[];
  evidenceGaps: string[];
}

export function getThemeById(id: SystemicBarrierThemeId): SystemicBarrierTheme {
  return SYSTEMIC_BARRIER_THEMES.find((t) => t.id === id) || SYSTEMIC_BARRIER_THEMES[0];
}

export function buildThemeConvergenceDossier(
  themeId: SystemicBarrierThemeId,
  snapshot: GcEquitySnapshot,
  departments: DepartmentRecord[],
  filters: DashboardFilters,
  matrix: Record<string, CorrelationCell>,
  metrics: MetricDefinition[],
  lang: Language
): ThemeConvergenceDossier {
  const theme = getThemeById(themeId);
  const convergingEvidence: ConvergingEvidenceItem[] = [];

  for (const metricId of theme.primaryMetricIds) {
    const mDef = metrics.find((m) => m.id === metricId);
    const meta = getMeasureMeta(metricId);
    const dist = summarizeOrganizationDistribution(departments, (d) =>
      extractDepartmentMetric(d, metricId, filters.identityGroup, filters.year)
    );
    const allDist = summarizeOrganizationDistribution(departments, (d) =>
      extractDepartmentMetric(d, metricId, 'all', filters.year)
    );

    // Public-service published benchmark where available
    let benchmarkAll: number | null = allDist.weightedMean ?? allDist.unweightedMean;
    if (metricId === 'pses_q65' && snapshot.publicServiceBenchmark.psesAll?.Q65 != null) {
      benchmarkAll = snapshot.publicServiceBenchmark.psesAll.Q65;
    } else if (metricId === 'pses_q58' && snapshot.publicServiceBenchmark.psesAll?.Q58 != null) {
      benchmarkAll = snapshot.publicServiceBenchmark.psesAll.Q58;
    } else if (metricId === 'pses_q42' && snapshot.publicServiceBenchmark.psesAll?.Q42 != null) {
      benchmarkAll = snapshot.publicServiceBenchmark.psesAll.Q42;
    } else if (metricId === 'pses_q45' && snapshot.publicServiceBenchmark.psesAll?.Q45 != null) {
      benchmarkAll = snapshot.publicServiceBenchmark.psesAll.Q45;
    } else if (metricId === 'pses_q24' && snapshot.publicServiceBenchmark.psesAll?.Q24 != null) {
      benchmarkAll = snapshot.publicServiceBenchmark.psesAll.Q24;
    } else if (metricId === 'pses_q81' && snapshot.publicServiceBenchmark.psesAll?.Q81 != null) {
      benchmarkAll = snapshot.publicServiceBenchmark.psesAll.Q81;
    }

    const focusValue = dist.weightedMean ?? dist.unweightedMean;
    const gapVsBenchmarkPP =
      focusValue !== null &&
      benchmarkAll !== null &&
      filters.identityGroup !== 'all' &&
      (mDef?.unit ?? '%') === '%'
        ? Number((focusValue - benchmarkAll).toFixed(1))
        : null;

    convergingEvidence.push({
      metricId,
      label: mDef
        ? lang === 'fr'
          ? mDef.shortLabelFr
          : mDef.shortLabel
        : lang === 'fr'
        ? meta.labelFr
        : meta.labelEn,
      sourceLabel: meta.sourceFile,
      sourceUrl: meta.sourceUrl,
      year: meta.dataYear,
      weightedValue: dist.weightedMean,
      unweightedOrgMean: dist.unweightedMean,
      ci95HalfWidth: dist.ci95HalfWidth,
      benchmarkAll,
      gapVsBenchmarkPP,
      orgCount: dist.orgCount,
      unit: mDef?.unit ?? '%',
      higherIsBarrier: mDef?.higherIsBarrier ?? true,
    });
  }

  const quantitativeCorrelations: ConvergenceCorrelationItem[] = [];
  const seenPairs = new Set<string>();
  const themeMetricSet = new Set(theme.primaryMetricIds);

  for (let i = 0; i < metrics.length; i++) {
    for (let j = i + 1; j < metrics.length; j++) {
      const mx = metrics[i];
      const my = metrics[j];
      if (!themeMetricSet.has(mx.id) && !themeMetricSet.has(my.id)) continue;
      if (isTautologicalPair(mx.id, my.id)) continue;
      const key = `${mx.id}__${my.id}`;
      if (seenPairs.has(key)) continue;
      const cell = matrix[key];
      if (!cell || cell.r === null || cell.n < 8 || Math.abs(cell.r) < 0.25) continue;
      seenPairs.add(key);
      const diag = computePairDiagnostics(cell, matrix, metrics);
      quantitativeCorrelations.push({
        xId: mx.id,
        yId: my.id,
        xLabel: lang === 'fr' ? mx.shortLabelFr : mx.shortLabel,
        yLabel: lang === 'fr' ? my.shortLabelFr : my.shortLabel,
        r: cell.r,
        n: cell.n,
        passesFdr: diag.passesFdr05,
        fdrQValue: diag.fdrQValue,
      });
    }
  }
  quantitativeCorrelations.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));

  return {
    theme,
    convergingEvidence,
    quantitativeCorrelations: quantitativeCorrelations.slice(0, 5),
    documentedFindings: lang === 'fr' ? theme.documentedFindingsFr : theme.documentedFindingsEn,
    questionsToInvestigate: lang === 'fr' ? theme.questionsFr : theme.questionsEn,
    evidenceGaps: lang === 'fr' ? theme.evidenceGapsFr : theme.evidenceGapsEn,
  };
}

export interface HeatmapBarrierColumn {
  id: string;
  labelEn: string;
  labelFr: string;
  unit: '%' | 'pp';
  higherIsBarrier: boolean;
  year: string;
  sourceYear: 2024 | 2025;
}

export const HEATMAP_BARRIER_COLUMNS: HeatmapBarrierColumn[] = [
  {
    id: 'pses_q65',
    labelEn: 'Discrimination',
    labelFr: 'Discrimination',
    unit: '%',
    higherIsBarrier: true,
    year: 'PSES 2024',
    sourceYear: 2024,
  },
  {
    id: 'pses_q58',
    labelEn: 'Harassment',
    labelFr: 'Harcèlement',
    unit: '%',
    higherIsBarrier: true,
    year: 'PSES 2024',
    sourceYear: 2024,
  },
  {
    id: 'pses_q42',
    labelEn: 'Safe Recourse',
    labelFr: 'Recours sûr',
    unit: '%',
    higherIsBarrier: false,
    year: 'PSES 2024',
    sourceYear: 2024,
  },
  {
    id: 'snps_sta14a',
    labelEn: 'Hiring Bias',
    labelFr: 'Biais dotation',
    unit: '%',
    higherIsBarrier: true,
    year: 'SNPS 2025',
    sourceYear: 2025,
  },
  {
    id: 'branch_max_gap',
    labelEn: 'Branch Spike',
    labelFr: 'Pic direction',
    unit: 'pp',
    higherIsBarrier: true,
    year: 'PSES 2024',
    sourceYear: 2024,
  },
  {
    id: 'pses_q24',
    labelEn: 'Safe to speak about racism',
    labelFr: 'À l’aise de parler de racisme',
    unit: '%',
    higherIsBarrier: false,
    year: 'PSES 2024',
    sourceYear: 2024,
  },
];

export type HeatmapSeverity = 'high' | 'elevated' | 'moderate' | 'favorable' | 'missing';

export interface SystemicHeatmapCell {
  columnId: string;
  value: number | null;
  benchmark: number | null;
  gapVsBenchmark: number | null;
  severity: HeatmapSeverity;
}

export interface SystemicHeatmapRow {
  deptId: string;
  nameEn: string;
  nameFr: string;
  acronymEn: string;
  acronymFr: string;
  employees: number | null;
  sector: string;
  elevatedCount: number;
  measuredCount: number;
  cells: SystemicHeatmapCell[];
}

export function buildSystemicBarrierHeatmap(
  departments: DepartmentRecord[],
  identityGroup: IdentityGroupKey,
  _year: number,
  sortBy: 'barriers' | 'employees' = 'barriers',
  limit = 18
): {
  columns: HeatmapBarrierColumn[];
  benchmarks: Record<string, number | null>;
  rows: SystemicHeatmapRow[];
} {
  const benchmarks: Record<string, number | null> = {};
  const stdDevs: Record<string, number> = {};

  for (const col of HEATMAP_BARRIER_COLUMNS) {
    const vals = departments
      .map((d) => extractDepartmentMetric(d, col.id, identityGroup, col.sourceYear))
      .filter((v): v is number => v !== null && Number.isFinite(v));
    benchmarks[col.id] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    if (vals.length >= 2) {
      const m = vals.reduce((a, b) => a + b, 0) / vals.length;
      const variance = vals.reduce((a, b) => a + (b - m) ** 2, 0) / (vals.length - 1);
      stdDevs[col.id] = Math.max(2, Math.sqrt(variance));
    } else {
      stdDevs[col.id] = 4;
    }
  }

  const rows: SystemicHeatmapRow[] = departments.map((dept) => {
    let elevatedCount = 0;
    let measuredCount = 0;

    const cells: SystemicHeatmapCell[] = HEATMAP_BARRIER_COLUMNS.map((col) => {
      const val = extractDepartmentMetric(dept, col.id, identityGroup, col.sourceYear);
      const bench = benchmarks[col.id];
      if (val === null) {
        return {
          columnId: col.id,
          value: null,
          benchmark: bench,
          gapVsBenchmark: null,
          severity: 'missing',
        };
      }
      measuredCount++;
      const diff = bench !== null ? Number((val - bench).toFixed(1)) : null;
      // Adverse direction positive score
      const adverseDelta = diff === null ? 0 : col.higherIsBarrier ? diff : -diff;
      const z = adverseDelta / (stdDevs[col.id] || 4);

      let severity: HeatmapSeverity = 'moderate';
      if (z >= 0.85) {
        severity = 'high';
        elevatedCount++;
      } else if (z >= 0.3) {
        severity = 'elevated';
        elevatedCount++;
      } else if (z <= -0.5) {
        severity = 'favorable';
      }

      return {
        columnId: col.id,
        value: val,
        benchmark: bench,
        gapVsBenchmark: diff,
        severity,
      };
    });

    return {
      deptId: dept.id,
      nameEn: dept.name,
      nameFr: dept.nameFr,
      acronymEn: dept.acronym || '',
      acronymFr: getDeptAcronym(dept.acronym, 'fr'),
      employees: dept.employees,
      sector: dept.sector,
      elevatedCount,
      measuredCount,
      cells,
    };
  });

  const sorted = rows
    .filter((r) => r.measuredCount >= 2)
    .sort((a, b) => {
      if (sortBy === 'employees') {
        return (b.employees ?? 0) - (a.employees ?? 0);
      }
      if (b.elevatedCount !== a.elevatedCount) return b.elevatedCount - a.elevatedCount;
      return (b.employees ?? 0) - (a.employees ?? 0);
    })
    .slice(0, limit);

  return { columns: HEATMAP_BARRIER_COLUMNS, benchmarks, rows: sorted };
}

export interface MultiOrgMetricRow {
  metricId: string;
  labelEn: string;
  labelFr: string;
  yearLabel: string;
  unit: '%' | 'pp' | 'count';
  higherIsBarrier: boolean;
  benchmark: number | null;
  values: Array<{
    deptId: string;
    value: number | null;
    gapVsBenchmark: number | null;
  }>;
}

const MULTI_ORG_METRICS: Array<{
  id: string;
  en: string;
  fr: string;
  year: string;
  unit: '%' | 'pp' | 'count';
  higherIsBarrier: boolean;
}> = [
  { id: 'employees', en: 'CPA Workforce Size', fr: 'Effectif APC', year: '2025', unit: 'count', higherIsBarrier: false },
  { id: 'pses_q65', en: 'Workplace Discrimination', fr: 'Discrimination au travail', year: 'PSES 2024', unit: '%', higherIsBarrier: true },
  { id: 'pses_q58', en: 'Workplace Harassment', fr: 'Harcèlement au travail', year: 'PSES 2024', unit: '%', higherIsBarrier: true },
  { id: 'pses_q42', en: 'Safe to Start Formal Recourse', fr: 'Recours officiel sans crainte', year: 'PSES 2024', unit: '%', higherIsBarrier: false },
  { id: 'pses_q24', en: 'Workplace Respect & Inclusion', fr: 'Respect et inclusion au travail', year: 'PSES 2024', unit: '%', higherIsBarrier: false },
  { id: 'pses_q45', en: 'Promotion Opportunities', fr: 'Possibilités de promotion', year: 'PSES 2024', unit: '%', higherIsBarrier: false },
  { id: 'snps_sta14a', en: 'Reported Bias in Hiring', fr: 'Préjugés signalés en dotation', year: 'SNPS 2025', unit: '%', higherIsBarrier: true },
  { id: 'snps_sta13', en: 'Believe Hiring Reduces Bias', fr: 'Confiance réduction des biais', year: 'SNPS 2025', unit: '%', higherIsBarrier: false },
  { id: 'branch_max_gap', en: 'Peak Internal Branch Gap', fr: 'Pic d’écart par direction', year: 'PSES 2024', unit: 'pp', higherIsBarrier: true },
  { id: 'wfa_gap', en: 'Labour Market Availability Gap', fr: 'Écart c. marché du travail', year: 'EE 2025', unit: 'pp', higherIsBarrier: false },
];

export function buildMultiOrgComparison(
  selectedDepts: DepartmentRecord[],
  allDepartments: DepartmentRecord[],
  identityGroup: IdentityGroupKey,
  year: number
): MultiOrgMetricRow[] {
  return MULTI_ORG_METRICS.map((m) => {
    const dist =
      m.id === 'employees'
        ? null
        : summarizeOrganizationDistribution(allDepartments, (d) =>
            extractDepartmentMetric(d, m.id, identityGroup, year)
          );
    const benchmark = dist ? dist.weightedMean ?? dist.unweightedMean : null;

    return {
      metricId: m.id,
      labelEn: m.en,
      labelFr: m.fr,
      yearLabel: m.year,
      unit: m.unit,
      higherIsBarrier: m.higherIsBarrier,
      benchmark,
      values: selectedDepts.map((dept) => {
        const val =
          m.id === 'employees'
            ? dept.employees
            : extractDepartmentMetric(dept, m.id, identityGroup, year);
        const gapVsBenchmark =
          val !== null && benchmark !== null && m.unit !== 'count'
            ? Number((val - benchmark).toFixed(1))
            : null;
        return { deptId: dept.id, value: val, gapVsBenchmark };
      }),
    };
  });
}

export type GuidedCompareAgainst = 'benchmark' | 'all_employees' | 'all_groups' | 'second_metric';
export type GuidedOrgScope = 'all_orgs' | 'top_12' | 'by_sector' | 'single_org' | 'custom_orgs';
export type GuidedTimeScope = 'latest' | 'all_comparable';

export interface ChartRecommendationResult {
  recommendedType: CustomChartType;
  reasonEn: string;
  reasonFr: string;
  disabledTypes: Partial<Record<CustomChartType, { reasonEn: string; reasonFr: string }>>;
  supportsMultiYear: boolean;
  yearConstraintNoteEn: string | null;
  yearConstraintNoteFr: string | null;
}

const MULTI_YEAR_METRICS = new Set(['rep', 'wfa_gap']);

export function recommendChartVisualization(input: {
  metricId: string;
  identityGroup: IdentityGroupKey;
  compareAgainst: GuidedCompareAgainst;
  orgScope: GuidedOrgScope;
  timeScope: GuidedTimeScope;
}): ChartRecommendationResult {
  const supportsMultiYear = MULTI_YEAR_METRICS.has(input.metricId);
  const disabledTypes: Partial<Record<CustomChartType, { reasonEn: string; reasonFr: string }>> = {};

  if (input.identityGroup === 'all') {
    disabledTypes.dumbbell = {
      reasonEn: 'Select a specific equity group (e.g., Black, Indigenous, Disability) to plot an equity gap.',
      reasonFr: 'Choisissez un groupe d’équité précis pour afficher un écart d’équité.',
    };
  }
  if (!supportsMultiYear) {
    disabledTypes.timeline = {
      reasonEn: 'Published as a single-year survey indicator; select Workforce Share or Market Gap for 2017–2025 trends.',
      reasonFr: 'Indicateur publié pour une seule année de sondage; choisissez Part de l’effectif ou Écart marché pour 2017–2025.',
    };
  }

  let recommendedType: CustomChartType = 'bar';
  let reasonEn = 'Ranked bars clearly compare federal organizations against the public service benchmark.';
  let reasonFr = 'Les barres classées comparent clairement les organisations au repère de la fonction publique.';

  if (input.orgScope === 'single_org') {
    recommendedType = 'profile';
    reasonEn = 'Department Report Card brings all published indicators for one organization into a single profile.';
    reasonFr = 'Le bilan ministériel rassemble tous les indicateurs publiés d’une organisation sur une seule fiche.';
  } else if (input.compareAgainst === 'all_groups') {
    recommendedType = 'groups';
    reasonEn = 'All 7 Groups view compares every published equity group side by side against the overall benchmark.';
    reasonFr = 'La vue des 7 groupes compare chaque groupe d’équité côte à côte avec le repère global.';
  } else if (input.compareAgainst === 'second_metric') {
    recommendedType = 'scatter';
    reasonEn = 'Scatter plot reveals whether two indicators move together across organizations without claiming causation.';
    reasonFr = 'Le nuage de points montre si deux indicateurs évoluent ensemble sans affirmer de lien causal.';
  } else if (input.orgScope === 'by_sector') {
    recommendedType = 'sector';
    reasonEn = 'Sector comparison summarizes differences across the 8 federal government portfolios.';
    reasonFr = 'La comparaison par secteur synthétise les écarts entre les 8 portefeuilles fédéraux.';
  } else if (input.compareAgainst === 'all_employees' && input.identityGroup !== 'all') {
    recommendedType = 'dumbbell';
    reasonEn = 'Equity Gap chart shows percentage-point disparities between the selected group and coworkers inside each department.';
    reasonFr = 'Le graphique d’écart d’équité illustre les différences en points de pourcentage par ministère.';
  }

  const meta = getMeasureMeta(input.metricId);
  const yearConstraintNoteEn = !supportsMultiYear && input.timeScope === 'all_comparable'
    ? `Only ${meta.dataYear} is comparable for this measure; historical multi-year tracking is available under Historical Trends.`
    : null;
  const yearConstraintNoteFr = !supportsMultiYear && input.timeScope === 'all_comparable'
    ? `Seule l’édition ${meta.dataYear} est comparable pour cette mesure; consultez Tendances historiques pour le suivi multi-années.`
    : null;

  return {
    recommendedType,
    reasonEn,
    reasonFr,
    disabledTypes,
    supportsMultiYear,
    yearConstraintNoteEn,
    yearConstraintNoteFr,
  };
}

export interface GcEquityDeepLinkResolution {
  view?: ViewTab;
  theme?: SystemicBarrierThemeId;
  identityGroup?: IdentityGroupKey;
  deptId?: string;
  pair?: { xId: string; yId: string };
}

const GROUP_ALIASES: Record<string, IdentityGroupKey> = {
  all: 'all',
  women: 'woman',
  woman: 'woman',
  femmes: 'woman',
  indigenous: 'ind',
  ind: 'ind',
  autochtones: 'ind',
  disability: 'pwd',
  disabilities: 'pwd',
  pwd: 'pwd',
  handicap: 'pwd',
  racialized: 'rac',
  'visible-minorities': 'rac',
  rac: 'rac',
  racises: 'rac',
  black: 'black',
  'black-employees': 'black',
  noirs: 'black',
  lgbt: 'lgbt',
  '2slgbtqia': 'lgbt',
  pride: 'lgbt',
};

export function resolveGcEquityDeepLink(searchString: string): GcEquityDeepLinkResolution {
  const params = new URLSearchParams(searchString.startsWith('?') ? searchString : `?${searchString}`);
  const res: GcEquityDeepLinkResolution = {};

  const rawView = (params.get('view') || '').toLowerCase();
  if (rawView === 'advanced') {
    res.view = 'spatial';
  } else if (rawView === 'salary-di' || rawView === 'di' || rawView === 'salary') {
    res.view = 'salary-di';
  }

  const rawTheme = (params.get('theme') || params.get('barrier') || '').toLowerCase().trim();
  if (rawTheme === 'salary' || rawTheme === 'di' || rawTheme === 'pay') {
    if (!rawView) res.view = 'salary-di';
  } else if (rawTheme) {
    const matchedTheme = SYSTEMIC_BARRIER_THEMES.find(
      (th) => th.id === rawTheme || th.slugs.includes(rawTheme)
    );
    if (matchedTheme) {
      res.theme = matchedTheme.id;
      if (!rawView) res.view = 'investigate';
      if (!params.get('group') && matchedTheme.recommendedGroup) {
        res.identityGroup = matchedTheme.recommendedGroup;
      }
    }
  }

  const rawGroup = (params.get('group') || params.get('equity') || '').toLowerCase().trim();
  if (rawGroup && GROUP_ALIASES[rawGroup]) {
    res.identityGroup = GROUP_ALIASES[rawGroup];
    if (!rawView && !res.view && !params.get('dept')) {
      res.view = 'barriers';
    }
  }

  const rawDept = params.get('dept') || params.get('org');
  if (rawDept) {
    res.deptId = rawDept;
  }

  const xId = params.get('x');
  const yId = params.get('y');
  if (xId && yId) {
    res.pair = { xId, yId };
    if (!rawView) res.view = 'matrix';
  }

  return res;
}

export function buildInvestigationSummarySentence(
  metricLabel: string,
  identityGroup: IdentityGroupKey,
  compareAgainst: GuidedCompareAgainst,
  orgScope: GuidedOrgScope,
  timeScope: GuidedTimeScope,
  year: number,
  lang: Language
): string {
  const grp = getGroupLabel(identityGroup, lang);
  const cmpEn: Record<GuidedCompareAgainst, string> = {
    benchmark: 'the federal public service benchmark',
    all_employees: 'All employees',
    all_groups: 'all 7 equity groups',
    second_metric: 'a second dataset measure',
  };
  const cmpFr: Record<GuidedCompareAgainst, string> = {
    benchmark: 'le repère de la fonction publique fédérale',
    all_employees: 'Tous les employés',
    all_groups: 'les 7 groupes d’équité',
    second_metric: 'un deuxième indicateur',
  };
  const scopeEn: Record<GuidedOrgScope, string> = {
    all_orgs: 'all available departments',
    top_12: 'the top 12 reporting departments',
    by_sector: 'all 8 federal sectors',
    single_org: 'one selected organization',
    custom_orgs: 'your selected organizations',
  };
  const scopeFr: Record<GuidedOrgScope, string> = {
    all_orgs: 'tous les ministères disponibles',
    top_12: 'les 12 principaux ministères déclarants',
    by_sector: 'les 8 secteurs fédéraux',
    single_org: 'une organisation sélectionnée',
    custom_orgs: 'vos organisations sélectionnées',
  };
  const timeEn = timeScope === 'all_comparable' ? 'all comparable years' : `workforce year ${year} / latest survey`;
  const timeFr = timeScope === 'all_comparable' ? 'toutes les années comparables' : `année ${year} / dernier sondage`;

  return lang === 'fr'
    ? `${metricLabel} — ${grp} comparés avec ${cmpFr[compareAgainst]}, pour ${scopeFr[orgScope]}, sur ${timeFr}.`
    : `${metricLabel} — ${grp} compared with ${cmpEn[compareAgainst]}, across ${scopeEn[orgScope]}, for ${timeEn}.`;
}

export { IDENTITY_GROUPS };
