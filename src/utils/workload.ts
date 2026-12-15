export const WORKLOAD_SHA256 = '724e9f83f2b9103c9c3d88fe67059f616628557a99f351c2896db0ec18f59e09';
export const WORKLOAD_SOURCE_PATH = '/GC-Equity-Equite-GC/data/pses-2022-23/workload-comparisons.json?v=724e9f83f';
export const WORKLOAD_ORIGIN = 'https://aranpublicservants-rgb.github.io';

export type WorkloadQuestion = 'Q17' | 'Q72b';
type Datum = { publishedPercent: number; publishedRoundedResponseCount: number };
export type WorkloadData = {
  source: 'GC-0053';
  surveyPeriod: '2022-23';
  federalReference: {name: [string,string]; publishedLevel1id: '0'; suppliedSeparately: true} & Record<WorkloadQuestion, Datum>;
  rows: Array<{organizationCode: number; organizationName: [string,string]} &
    Record<WorkloadQuestion, Datum & {publicationStatus: 'published'; pubLevel1id: string}>>;
};

const questions: WorkloadQuestion[] = ['Q17','Q72b'];
function isDatum(x: unknown): x is Datum {
  if (!x || typeof x !== 'object') return false;
  const z = x as Datum;
  return Number.isFinite(z.publishedPercent) && z.publishedPercent >= 0 && z.publishedPercent <= 100
    && Number.isInteger(z.publishedRoundedResponseCount) && z.publishedRoundedResponseCount > 0;
}

export async function verifyWorkloadBytes(buf: ArrayBuffer): Promise<WorkloadData> {
  if (buf.byteLength < 100 || buf.byteLength > 80000 || !crypto.subtle) throw new Error('unexpected workload response');
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if (digest !== WORKLOAD_SHA256) throw new Error('unverified workload version');
  const data = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf)) as WorkloadData;
  const bilingualName = (x: unknown): boolean => Array.isArray(x) && x.length === 2 && x.every(t=>typeof t === 'string' && !!t.trim());
  if (data.source !== 'GC-0053' || data.surveyPeriod !== '2022-23'
      || data.federalReference?.publishedLevel1id !== '0' || data.federalReference.suppliedSeparately !== true
      || !bilingualName(data.federalReference.name) || !questions.every(q=>isDatum(data.federalReference[q]))
      || !Array.isArray(data.rows) || data.rows.length !== 66) throw new Error('unverified workload schema');
  const ids = new Set<number>();
  for (const row of data.rows) {
    if (!Number.isSafeInteger(row.organizationCode) || row.organizationCode < 1 || ids.has(row.organizationCode) || !bilingualName(row.organizationName)
        || !questions.every(q=>isDatum(row[q]) && row[q].publicationStatus === 'published' && row[q].pubLevel1id === String(row.organizationCode))) {
      throw new Error('unverified workload row');
    }
    ids.add(row.organizationCode);
  }
  return data;
}

export async function getWorkload(signal: AbortSignal): Promise<WorkloadData> {
  const r = await fetch(new URL(WORKLOAD_SOURCE_PATH, WORKLOAD_ORIGIN), {signal, redirect: 'error', credentials:'omit'});
  if (!r.ok) throw new Error('workload download unavailable');
  return verifyWorkloadBytes(await r.arrayBuffer());
}
