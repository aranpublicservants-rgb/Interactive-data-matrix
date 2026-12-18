export const GC0077_MATCHED_SOURCE = Object.freeze({
 blob:'bb41fe84f6b7d1174775d4b4619964c96fdcd843',
 path:'isc/data/isc-black-matched-comparisons.json',
 sourceId:'GC-0077', year:'2024',
 official:'https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/EEINFODV.csv',
 canonicalReader:'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/isc/black-employees/'
});
const QUESTIONS={"Q58":{"en":"Question 58. Having carefully read the definition of harassment above, have you been the victim of harassment on the job in the past 12 months?","fr":"Question 58. Après avoir lu attentivement la définition du harcèlement ci-dessus, au cours des 12 derniers mois, avez-vous été victime de harcèlement au travail?","measure":"published-yes"},"Q65":{"en":"Question 65. Having carefully read the definition of discrimination above, have you been the victim of discrimination on the job in the past 12 months?","fr":"Question 65. Après avoir lu attentivement la définition de la discrimination ci-dessus, au cours des 12 derniers mois, avez-vous été victime de discrimination au travail?","measure":"published-yes"},"Q24":{"en":"Question 24. In my work unit, I would feel safe to speak about racism in the workplace without fear of reprisal or negative impact on my career.","fr":"Question 24. Dans mon unité de travail, je me sentirais à l’aise de parler de racisme en milieu de travail sans crainte de représailles ou d’impact négatif sur ma carrière.","measure":"published-positive"},"Q81":{"en":"Question 81. I would describe my workplace as being psychologically healthy.","fr":"Question 81. Je dirais que mon milieu de travail est sain sur le plan psychologique.","measure":"published-positive"},"Q42":{"en":"Question 42. I feel I can initiate a formal recourse process (e.g., grievance, complaint, appeal) without fear of reprisal.","fr":"Question 42. J'estime pouvoir amorcer un processus de recours officiel (p. ex. grief, plainte, droit d'appel) sans crainte de représailles.","measure":"published-positive"},"Q84":{"en":"Question 84. Having carefully read the definition of duty to accommodate, have you requested workplace accommodation measures in the last two years?","fr":"Question 84. Après avoir lu attentivement la définition de l'obligation de prendre des mesures d'adaptation, au cours des deux dernières années, avez-vous demandé des mesures d'adaptation en milieu de travail?","measure":"published-yes"}};
const GROUPS={
 'isc-black':{en:'ISC Black respondents',fr:'Répondants noirs de SAC',populationEN:'Black',populationFR:'Noir',condition:'EEDV_19 = 1',demcode:'8515'},
 'isc-not-black':{en:'ISC respondents who did not identify as Black',fr:'Répondants de SAC ne s’identifiant pas comme noirs',populationEN:'Not Black',populationFR:'Non Noir',condition:'EEDV_19 = 2',demcode:'8516'},
 'federal-black':{en:'Black public service respondents (includes ISC)',fr:'Répondants noirs de la fonction publique (y compris SAC)',populationEN:'Black',populationFR:'Noir',condition:'EEDV_19 = 1',demcode:'8515'}
};
/** Maps the signed site's native data as a standalone panel, never to generic metric defaults. */
export function adaptGc0077Matched(payload){
 if(!Array.isArray(payload))throw new TypeError('Expected matched comparison array');
 const result=new Map();
 for(const row of payload){
  if(!row||row.year!=='2024'||row.sourceId!=='GC-0077')continue;
  const q=Object.hasOwn(QUESTIONS,row.q)?QUESTIONS[row.q]:null, g=Object.hasOwn(GROUPS,row.group)?GROUPS[row.group]:null;
  const k=row.q+':'+row.group;
  if(!q||!g||result.has(k)||row.en!==q.en||row.fr!==q.fr||row.measure!==q.measure||
   row.populationEN!==g.populationEN||row.populationFR!==g.populationFR||row.condition!==g.condition||row.demcode!==g.demcode||
   row.baseStatus!=='published-rounded-response-count'||!Number.isFinite(row.percent)||row.percent<0||row.percent>100||!Number.isSafeInteger(row.n)||row.n<=0)throw new Error('Invalid GC-0077 scope or value: '+k);
  result.set(k,{id:k,questionId:row.q,year:2024,sourceId:'GC-0077',questionEN:q.en,questionFR:q.fr,
   responseType:q.measure, responseEN:q.measure==='published-yes'?'Yes':'Positive',responseFR:q.measure==='published-yes'?'Oui':'Favorable',
   groupId:row.group,groupEN:g.en,groupFR:g.fr,percentage:row.percent,roundedResponseBase:row.n});
 }
 if(result.size!==18)throw new Error('Incomplete GC-0077 matched cohort');
 return Object.keys(QUESTIONS).flatMap(q=>Object.keys(GROUPS).map(g=>result.get(q+':'+g)));
}
