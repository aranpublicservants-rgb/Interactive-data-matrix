import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Download, ExternalLink, Search } from 'lucide-react';
import { GcEquitySnapshot, Language } from '../types/equity';
import { extractDepartmentMetric } from '../utils/analytics';
import { t } from '../utils/i18n';
import {
  AdditionalEvidencePartition,
  AusterityFtePartition,
  buildCsvFromRows,
  EmployerRegimeKey,
  fetchPartition,
  filterEmployerRegime,
  formatCellValue,
  GcEquityCompletePartition,
  JusticeAccountabilityPartition,
  PsesHistoryPartition,
  RecentUpdates2026Partition,
  SnpsCompletePartition,
  SpecializedEmployersPartition,
  StaffingOutcomesPartition,
  summarizePboContraction,
  triggerCsvDownload,
  WorkforceLeadershipPartition,
} from '../utils/partitionLoader';
import { EvidenceTabId } from '../utils/userFriendlyTools';
import { AdditionalEvidencePanel } from './AdditionalEvidencePanel';
import { AverageAgeReader } from './AverageAgeReader';
import { CanadaWorkforceInsightsPanel } from './CanadaWorkforceInsightsPanel';
import { CareerByServiceReader } from './CareerByServiceReader';
import { SlePassRatesReader } from './SlePassRatesReader';
import { HistoricSurveyPanel } from './HistoricSurveyPanel';
import { LinkedGcEquityTables } from './LinkedGcEquityTables';
import { RecentUpdatesPanel } from './RecentUpdatesPanel';
import { WorkplaceAccommodationReader } from './WorkplaceAccommodationReader';
import type { MatrixOrganization } from '../utils/q87-model';

interface EvidenceExplorerViewProps {
  snapshot?: GcEquitySnapshot;
  organizations?: readonly MatrixOrganization[];
  lang: Language;
  requestedTab?: EvidenceTabId;
  embeddedInTheme?: boolean;
  onTabChange?: (tab: EvidenceTabId) => void;
  onOpenDepartment?: (deptId: string) => void;
}

const TABS: Array<{ id: EvidenceTabId; en: string; fr: string }> = [
  { id: 'canada', en: 'Regions, Age & Org Size', fr: 'Régions, âge et taille' },
  { id: 'austerity', en: 'Workforce Cuts & Plans', fr: 'Coupures et effectifs prévus' },
  { id: 'employers', en: 'Military & Separate Agencies', fr: 'Militaires et agences distinctes' },
  { id: 'staffing', en: 'Hiring, Promotions & Mobility', fr: 'Embauche, promotions et mobilité' },
  { id: 'surveys', en: 'Pay, Branches & Survey History', fr: 'Salaires, directions et historique' },
  { id: 'justice', en: 'Accommodations, Networks & Tribunals', fr: 'Adaptation, réseaux et tribunaux' },
  { id: 'additional', en: 'Communities, Languages & Proof', fr: 'Communautés, langues et preuves' },
];

/** Reusable ARAN-branded D3 horizontal bar chart */
function ReusableBarSvg({
  items,
  unit,
  lang,
  ariaLabel,
  highlightNegative,
}: {
  items: Array<{ label: string; value: number; benchmark?: number | null; note?: string }>;
  unit: '%' | 'count' | 'pp';
  lang: Language;
  ariaLabel: string;
  highlightNegative?: boolean;
}) {
  const ref = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();
    if (!items.length) return;

    const rowH = 30;
    const margin = { top: 16, right: 76, bottom: 26, left: 210 };
    const width = 680;
    const height = margin.top + items.length * rowH + margin.bottom;

    svg.attr('viewBox', `0 0 ${width} ${height}`).style('width', '100%').style('height', 'auto');

    const innerW = width - margin.left - margin.right;
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const vals = items.map((d) => d.value);
    const benchVals = items.map((d) => d.benchmark).filter((v): v is number => v !== null && v !== undefined);
    const minVal = Math.min(0, ...vals, ...benchVals);
    const maxVal = Math.max(0, ...vals, ...benchVals) * 1.12 || 10;

    const x = d3.scaleLinear().domain([minVal, maxVal]).range([0, innerW]).nice();
    const y = d3
      .scaleBand()
      .domain(items.map((d) => d.label))
      .range([0, items.length * rowH])
      .padding(0.26);

    // Gridlines
    g.append('g')
      .selectAll('line')
      .data(x.ticks(5))
      .join('line')
      .attr('x1', (d) => x(d))
      .attr('x2', (d) => x(d))
      .attr('y1', 0)
      .attr('y2', items.length * rowH)
      .attr('stroke', '#d3e1ed')
      .attr('stroke-dasharray', '2,2');

    // Zero line
    g.append('line')
      .attr('x1', x(0))
      .attr('x2', x(0))
      .attr('y1', 0)
      .attr('y2', items.length * rowH)
      .attr('stroke', '#486174')
      .attr('stroke-width', 1.2);

    // Bars
    g.selectAll('rect.bar')
      .data(items)
      .join('rect')
      .attr('class', 'bar')
      .attr('x', (d) => (d.value >= 0 ? x(0) : x(d.value)))
      .attr('y', (d) => y(d.label) ?? 0)
      .attr('width', (d) => Math.max(2, Math.abs(x(d.value) - x(0))))
      .attr('height', y.bandwidth())
      .attr('rx', 3)
      .attr('fill', (d) => {
        if (highlightNegative && d.value < 0) return '#B23844';
        if (d.benchmark !== null && d.benchmark !== undefined && d.value < d.benchmark) return '#B23844';
        return '#2D6099';
      });

    // Optional benchmark ticks (e.g., official Workforce Availability)
    g.selectAll('line.bench')
      .data(items.filter((d) => d.benchmark !== null && d.benchmark !== undefined))
      .join('line')
      .attr('class', 'bench')
      .attr('x1', (d) => x(d.benchmark!))
      .attr('x2', (d) => x(d.benchmark!))
      .attr('y1', (d) => (y(d.label) ?? 0) - 2)
      .attr('y2', (d) => (y(d.label) ?? 0) + y.bandwidth() + 2)
      .attr('stroke', '#173044')
      .attr('stroke-width', 2.4);

    // Left labels
    g.selectAll('text.lbl')
      .data(items)
      .join('text')
      .attr('class', 'lbl')
      .attr('x', -10)
      .attr('y', (d) => (y(d.label) ?? 0) + y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'end')
      .attr('fill', '#173044')
      .attr('font-size', '11px')
      .attr('font-weight', '500')
      .text((d) => (d.label.length > 27 ? `${d.label.slice(0, 26)}…` : d.label));

    // Value labels
    g.selectAll('text.val')
      .data(items)
      .join('text')
      .attr('class', 'val')
      .attr('x', (d) => (d.value >= 0 ? x(d.value) + 6 : x(0) + 6))
      .attr('y', (d) => (y(d.label) ?? 0) + y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'start')
      .attr('fill', '#173044')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .text((d) => formatCellValue(d.value, unit, lang));

    // Bottom axis
    const axis = d3
      .axisBottom(x)
      .ticks(5)
      .tickFormat((d) => {
        const n = Number(d);
        if (unit === '%') return `${n}%`;
        if (unit === 'pp') return `${n > 0 ? '+' : ''}${n}`;
        return Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(0)}k` : `${n}`;
      });
    g.append('g')
      .attr('transform', `translate(0,${items.length * rowH})`)
      .call(axis)
      .selectAll('text')
      .attr('fill', '#486174')
      .attr('font-size', '10px');
  }, [items, unit, lang, highlightNegative]);

  return (
    <div className="w-full overflow-hidden">
      <svg ref={ref} role="img" aria-label={ariaLabel} className="w-full h-auto block" />
    </div>
  );
}

/** Reusable ARAN-branded D3 quarterly/annual line chart */
function ReusableTimelineSvg({
  points,
  lang,
  ariaLabel,
  yUnit,
}: {
  points: Array<{ label: string; value: number }>;
  lang: Language;
  ariaLabel: string;
  yUnit: 'count' | '%';
}) {
  const ref = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();
    if (points.length < 2) return;

    const width = 640;
    const height = 240;
    const margin = { top: 24, right: 24, bottom: 36, left: 56 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    svg.attr('viewBox', `0 0 ${width} ${height}`).style('width', '100%').style('height', 'auto');
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scalePoint().domain(points.map((p) => p.label)).range([0, innerW]);
    const minY = d3.min(points, (p) => p.value) ?? 0;
    const maxY = d3.max(points, (p) => p.value) ?? 100;
    const pad = (maxY - minY) * 0.12 || 10;
    const y = d3.scaleLinear().domain([Math.max(0, minY - pad), maxY + pad]).range([innerH, 0]).nice();

    // Grid
    g.append('g')
      .selectAll('line')
      .data(y.ticks(5))
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', (d) => y(d))
      .attr('y2', (d) => y(d))
      .attr('stroke', '#d3e1ed')
      .attr('stroke-dasharray', '2,2');

    // Area fill
    const area = d3
      .area<{ label: string; value: number }>()
      .x((d) => x(d.label) ?? 0)
      .y0(innerH)
      .y1((d) => y(d.value));
    g.append('path').datum(points).attr('d', area).attr('fill', '#eaf3fb');

    // Line
    const line = d3
      .line<{ label: string; value: number }>()
      .x((d) => x(d.label) ?? 0)
      .y((d) => y(d.value));
    g.append('path')
      .datum(points)
      .attr('d', line)
      .attr('fill', 'none')
      .attr('stroke', '#083c6b')
      .attr('stroke-width', 2.4);

    // Peak & latest highlight markers
    const peak = points.reduce((best, p) => (p.value > best.value ? p : best), points[0]);
    const latest = points[points.length - 1];
    for (const pt of [peak, latest]) {
      g.append('circle')
        .attr('cx', x(pt.label) ?? 0)
        .attr('cy', y(pt.value))
        .attr('r', 4.5)
        .attr('fill', pt === latest && latest.value < peak.value ? '#B23844' : '#083c6b')
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.5);
    }

    // Y axis
    g.append('g')
      .call(
        d3
          .axisLeft(y)
          .ticks(5)
          .tickFormat((d) => {
            const n = Number(d);
            if (yUnit === '%') return `${n}%`;
            return n >= 1000 ? `${(n / 1000).toFixed(0)}k` : `${n}`;
          })
      )
      .selectAll('text')
      .attr('fill', '#486174')
      .attr('font-size', '10px');

    // X axis (sampled cleanly so labels never overlap on mobile or desktop)
    const step = Math.max(1, Math.ceil(points.length / 6));
    const tickLabels = points.filter((_, idx) => idx % step === 0 || idx === points.length - 1).map((p) => p.label);
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x).tickValues(tickLabels))
      .selectAll('text')
      .attr('fill', '#486174')
      .attr('font-size', '11px');

    // Annotation for peak & latest
    g.append('text')
      .attr('x', Math.min(innerW - 8, (x(peak.label) ?? 0) + 6))
      .attr('y', Math.max(12, y(peak.value) - 8))
      .attr('text-anchor', (x(peak.label) ?? 0) > innerW * 0.65 ? 'end' : 'start')
      .attr('fill', '#083c6b')
      .attr('font-size', '11.5px')
      .attr('font-weight', '700')
      .text(
        `${t(lang, 'Peak', 'Sommet')} ${peak.label}: ${formatCellValue(peak.value, yUnit, lang)}`
      );
  }, [points, lang, yUnit]);

  return (
    <div className="w-full overflow-hidden">
      <svg ref={ref} role="img" aria-label={ariaLabel} className="w-full h-auto block" />
    </div>
  );
}

export function EvidenceExplorerView({
  snapshot,
  organizations,
  lang,
  requestedTab,
  embeddedInTheme = false,
  onTabChange,
  onOpenDepartment,
}: EvidenceExplorerViewProps) {
  const [activeTab, setActiveTabState] = useState<EvidenceTabId>(requestedTab || 'canada');

  useEffect(() => {
    if (requestedTab && requestedTab !== activeTab) {
      setActiveTabState(requestedTab);
    }
  }, [requestedTab]);

  const setActiveTab = (tab: EvidenceTabId) => {
    setActiveTabState(tab);
    onTabChange?.(tab);
  };
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Lazy-loaded data state
  const [canadaComplete, setCanadaComplete] = useState<GcEquityCompletePartition | null>(null);
  const [austerity, setAusterity] = useState<AusterityFtePartition | null>(null);
  const [employers, setEmployers] = useState<SpecializedEmployersPartition | null>(null);
  const [staffing, setStaffing] = useState<StaffingOutcomesPartition | null>(null);
  const [psesHist, setPsesHist] = useState<PsesHistoryPartition | null>(null);
  const [snpsComplete, setSnpsComplete] = useState<SnpsCompletePartition | null>(null);
  const [workforce, setWorkforce] = useState<WorkforceLeadershipPartition | null>(null);
  const [justice, setJustice] = useState<JusticeAccountabilityPartition | null>(null);
  const [additional, setAdditional] = useState<AdditionalEvidencePartition | null>(null);
  const [recentUpdates, setRecentUpdates] = useState<RecentUpdates2026Partition | null>(null);

  // Sub-tab interactive filters
  const [pboSeries, setPboSeries] = useState<'totalHeadcount' | 'indeterminate' | 'term' | 'casual' | 'student'>('totalHeadcount');
  const [pboSearch, setPboSearch] = useState('');
  const [regime, setRegime] = useState<EmployerRegimeKey>('caf_military');
  const [staffingLens, setStaffingLens] = useState<'funnel' | 'studies' | 'mobility' | 'regional' | 'students' | 'ads'>('funnel');
  const [surveyLens, setSurveyLens] = useState<'salary' | 'branches' | 'snps_context' | 'snps_occ' | 'pses_legacy'>('salary');
  const [justiceLens, setJusticeLens] = useState<'dta' | 'networks' | 'recourse' | 'audits'>('dta');
  const [justiceSearch, setJusticeSearch] = useState('');

  // Lazy-load only the active topic's data
  useEffect(() => {
    let cancelled = false;
    setError(null);
    setLoading(true);

    const tasks: Array<Promise<void>> = [];
    if (activeTab === 'canada') {
      if (!canadaComplete) {
        tasks.push(
          fetchPartition<GcEquityCompletePartition>('gc-equity-complete.json').then((d) => {
            if (!cancelled) setCanadaComplete(d);
          })
        );
      }
      if (!recentUpdates) {
        tasks.push(
          fetchPartition<RecentUpdates2026Partition>('recent-updates-2026.json').then((d) => {
            if (!cancelled) setRecentUpdates(d);
          })
        );
      }
    } else if (activeTab === 'austerity' && !austerity) {
      tasks.push(fetchPartition<AusterityFtePartition>('austerity-fte.json').then((d) => { if (!cancelled) setAusterity(d); }));
    } else if (activeTab === 'employers') {
      if (!employers) {
        tasks.push(fetchPartition<SpecializedEmployersPartition>('specialized-employers.json').then((d) => { if (!cancelled) setEmployers(d); }));
      }
      if (!recentUpdates) {
        tasks.push(
          fetchPartition<RecentUpdates2026Partition>('recent-updates-2026.json').then((d) => {
            if (!cancelled) setRecentUpdates(d);
          })
        );
      }
    } else if (activeTab === 'staffing' && !staffing) {
      tasks.push(fetchPartition<StaffingOutcomesPartition>('staffing-outcomes.json').then((d) => { if (!cancelled) setStaffing(d); }));
    } else if (activeTab === 'surveys') {
      if (!psesHist) tasks.push(fetchPartition<PsesHistoryPartition>('pses-history.json').then((d) => { if (!cancelled) setPsesHist(d); }));
      if (!snpsComplete) tasks.push(fetchPartition<SnpsCompletePartition>('snps-complete.json').then((d) => { if (!cancelled) setSnpsComplete(d); }));
      if (!workforce) tasks.push(fetchPartition<WorkforceLeadershipPartition>('workforce-leadership.json').then((d) => { if (!cancelled) setWorkforce(d); }));
    } else if (activeTab === 'justice' && !justice) {
      tasks.push(fetchPartition<JusticeAccountabilityPartition>('justice-accountability.json').then((d) => { if (!cancelled) setJustice(d); }));
    } else if (activeTab === 'additional' && !additional) {
      tasks.push(fetchPartition<AdditionalEvidencePartition>('additional-evidence.json').then((d) => { if (!cancelled) setAdditional(d); }));
    }

    Promise.allSettled(tasks)
      .then((results) => {
        if (cancelled) return;
        const realErr = results.find(
          (r): r is PromiseRejectedResult =>
            r.status === 'rejected' &&
            !(r.reason instanceof Error && r.reason.message.startsWith('PARTITION_UNAVAILABLE'))
        );
        if (realErr) {
          setError(realErr.reason instanceof Error ? realErr.reason.message : String(realErr.reason));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, canadaComplete, austerity, employers, staffing, psesHist, snpsComplete, workforce, justice, additional, recentUpdates]);

  const pboSummary = useMemo(
    () => (austerity ? summarizePboContraction(austerity.pboNationalTimeline) : null),
    [austerity]
  );

  const filteredPboOrgs = useMemo(() => {
    if (!austerity) return [];
    const q = pboSearch.trim().toLowerCase();
    return austerity.pboTopOrgChanges.filter(
      (o) => !q || o.orgEn.toLowerCase().includes(q) || o.orgFr.toLowerCase().includes(q)
    );
  }, [austerity, pboSearch]);

  const regimeRecords = useMemo(
    () => (employers ? filterEmployerRegime(employers.records, regime) : []),
    [employers, regime]
  );

  const latestRegimeBars = useMemo(() => {
    if (!regimeRecords.length) return [];
    // Pick latest period per (org, group)
    const map = new Map<string, (typeof regimeRecords)[number]>();
    for (const r of regimeRecords) {
      const k = `${r.organizationEn}__${r.groupEn}`;
      const existing = map.get(k);
      if (!existing || r.period > existing.period) {
        map.set(k, r);
      }
    }
    return [...map.values()]
      .filter((r) => r.representationPct !== null)
      .slice(0, 14)
      .map((r) => ({
        label: `${lang === 'fr' ? r.organizationFr.split('(')[0].trim() : r.organizationEn.split('(')[0].trim()} · ${lang === 'fr' ? r.groupFr : r.groupEn}`,
        value: r.representationPct!,
        benchmark: r.wfaPct,
      }));
  }, [regimeRecords, lang]);

  return (
    <div className="space-y-5" data-testid="evidence-explorer-view">
      {/* Clean Plain-Language Header Banner (shown only when standalone, omitted when embedded inside a top theme) */}
      {!embeddedInTheme && (
        <section className="gc-card-accent p-5 space-y-3.5">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold text-[#173044]">
              {t(
                lang,
                'Canada, Staffing, Cuts & Pay Explorer',
                'Explorer le Canada, la dotation, les coupures et les salaires'
              )}
            </h1>
            <p className="text-xs sm:text-sm text-[#2d4d65] max-w-3xl leading-relaxed">
              {t(
                lang,
                'Pick a topic below to explore where federal jobs and bilingual roles are located, which departments are cutting jobs, how military and separate agencies compare, and what pay, promotions, accommodations, and community experiences look like.',
                'Choisissez un sujet ci-dessous pour explorer les régions, les postes bilingues, les coupures d’effectifs, les employeurs distincts, la dotation, les salaires, les mesures d’adaptation et les expériences par communauté.'
              )}
            </p>
          </div>

          {/* 7 Plain-Language Topic Tabs */}
          <div
            role="tablist"
            aria-label={t(lang, 'Federal data topics', 'Thèmes des données fédérales')}
            className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#d3e1ed]"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 text-xs sm:text-[13px] font-semibold rounded-[0.48rem] border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2D6099] text-white border-[#083c6b]'
                      : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099] hover:text-[#083c6b]'
                  }`}
                >
                  {lang === 'fr' ? tab.fr : tab.en}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {error && (
        <div role="alert" className="gc-card p-4 border border-[#d89aa1] bg-[#fbf2f3] text-xs text-[#7f232e]">
          {error}
        </div>
      )}

      {loading && (
        <div className="gc-card p-6 text-xs text-[#486174]" role="status" aria-live="polite">
          {t(lang, 'Loading published federal data…', 'Chargement des données fédérales publiées…')}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: REGIONS, BILINGUALISM, AGE, ORG SIZE & COMMUNITIES         */}
      {/* ================================================================= */}
      {activeTab === 'canada' && (
        <div className="space-y-5">
          {recentUpdates && <RecentUpdatesPanel data={recentUpdates} mode="civilian" lang={lang} />}
          {canadaComplete ? (
            <CanadaWorkforceInsightsPanel data={canadaComplete} lang={lang} />
          ) : snapshot ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              <section className="gc-card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="text-base font-bold text-[#173044]">
                    {t(lang, 'Largest Federal Organizations (2025 CPA Workforce)', 'Plus grandes organisations fédérales (Effectif APC 2025)')}
                  </h2>
                  <p className="text-xs text-[#486174]">
                    {t(lang, 'Employee counts across Canada’s largest Core Public Administration departments.', 'Nombre d’employés dans les plus grands ministères de l’administration centrale.')}
                  </p>
                </div>
                <ReusableBarSvg
                  items={[...snapshot.departments]
                    .filter((d) => d.employees !== null && d.employees > 0)
                    .sort((a, b) => (b.employees ?? 0) - (a.employees ?? 0))
                    .slice(0, 12)
                    .map((d) => ({
                      label: lang === 'fr' ? d.nameFr : d.name,
                      value: d.employees!,
                    }))}
                  unit="count"
                  lang={lang}
                  ariaLabel={t(lang, 'Largest federal organizations by headcount', 'Plus grandes organisations fédérales par effectif')}
                />
              </section>
              <section className="gc-card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="text-base font-bold text-[#173044]">
                    {t(lang, 'Official Language Discrimination Gaps (2024 PSES)', 'Écarts de discrimination selon la langue officielle (SAFF 2024)')}
                  </h2>
                  <p className="text-xs text-[#486174]">
                    {t(lang, 'Percentage-point gap in reported discrimination between English and French first-official-language staff.', 'Écart en points de pourcentage de discrimination entre employés anglophones et francophones.')}
                  </p>
                </div>
                <ReusableBarSvg
                  items={snapshot.departments
                    .map((d) => ({
                      label: lang === 'fr' ? d.nameFr : d.name,
                      value: extractDepartmentMetric(d, 'fol_q65_gap', 'all', 2025),
                    }))
                    .filter((d): d is { label: string; value: number } => d.value !== null)
                    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
                    .slice(0, 12)}
                  unit="pp"
                  lang={lang}
                  highlightNegative
                  ariaLabel={t(lang, 'Official language discrimination gaps by department', 'Écarts linguistiques de discrimination par ministère')}
                />
              </section>
            </div>
          ) : null}
          <AverageAgeReader lang={lang} />
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: WORKFORCE CUTS & PLANNED POSITIONS                         */}
      {/* ================================================================= */}
      {activeTab === 'austerity' && !austerity && !loading && snapshot && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5" data-testid="austerity-visual-charts">
          <section className="gc-card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#173044]">
                {t(lang, '2021–2025 Departmental Representation Shifts (TBS EE)', 'Évolution ministérielle 2021–2025 (SCT ÉE)')}
              </h2>
              <p className="text-xs text-[#486174]">
                {t(lang, 'Departments with the largest percentage-point representation declines (crimson) and gains (navy) since 2021.', 'Ministères ayant connu les plus fortes baisses (rouge) et hausses (bleu) de représentation depuis 2021.')}
              </p>
            </div>
            <ReusableBarSvg
              items={snapshot.departments
                .map((d) => ({
                  label: lang === 'fr' ? d.nameFr : d.name,
                  value: extractDepartmentMetric(d, 'cta_rep_chg', 'all', 2025),
                }))
                .filter((d): d is { label: string; value: number } => d.value !== null)
                .sort((a, b) => a.value - b.value)
                .slice(0, 14)}
              unit="pp"
              lang={lang}
              highlightNegative
              ariaLabel={t(lang, '2021 to 2025 departmental workforce representation shifts', 'Évolution ministérielle 2021 à 2025')}
            />
          </section>
          <section className="gc-card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#173044]">
                {t(lang, '2025 Labour-Market Representation Shortfalls (WFA Gap)', 'Déficits de représentation par rapport au marché du travail (2025)')}
              </h2>
              <p className="text-xs text-[#486174]">
                {t(lang, 'Crimson bars show organizations furthest below Canadian Workforce Availability benchmarks in 2025.', 'Les barres rouges montrent les organisations les plus sous les repères de disponibilité en 2025.')}
              </p>
            </div>
            <ReusableBarSvg
              items={snapshot.departments
                .map((d) => ({
                  label: lang === 'fr' ? d.nameFr : d.name,
                  value: extractDepartmentMetric(d, 'wfa_gap', 'rac', 2025),
                }))
                .filter((d): d is { label: string; value: number } => d.value !== null)
                .sort((a, b) => a.value - b.value)
                .slice(0, 14)}
              unit="pp"
              lang={lang}
              highlightNegative
              ariaLabel={t(lang, '2025 departmental workforce availability gaps', 'Écarts de disponibilité sur le marché du travail 2025')}
            />
          </section>
        </div>
      )}
      {activeTab === 'austerity' && austerity && pboSummary && (
        <div className="space-y-5">
          <section className="gc-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#173044]">
                  {t(
                    lang,
                    'Quarterly Federal Employment Tracker (2015–2026 · 99 Organizations)',
                    'Suivi trimestriel de l’emploi fédéral (2015–2026 · 99 organismes)'
                  )}
                </h2>
                <p className="text-xs text-[#486174] mt-0.5">
                  {t(
                    lang,
                    'What am I looking at? Quarterly federal employee counts published by the Parliamentary Budget Officer, showing permanent, temporary, casual, and student jobs.',
                    'Que montre ce graphique ? Les effectifs trimestriels publiés par le directeur parlementaire du budget, distinguant les emplois permanents, temporaires, occasionnels et étudiants.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  triggerCsvDownload(
                    'gc-equity-pbo-quarterly-employment.csv',
                    buildCsvFromRows(
                      ['Quarter', 'Total_Headcount', 'Total_FTE', 'Indeterminate', 'Term', 'Casual', 'Student'],
                      austerity.pboNationalTimeline.map((r) => [
                        r.quarter,
                        r.totalHeadcount,
                        r.totalFte,
                        r.indeterminate,
                        r.term,
                        r.casual,
                        r.student,
                      ])
                    )
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-md cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'Download CSV', 'Télécharger CSV')}</span>
              </button>
            </div>

            <div className="bg-[#f7fafd] border border-[#b9cad8] rounded-lg p-3 text-xs text-[#173044] leading-relaxed">
              <span className="font-bold text-[#083c6b]">{t(lang, 'Bottom line: ', 'À retenir : ')}</span>
              {t(
                lang,
                `Federal headcount peaked in ${pboSummary.peakQuarter} at ${pboSummary.peakHeadcount.toLocaleString('en-CA')} employees and fell to ${pboSummary.latestHeadcount.toLocaleString('en-CA')} by ${pboSummary.latestQuarter} (${pboSummary.deltaFromPeak.toLocaleString('en-CA')}, ${pboSummary.deltaPctFromPeak}%). Temporary Term employment absorbed a disproportionate share of the drop (${pboSummary.termDeltaFromPeak.toLocaleString('en-CA')} from peak).`,
                `L’effectif fédéral a culminé en ${pboSummary.peakQuarter} à ${pboSummary.peakHeadcount.toLocaleString('fr-CA')} employés et a reculé à ${pboSummary.latestHeadcount.toLocaleString('fr-CA')} en ${pboSummary.latestQuarter} (${pboSummary.deltaFromPeak.toLocaleString('fr-CA')}, ${pboSummary.deltaPctFromPeak} %). Les postes déterminés ont absorbé une part majeure du recul (${pboSummary.termDeltaFromPeak.toLocaleString('fr-CA')}).`
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'totalHeadcount', en: 'All Employees', fr: 'Tous les employés' },
                  { id: 'indeterminate', en: 'Permanent (Indeterminate)', fr: 'Permanents (indéterminés)' },
                  { id: 'term', en: 'Temporary (Term)', fr: 'Temporaires (déterminés)' },
                  { id: 'casual', en: 'Casual', fr: 'Occasionnels' },
                  { id: 'student', en: 'Students', fr: 'Étudiants' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setPboSeries(s.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                    pboSeries === s.id
                      ? 'bg-[#083c6b] text-white border-[#083c6b]'
                      : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099]'
                  }`}
                >
                  {lang === 'fr' ? s.fr : s.en}
                </button>
              ))}
            </div>

            <ReusableTimelineSvg
              points={austerity.pboNationalTimeline.map((pt) => ({
                label: pt.quarter,
                value: pt[pboSeries],
              }))}
              lang={lang}
              yUnit="count"
              ariaLabel={t(lang, 'PBO quarterly federal employment timeline', 'Évolution trimestrielle de l’emploi fédéral du DPB')}
            />
          </section>

          {/* Departmental 1-Year Changes (PBO) & 3-Year Planned FTEs (InfoBase) */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5" data-testid="austerity-visual-charts">
            <section className="gc-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#173044]">
                    {t(lang, `1-Year Organization Headcount Changes (${austerity.pboLatestQuarter})`, `Variations sur 1 an par organisation (${austerity.pboLatestQuarter})`)}
                  </h3>
                  <p className="text-xs text-[#486174]">
                    {t(lang, 'Crimson bars = job reductions over 12 months. Navy bars = gains.', 'Barres rouges = coupures sur 12 mois. Barres bleues = hausses.')}
                  </p>
                </div>
                <label className="relative">
                  <span className="sr-only">{t(lang, 'Search organization', 'Chercher une organisation')}</span>
                  <Search className="w-3.5 h-3.5 text-[#7a91a3] absolute left-2.5 top-2" aria-hidden="true" />
                  <input
                    type="search"
                    value={pboSearch}
                    onChange={(e) => setPboSearch(e.target.value)}
                    placeholder={t(lang, 'Filter department…', 'Filtrer ministère…')}
                    className="pl-8 pr-2.5 py-1 text-xs bg-white border border-[#b9cad8] rounded-md text-[#173044] w-44"
                  />
                </label>
              </div>

              <ReusableBarSvg
                items={[...filteredPboOrgs]
                  .sort((a, b) => a.changeCount - b.changeCount)
                  .slice(0, 12)
                  .map((o) => ({
                    label: lang === 'fr' ? o.orgFr : o.orgEn,
                    value: o.changeCount,
                  }))}
                unit="count"
                lang={lang}
                highlightNegative
                ariaLabel={t(lang, '1-Year federal organization headcount changes', 'Variations sur 1 an des effectifs par organisation')}
              />

              <details open={Boolean(pboSearch.trim())} className="border-t border-[#d3e1ed] pt-2.5">
                <summary className="text-xs font-semibold text-[#0a5795] cursor-pointer hover:underline">
                  {t(lang, `View exact figures table (${filteredPboOrgs.length} organizations)`, `Voir le tableau complet (${filteredPboOrgs.length} organisations)`)}
                </summary>
                <div className="overflow-x-auto max-h-72 mt-2">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                      <tr>
                        <th className="py-2 px-2 font-semibold">{t(lang, 'Organization', 'Organisation')}</th>
                        <th className="py-2 px-2 font-semibold text-right">{austerity.pboLatestQuarter}</th>
                        <th className="py-2 px-2 font-semibold text-right">{t(lang, '1-Yr Change', 'Variation 1 an')}</th>
                        <th className="py-2 px-2 font-semibold text-right">{t(lang, 'Term Change', 'Déterminés')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                      {filteredPboOrgs.slice(0, 25).map((o) => (
                        <tr key={o.orgEn} className="hover:bg-[#f7fafd]">
                          <td className="py-1.5 px-2 font-medium text-[#173044]">
                            {lang === 'fr' ? o.orgFr : o.orgEn}
                          </td>
                          <td className="py-1.5 px-2 text-right text-[#2d4d65]">
                            {o.latestTotal.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')}
                          </td>
                          <td className={`py-1.5 px-2 text-right font-bold ${o.changeCount < 0 ? 'text-[#9c3442]' : 'text-[#083c6b]'}`}>
                            {o.changeCount > 0 ? '+' : ''}
                            {o.changeCount.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')} ({o.changePct}%)
                          </td>
                          <td className={`py-1.5 px-2 text-right ${o.termChangeCount < 0 ? 'text-[#9c3442]' : 'text-[#2d4d65]'}`}>
                            {o.termChangeCount > 0 ? '+' : ''}
                            {o.termChangeCount.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </section>

            <section className="gc-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#173044]">
                    {t(
                      lang,
                      '3-Year Planned Staffing Shifts (Departmental Plans)',
                      'Évolution prévue des postes sur 3 ans (Plans ministériels)'
                    )}
                  </h3>
                  <p className="text-xs text-[#486174]">
                    {t(
                      lang,
                      `Biggest projected FTE reductions & gains from ${austerity.infobaseLatestYear} to Year-3 plans.`,
                      `Plus fortes réductions et hausses d’ETP prévues de ${austerity.infobaseLatestYear} à l’an 3.`
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    triggerCsvDownload(
                      'gc-equity-infobase-planned-ftes.csv',
                      buildCsvFromRows(
                        ['Organization_EN', 'Organization_FR', 'Actual_FTE', 'Planned_Yr1', 'Planned_Yr2', 'Planned_Yr3', 'Planned_Delta_FTE', 'Planned_Delta_Pct'],
                        austerity.infobaseOrgForecasts.map((o) => [
                          o.orgEn,
                          o.orgFr,
                          o.actualFte,
                          o.plannedYr1,
                          o.plannedYr2,
                          o.plannedYr3,
                          o.plannedDeltaFte,
                          o.plannedDeltaPct,
                        ])
                      )
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>CSV</span>
                </button>
              </div>

              <ReusableBarSvg
                items={[...austerity.infobaseOrgForecasts]
                  .sort((a, b) => a.plannedDeltaFte - b.plannedDeltaFte)
                  .slice(0, 12)
                  .map((o) => ({
                    label: lang === 'fr' ? o.orgFr : o.orgEn,
                    value: o.plannedDeltaFte,
                  }))}
                unit="count"
                lang={lang}
                highlightNegative
                ariaLabel={t(lang, '3-Year planned federal FTE shifts', 'Variations prévues des ETP sur 3 ans')}
              />

              <details className="border-t border-[#d3e1ed] pt-2.5">
                <summary className="text-xs font-semibold text-[#0a5795] cursor-pointer hover:underline">
                  {t(lang, `View exact planned FTEs table (${austerity.infobaseOrgForecasts.length} organizations)`, `Voir le tableau des ETP prévus (${austerity.infobaseOrgForecasts.length} organisations)`)}
                </summary>
                <div className="overflow-x-auto max-h-72 mt-2">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                      <tr>
                        <th className="py-2 px-2 font-semibold">{t(lang, 'Organization', 'Organisation')}</th>
                        <th className="py-2 px-2 font-semibold text-right">{t(lang, 'Actual FTE', 'ETP réels')}</th>
                        <th className="py-2 px-2 font-semibold text-right">{t(lang, 'Planned Yr 3', 'Prévus an 3')}</th>
                        <th className="py-2 px-2 font-semibold text-right">{t(lang, '3-Yr Shift', 'Écart 3 ans')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                      {austerity.infobaseOrgForecasts.slice(0, 25).map((o) => (
                        <tr key={o.orgEn} className="hover:bg-[#f7fafd]">
                          <td className="py-1.5 px-2 font-medium text-[#173044]">
                            {lang === 'fr' ? o.orgFr : o.orgEn}
                          </td>
                          <td className="py-1.5 px-2 text-right text-[#2d4d65]">
                            {o.actualFte.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')}
                          </td>
                          <td className="py-1.5 px-2 text-right text-[#2d4d65]">
                            {o.plannedYr3.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')}
                          </td>
                          <td className={`py-1.5 px-2 text-right font-bold ${o.plannedDeltaFte < 0 ? 'text-[#9c3442]' : 'text-[#083c6b]'}`}>
                            {o.plannedDeltaFte > 0 ? '+' : ''}
                            {o.plannedDeltaFte.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')} ({o.plannedDeltaPct}%)
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </section>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: SPECIALIZED EMPLOYERS (Strict Employer Regime Separation)  */}
      {/* ================================================================= */}
      {activeTab === 'employers' && employers && (
        <section className="gc-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#173044]">
                {t(
                  lang,
                  'Specialized & Separate Federal Employers (Strict Population Separation)',
                  'Employeurs fédéraux spécialisés et distincts (séparation stricte)'
                )}
              </h2>
              <p className="text-xs text-[#486174] mt-0.5">
                {t(
                  lang,
                  'What am I looking at? Military (CAF), civilian DND, Separate Agencies (CSE, CSIS, NRC), and Core Public Administration departmental reports are kept strictly separate so distinct legal employer regimes are never mixed.',
                  'Que montre ce graphique ? Les militaires (FAC), les civils du MDN, les organismes distincts (CST, SCRS, CNRC) et l’administration centrale sont séparés pour ne jamais mélanger des régimes juridiques différents.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                triggerCsvDownload(
                  `gc-equity-specialized-employers-${regime}.csv`,
                  buildCsvFromRows(
                    ['Organization', 'Employer_Regime', 'Period', 'Group', 'Representation_Pct', 'WFA_Benchmark_Pct', 'Gap_PP', 'Source_ID'],
                    regimeRecords.map((r) => [
                      lang === 'fr' ? r.organizationFr : r.organizationEn,
                      lang === 'fr' ? r.employerRegimeFr : r.employerRegimeEn,
                      r.period,
                      lang === 'fr' ? r.groupFr : r.groupEn,
                      r.representationPct,
                      r.wfaPct,
                      r.gapPP,
                      r.sourceId,
                    ])
                  )
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-md cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Download Regime CSV', 'Télécharger CSV')}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'caf_military', en: 'Canadian Armed Forces (Military)', fr: 'Forces armées canadiennes (militaires)' },
                { id: 'dnd_civilian', en: 'National Defence (Civilian)', fr: 'Défense nationale (civils)' },
                { id: 'separate_agencies', en: 'Separate Agencies (CSE, CSIS, NRC)', fr: 'Organismes distincts (CST, SCRS, CNRC)' },
                { id: 'cpa_departmental', en: 'Core Departments (CSPS, VAC, SSC)', fr: 'Ministères (EFPC, ACC, SPC)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRegime(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                  regime === opt.id
                    ? 'bg-[#083c6b] text-white border-[#083c6b]'
                    : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099]'
                }`}
              >
                {lang === 'fr' ? opt.fr : opt.en}
              </button>
            ))}
          </div>

          <ReusableBarSvg
            items={latestRegimeBars}
            unit="%"
            lang={lang}
            ariaLabel={t(lang, 'Specialized employer equity representation', 'Représentation en équité des employeurs spécialisés')}
          />
          <p className="text-[11px] text-[#486174]">
            {t(
              lang,
              'Vertical navy tick = Canadian workforce benchmark where published. Crimson bars = below the published benchmark.',
              'Trait vertical bleu marine = repère du marché du travail canadien lorsqu’il existe. Barres rouges = sous le repère.'
            )}
          </p>

          {/* Accessible Data Table */}
          <div className="overflow-x-auto max-h-72 border border-[#d3e1ed] rounded-md">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                <tr>
                  <th className="py-2 px-2.5 font-semibold">{t(lang, 'Employer', 'Employeur')}</th>
                  <th className="py-2 px-2.5 font-semibold">{t(lang, 'Period', 'Période')}</th>
                  <th className="py-2 px-2.5 font-semibold">{t(lang, 'Group / Category', 'Groupe / Catégorie')}</th>
                  <th className="py-2 px-2.5 font-semibold text-right">{t(lang, 'Workforce %', 'Part %')}</th>
                  <th className="py-2 px-2.5 font-semibold text-right">{t(lang, 'Benchmark %', 'Repère %')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                {regimeRecords.slice(0, 60).map((r, i) => (
                  <tr key={`${r.sourceId}-${r.period}-${r.groupEn}-${i}`} className="hover:bg-[#f7fafd]">
                    <td className="py-1.5 px-2.5 font-medium text-[#173044]">{lang === 'fr' ? r.organizationFr : r.organizationEn}</td>
                    <td className="py-1.5 px-2.5 text-[#486174]">{r.period}</td>
                    <td className="py-1.5 px-2.5 text-[#2d4d65]">{lang === 'fr' ? r.groupFr : r.groupEn}</td>
                    <td className="py-1.5 px-2.5 text-right font-bold text-[#173044]">{formatCellValue(r.representationPct, '%', lang)}</td>
                    <td className="py-1.5 px-2.5 text-right text-[#486174]">{formatCellValue(r.wfaPct, '%', lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {activeTab === 'employers' && recentUpdates && (
        <RecentUpdatesPanel data={recentUpdates} mode="military" lang={lang} />
      )}
      {activeTab === 'employers' && !employers && !loading && snapshot && (
        <section className="gc-card p-4 sm:p-5 space-y-3">
          <div>
            <h2 className="text-base font-bold text-[#173044]">
              {t(lang, 'Federal Workforce Headcount by Sector (2025 CPA)', 'Effectif fédéral par secteur (APC 2025)')}
            </h2>
            <p className="text-xs text-[#486174]">
              {t(lang, 'Total published Core Public Administration headcount grouped by federal portfolio sector (kept separate from military CAF figures above).', 'Effectif publié de l’administration centrale regroupé par secteur fédéral (séparé des données militaires des FAC ci-dessus).')}
            </p>
          </div>
          <ReusableBarSvg
            items={(() => {
              const totals = new Map<string, number>();
              for (const d of snapshot.departments) {
                if (!d.employees) continue;
                totals.set(d.sector, (totals.get(d.sector) ?? 0) + d.employees);
              }
              return [...totals.entries()]
                .sort((a, b) => b[1] - a[1])
                .map(([label, value]) => ({ label, value }));
            })()}
            unit="count"
            lang={lang}
            ariaLabel={t(lang, 'Federal workforce headcount by sector', 'Effectif fédéral par secteur')}
          />
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 3: ACTUAL STAFFING OUTCOMES & MOBILITY (PSC Administrative)   */}
      {/* ================================================================= */}
      {activeTab === 'staffing' && <SlePassRatesReader lang={lang} />}

      {activeTab === 'staffing' && !staffing && !loading && snapshot && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <section className="gc-card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#173044]">
                {t(lang, 'Highest Perceived Bias & Barriers in Hiring (2025 SNPS)', 'Préjugés et obstacles à l’embauche les plus élevés (SDNP 2025)')}
              </h2>
              <p className="text-xs text-[#486174]">
                {t(lang, 'Share of respondents reporting bias or barriers affecting hiring in their department (PSC Staffing & Non-Partisanship Survey 2025).', 'Part des répondants signalant des préjugés ou obstacles dans l’embauche (Sondage sur la dotation 2025 de la CFP).')}
              </p>
            </div>
            <ReusableBarSvg
              items={snapshot.departments
                .map((d) => ({
                  label: lang === 'fr' ? d.nameFr : d.name,
                  value: extractDepartmentMetric(d, 'snps_sta14a', 'all', 2025),
                }))
                .filter((d): d is { label: string; value: number } => d.value !== null)
                .sort((a, b) => b.value - a.value)
                .slice(0, 14)}
              unit="%"
              lang={lang}
              ariaLabel={t(lang, 'Departments with highest perceived hiring bias in 2025', 'Ministères aux préjugés d’embauche les plus élevés en 2025')}
            />
          </section>
          <section className="gc-card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#173044]">
                {t(lang, 'Lowest Fair Promotion Access (2024 PSES Q45)', 'Accès équitable aux promotions le plus bas (SAFF 2024 Q45)')}
              </h2>
              <p className="text-xs text-[#486174]">
                {t(lang, 'Departments where the fewest employees believe they have opportunities for promotion based on merit.', 'Ministères où le moins d’employés estiment avoir des possibilités équitables de promotion.')}
              </p>
            </div>
            <ReusableBarSvg
              items={snapshot.departments
                .map((d) => ({
                  label: lang === 'fr' ? d.nameFr : d.name,
                  value: extractDepartmentMetric(d, 'pses_q45', 'all', 2025),
                }))
                .filter((d): d is { label: string; value: number } => d.value !== null)
                .sort((a, b) => a.value - b.value)
                .slice(0, 14)}
              unit="%"
              lang={lang}
              ariaLabel={t(lang, 'Departments with lowest fair promotion access in 2024', 'Ministères ayant le plus faible accès aux promotions en 2024')}
            />
          </section>
        </div>
      )}
      {activeTab === 'staffing' && staffing && (
        <section className="gc-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#173044]">
                {t(
                  lang,
                  'Actual Federal Hiring, Promotions & Mobility (Public Service Commission)',
                  'Résultats réels de dotation, promotions et mobilité (Commission de la fonction publique)'
                )}
              </h2>
              <p className="text-xs text-[#486174] mt-0.5">
                {t(
                  lang,
                  'What am I looking at? Real recruitment funnels, promotion rate studies, internal mobility, regional hiring, job advertisements (2017–2027), and student hiring programs from the Public Service Commission.',
                  'Que montre ce graphique ? Entonnoirs de recrutement réels, études sur les taux de promotion, mobilité interne, embauche régionale, annonces d’emploi (2017–2027) et embauche étudiante de la CFP.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (staffingLens === 'funnel') {
                  triggerCsvDownload(
                    'gc-equity-psc-equity-funnel.csv',
                    buildCsvFromRows(
                      ['Fiscal_Year', 'Stage', 'Group', 'Share_Pct'],
                      staffing.equityFunnel.map((r) => [r.fiscalYear, r.stageEn, r.groupEn, r.pct])
                    )
                  );
                } else if (staffingLens === 'studies') {
                  triggerCsvDownload(
                    'gc-equity-psc-special-studies.csv',
                    buildCsvFromRows(
                      ['Source_ID', 'Study', 'Table', 'Group', 'First_Metric', 'First_Value', 'Latest_Metric', 'Latest_Value'],
                      staffing.specialStudies.map((r) => [r.sourceId, r.studyEn, r.table, r.groupEn, r.metric1Label, r.metric1Value, r.metricLastLabel, r.metricLastValue])
                    )
                  );
                } else {
                  triggerCsvDownload(
                    'gc-equity-psc-job-ads-priority.csv',
                    buildCsvFromRows(
                      ['Period', 'Category', 'Measure', 'Value', 'Source_ID'],
                      staffing.jobAdsAndPriority.map((r) => [r.period, r.categoryEn, r.measureEn, r.value, r.sourceId])
                    )
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-md cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Download CSV', 'Télécharger CSV')}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'funnel', en: 'Recruitment Equity Funnel', fr: 'Entonnoir de recrutement' },
                { id: 'studies', en: 'Promotion & Separation Studies', fr: 'Études promotions et départs' },
                { id: 'mobility', en: 'Internal Mobility (Annex 5)', fr: 'Mobilité interne (Annexe 5)' },
                { id: 'regional', en: 'Regional Hiring (Annex 1)', fr: 'Embauche régionale (Annexe 1)' },
                { id: 'students', en: 'Student Programs (FSWEP/Co-op)', fr: 'Programmes étudiants' },
                { id: 'ads', en: 'Job Ads 2017–2027 & Priority', fr: 'Annonces 2017–2027 et priorités' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStaffingLens(opt.id)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                  staffingLens === opt.id
                    ? 'bg-[#083c6b] text-white border-[#083c6b]'
                    : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099]'
                }`}
              >
                {lang === 'fr' ? opt.fr : opt.en}
              </button>
            ))}
          </div>

          {staffingLens === 'funnel' && (() => {
            const latestFy = [...new Set(staffing.equityFunnel.map((r) => r.fiscalYear))].sort().pop() || '';
            const latestRows = staffing.equityFunnel.filter((r) => r.fiscalYear === latestFy);
            return (
              <div className="space-y-3">
                <p className="text-xs text-[#173044] bg-[#f7fafd] border border-[#b9cad8] rounded-md p-2.5">
                  <strong>{t(lang, `Latest published funnel (${latestFy}): `, `Dernier entonnoir publié (${latestFy}) : `)}</strong>
                  {t(
                    lang,
                    'Compare each designated group’s share of external applicants against their share of final appointments.',
                    'Comparez la part de chaque groupe parmi les postulants externes et parmi les nominations finales.'
                  )}
                </p>
                <ReusableBarSvg
                  items={latestRows.slice(0, 14).map((r) => ({
                    label: `${lang === 'fr' ? r.groupFr : r.groupEn} · ${(lang === 'fr' ? r.stageFr : r.stageEn).slice(0, 22)}`,
                    value: r.pct,
                  }))}
                  unit="%"
                  lang={lang}
                  ariaLabel="PSC external recruitment equity funnel"
                />
              </div>
            );
          })()}

          {staffingLens === 'studies' && (() => {
            const pctStudies = staffing.specialStudies
              .filter((s) => s.unit === '%' && s.metricLastValue !== null)
              .slice(0, 12);
            return (
              <div className="space-y-3">
                {pctStudies.length > 0 && (
                  <ReusableBarSvg
                    items={pctStudies.map((s) => ({
                      label: `${lang === 'fr' ? s.groupFr : s.groupEn} · ${(lang === 'fr' ? s.studyFr : s.studyEn).slice(0, 16)}`,
                      value: s.metricLastValue!,
                      benchmark: s.metric1Value,
                    }))}
                    unit="%"
                    lang={lang}
                    ariaLabel={t(lang, 'Public Service Commission promotion and separation study rates', 'Taux des études de la CFP sur les promotions et départs')}
                  />
                )}
                <details className="border-t border-[#d3e1ed] pt-2.5">
                  <summary className="text-xs font-semibold text-[#0a5795] cursor-pointer hover:underline">
                    {t(lang, `View full PSC special studies table (${staffing.specialStudies.length} rows)`, `Voir le tableau complet des études de la CFP (${staffing.specialStudies.length} lignes)`)}
                  </summary>
                  <div className="overflow-x-auto max-h-96 border border-[#d3e1ed] rounded-md mt-2">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                        <tr>
                          <th className="py-2 px-2.5 font-semibold">{t(lang, 'Public Service Commission Study', 'Étude de la CFP')}</th>
                          <th className="py-2 px-2.5 font-semibold">{t(lang, 'Group / Row', 'Groupe')}</th>
                          <th className="py-2 px-2.5 font-semibold text-right">{t(lang, 'Earlier Period', 'Période initiale')}</th>
                          <th className="py-2 px-2.5 font-semibold text-right">{t(lang, 'Latest', 'Récent')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                        {staffing.specialStudies.slice(0, 80).map((s, idx) => (
                          <tr key={`${s.sourceId}-${idx}`} className="hover:bg-[#f7fafd]">
                            <td className="py-1.5 px-2.5 text-[#173044]">{lang === 'fr' ? s.studyFr : s.studyEn}</td>
                            <td className="py-1.5 px-2.5 text-[#2d4d65]">{lang === 'fr' ? s.groupFr : s.groupEn}</td>
                            <td className="py-1.5 px-2.5 text-right text-[#486174]">
                              {s.metric1Value !== null ? `${s.metric1Value}${s.unit === '%' ? '%' : ''}` : '—'}
                            </td>
                            <td className="py-1.5 px-2.5 text-right font-bold text-[#173044]">
                              {s.metricLastValue !== null ? `${s.metricLastValue}${s.unit === '%' ? '%' : ''}` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>
            );
          })()}

          {staffingLens === 'mobility' && (
            <div className="space-y-3">
              <ReusableBarSvg
                items={staffing.internalMobility.slice(0, 14).map((m) => ({
                  label: `${m.fiscalYear} · ${m.activity}`,
                  value: m.count,
                }))}
                unit="count"
                lang={lang}
                ariaLabel={t(lang, 'Internal public service mobility counts', 'Volume de mobilité interne dans la fonction publique')}
              />
              <details className="border-t border-[#d3e1ed] pt-2.5">
                <summary className="text-xs font-semibold text-[#0a5795] cursor-pointer hover:underline">
                  {t(lang, `View exact mobility counts table (${staffing.internalMobility.length} rows)`, `Voir le tableau des mouvements (${staffing.internalMobility.length} lignes)`)}
                </summary>
                <div className="overflow-x-auto border border-[#d3e1ed] rounded-md mt-2">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-[#f7fafd] text-[#2d4d65] border-b border-[#b9cad8]">
                      <tr>
                        <th className="py-2 px-2.5 font-semibold">{t(lang, 'Fiscal Year', 'Exercice')}</th>
                        <th className="py-2 px-2.5 font-semibold">{t(lang, 'Mobility Activity', 'Activité de mobilité')}</th>
                        <th className="py-2 px-2.5 font-semibold">{t(lang, 'Scope', 'Portée')}</th>
                        <th className="py-2 px-2.5 font-semibold text-right">{t(lang, 'Count', 'Nombre')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                      {staffing.internalMobility.map((m, idx) => (
                        <tr key={idx} className="hover:bg-[#f7fafd]">
                          <td className="py-1.5 px-2.5 font-medium text-[#173044]">{m.fiscalYear}</td>
                          <td className="py-1.5 px-2.5 text-[#2d4d65]">{m.activity}</td>
                          <td className="py-1.5 px-2.5 text-[#486174]">{m.scope}</td>
                          <td className="py-1.5 px-2.5 text-right font-bold text-[#083c6b]">{m.count.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          )}

          {staffingLens === 'regional' && (() => {
            const hires = staffing.regionalHiring
              .filter((r) => r.measureId === 'external_hiring_count')
              .sort((a, b) => b.value - a.value);
            return (
              <ReusableBarSvg
                items={hires.slice(0, 14).map((r) => ({
                  label: `${lang === 'fr' ? r.regionFr : r.regionEn} (${r.fiscalYear})`,
                  value: r.value,
                }))}
                unit="count"
                lang={lang}
                ariaLabel="PSC external hiring counts by region"
              />
            );
          })()}

          {staffingLens === 'students' && (() => {
            const latestFy = [...new Set(staffing.studentRecruitmentByProgram.map((r) => r.fiscalYear))].sort().pop() || '';
            const latest = staffing.studentRecruitmentByProgram
              .filter((r) => r.fiscalYear === latestFy)
              .sort((a, b) => b.count - a.count);
            return (
              <div className="space-y-2">
                <p className="text-xs text-[#486174]">
                  {t(lang, `Student recruitment appointments by program (${latestFy}).`, `Nominations étudiantes par programme (${latestFy}).`)}
                </p>
                <ReusableBarSvg
                  items={latest.slice(0, 10).map((r) => ({
                    label: lang === 'fr' ? r.programFr : r.programEn,
                    value: r.count,
                  }))}
                  unit="count"
                  lang={lang}
                  ariaLabel="PSC student recruitment by program"
                />
              </div>
            );
          })()}

          {staffingLens === 'ads' && (() => {
            const ads = staffing.jobAdsAndPriority
              .filter((r) => /advertisement/i.test(r.measureEn))
              .sort((a, b) => a.period.localeCompare(b.period));
            return (
              <div className="space-y-3">
                <ReusableTimelineSvg
                  points={ads.map((a) => ({ label: a.period, value: a.value }))}
                  lang={lang}
                  yUnit="count"
                  ariaLabel="Federal public service job advertisements 2017 to 2027"
                />
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Total published external & internal federal job advertisements over time. Notice the sharp decline in job postings during the post-2024 hiring slowdown.',
                    'Nombre total d’annonces d’emploi fédérales externes et internes publiées. Notez la chute marquée des affichages depuis le ralentissement de 2024.'
                  )}
                </p>
              </div>
            );
          })()}
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 4: HISTORICAL PSES / SNPS, BRANCHES & 2024-25 SALARIES        */}
      {/* ================================================================= */}
      {activeTab === 'surveys' && <CareerByServiceReader lang={lang} />}
      {activeTab === 'surveys' && psesHist && snpsComplete && workforce && (
        <section className="gc-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#173044]">
                {t(
                  lang,
                  'Pay Ranges, Branch Results & Multi-Year Survey History',
                  'Échelles salariales, directions et historique des sondages'
                )}
              </h2>
              <p className="text-xs text-[#486174] mt-0.5">
                {t(
                  lang,
                  `Compare salary ranges and executive levels, explore ${psesHist.branchTotalUnits.toLocaleString('en-CA')} internal branches across ${psesHist.branchTotalOrganizations} organizations, and review multi-year survey history (${psesHist.legacyYearsCovered.join(', ')}).`,
                  `Comparez les échelles salariales et les niveaux de cadres, explorez ${psesHist.branchTotalUnits.toLocaleString('fr-CA')} directions dans ${psesHist.branchTotalOrganizations} organismes et consultez l’historique des sondages (${psesHist.legacyYearsCovered.join(', ')}).`
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (surveyLens === 'branches') {
                  triggerCsvDownload(
                    'gc-equity-branch-pses-coverage.csv',
                    buildCsvFromRows(
                      ['Organization_EN', 'Organization_FR', 'Branches_Count', 'Published_Comparisons', 'Possible_Comparisons', 'Coverage_Pct'],
                      psesHist.branchCoverage.map((b) => [b.orgEn, b.orgFr, b.branchesCount, b.publishedComparisons, b.possibleComparisons, b.coveragePct])
                    )
                  );
                } else if (surveyLens === 'snps_context') {
                  triggerCsvDownload(
                    'gc-equity-snps-2025-contextual.csv',
                    buildCsvFromRows(
                      ['Dimension', 'Group', 'Measure', 'Result_Pct', 'Respondents'],
                      snpsComplete.contextualDemographics2025.map((r) => [r.dimensionEn, r.groupEn, r.measureEn, r.value, r.weightedN])
                    )
                  );
                } else {
                  triggerCsvDownload(
                    'gc-equity-salary-distributions-2024-25.csv',
                    buildCsvFromRows(
                      ['Table', 'Group_Or_Band', 'Column', 'Pct'],
                      workforce.salaryDistributions.map((r) => [r.table, r.groupOrBand, r.column, r.pct])
                    )
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-md cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Download CSV', 'Télécharger CSV')}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'salary', en: 'Salary Ranges & Executive Levels', fr: 'Échelles salariales et cadres' },
                { id: 'branches', en: 'Internal Branches (66 Organizations)', fr: 'Directions internes (66 organismes)' },
                { id: 'snps_context', en: '2025 Staffing: Language, Region & Age', fr: 'Dotation 2025 : langue, région et âge' },
                { id: 'snps_occ', en: '2025 Staffing: Occupational Groups', fr: 'Dotation 2025 : groupes professionnels' },
                { id: 'pses_legacy', en: 'Historic Employee Survey (2011–2024)', fr: 'Historique du sondage (2011–2024)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSurveyLens(opt.id)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                  surveyLens === opt.id
                    ? 'bg-[#083c6b] text-white border-[#083c6b]'
                    : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099]'
                }`}
              >
                {lang === 'fr' ? opt.fr : opt.en}
              </button>
            ))}
          </div>

          {surveyLens === 'salary' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="border border-[#d3e1ed] rounded-md p-3.5 space-y-3">
                <h3 className="text-xs font-bold text-[#173044]">
                  {t(lang, 'Executive Representation by Level (2024–25 CPA — Figure 3)', 'Représentation des cadres par niveau (2024–2025 — Figure 3)')}
                </h3>
                <ReusableBarSvg
                  items={workforce.executiveByLevelRep.slice(0, 12).map((r) => ({
                    label: `${r.group} · ${r.level}`,
                    value: r.pct,
                  }))}
                  unit="%"
                  lang={lang}
                  ariaLabel={t(lang, 'Executive representation by level', 'Représentation des cadres par niveau')}
                />
                <details className="border-t border-[#d3e1ed] pt-2">
                  <summary className="text-xs font-semibold text-[#0a5795] cursor-pointer hover:underline">
                    {t(lang, `View full executive table (${workforce.executiveByLevelRep.length} rows)`, `Voir le tableau complet (${workforce.executiveByLevelRep.length} lignes)`)}
                  </summary>
                  <div className="overflow-x-auto max-h-64 mt-2">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                        <tr>
                          <th className="py-1.5 px-2">{t(lang, 'Group', 'Groupe')}</th>
                          <th className="py-1.5 px-2">{t(lang, 'Executive Level', 'Niveau EX')}</th>
                          <th className="py-1.5 px-2 text-right">%</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                        {workforce.executiveByLevelRep.slice(0, 40).map((r, i) => (
                          <tr key={i}>
                            <td className="py-1.5 px-2 font-medium text-[#173044]">{r.group}</td>
                            <td className="py-1.5 px-2 text-[#2d4d65]">{r.level}</td>
                            <td className="py-1.5 px-2 text-right font-bold text-[#083c6b]">{r.pct}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>
              <div className="border border-[#d3e1ed] rounded-md p-3.5 space-y-3">
                <h3 className="text-xs font-bold text-[#173044]">
                  {t(lang, 'Salary Range Distribution by Equity Group (2024–25 CPA)', 'Répartition par tranche salariale et groupe (2024–2025)')}
                </h3>
                <ReusableBarSvg
                  items={workforce.salaryDistributions.slice(0, 12).map((r) => ({
                    label: `${r.groupOrBand} · ${r.column}`,
                    value: r.pct,
                  }))}
                  unit="%"
                  lang={lang}
                  ariaLabel={t(lang, 'Salary range distribution by equity group', 'Répartition salariale par groupe')}
                />
                <details className="border-t border-[#d3e1ed] pt-2">
                  <summary className="text-xs font-semibold text-[#0a5795] cursor-pointer hover:underline">
                    {t(lang, `View full salary table (${workforce.salaryDistributions.length} rows)`, `Voir le tableau salarial complet (${workforce.salaryDistributions.length} lignes)`)}
                  </summary>
                  <div className="overflow-x-auto max-h-64 mt-2">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                        <tr>
                          <th className="py-1.5 px-2">{t(lang, 'Group / Band', 'Groupe / Tranche')}</th>
                          <th className="py-1.5 px-2">{t(lang, 'Salary Range', 'Échelle')}</th>
                          <th className="py-1.5 px-2 text-right">%</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                        {workforce.salaryDistributions.slice(0, 50).map((r, i) => (
                          <tr key={i}>
                            <td className="py-1.5 px-2 font-medium text-[#173044]">{r.groupOrBand}</td>
                            <td className="py-1.5 px-2 text-[#2d4d65]">{r.column}</td>
                            <td className="py-1.5 px-2 text-right font-bold text-[#083c6b]">{r.pct}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>
            </div>
          )}

          {surveyLens === 'branches' && (
            <div className="space-y-3">
              <div className="bg-[#f7fafd] border border-[#b9cad8] rounded-md p-3 text-xs text-[#173044]">
                <strong>{t(lang, 'Suppression transparency: ', 'Transparence sur la suppression : ')}</strong>
                {t(
                  lang,
                  `Across ${psesHist.branchTotalOrganizations} organizations (${psesHist.branchTotalUnits.toLocaleString('en-CA')} branches), only ${psesHist.suppressionSummary.branchPublishedComparisons.toLocaleString('en-CA')} of ${psesHist.suppressionSummary.branchPossibleComparisons.toLocaleString('en-CA')} possible branch equity comparisons are publishable without violating federal privacy suppression rules. Suppressed cells are never treated as zero.`,
                  `Dans ${psesHist.branchTotalOrganizations} organismes (${psesHist.branchTotalUnits.toLocaleString('fr-CA')} directions), seulement ${psesHist.suppressionSummary.branchPublishedComparisons.toLocaleString('fr-CA')} des ${psesHist.suppressionSummary.branchPossibleComparisons.toLocaleString('fr-CA')} comparaisons possibles sont publiables sans enfreindre les règles fédérales de confidentialité.`
                )}
              </div>
              <ReusableBarSvg
                items={[...psesHist.branchCoverage]
                  .sort((a, b) => b.coveragePct - a.coveragePct)
                  .slice(0, 14)
                  .map((b) => ({
                    label: `${lang === 'fr' ? b.orgFr : b.orgEn} (${b.branchesCount})`,
                    value: Number(b.coveragePct.toFixed(1)),
                  }))}
                unit="%"
                lang={lang}
                ariaLabel={t(lang, 'Publishable branch equity data coverage by organization', 'Couverture publiable par direction et organisation')}
              />
              <details className="border-t border-[#d3e1ed] pt-2.5">
                <summary className="text-xs font-semibold text-[#0a5795] cursor-pointer hover:underline">
                  {t(lang, `View all ${psesHist.branchCoverage.length} organizations branch coverage table`, `Voir le tableau des ${psesHist.branchCoverage.length} organisations`)}
                </summary>
                <div className="overflow-x-auto max-h-80 border border-[#d3e1ed] rounded-md mt-2">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                      <tr>
                        <th className="py-2 px-2.5">{t(lang, 'Organization', 'Organisation')}</th>
                        <th className="py-2 px-2.5 text-right">{t(lang, 'Branches', 'Directions')}</th>
                        <th className="py-2 px-2.5 text-right">{t(lang, 'Published / Possible', 'Publiées / Possibles')}</th>
                        <th className="py-2 px-2.5 text-right">{t(lang, 'Publishable %', '% publiable')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                      {psesHist.branchCoverage.map((b) => (
                        <tr key={b.orgEn} className="hover:bg-[#f7fafd]">
                          <td className="py-1.5 px-2.5 font-medium text-[#173044]">{lang === 'fr' ? b.orgFr : b.orgEn}</td>
                          <td className="py-1.5 px-2.5 text-right text-[#2d4d65]">{b.branchesCount}</td>
                          <td className="py-1.5 px-2.5 text-right text-[#486174]">
                            {b.publishedComparisons} / {b.possibleComparisons}
                          </td>
                          <td className="py-1.5 px-2.5 text-right font-bold text-[#083c6b]">{b.coveragePct.toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          )}

          {surveyLens === 'snps_context' && (
            <div className="space-y-3">
              <ReusableBarSvg
                items={snpsComplete.contextualDemographics2025.slice(0, 14).map((r) => ({
                  label: `${lang === 'fr' ? r.groupFr : r.groupEn} · ${(lang === 'fr' ? r.measureFr : r.measureEn).slice(0, 16)}`,
                  value: r.value,
                }))}
                unit="%"
                lang={lang}
                ariaLabel={t(lang, '2025 Staffing Survey contextual demographic results', 'Résultats contextuels du Sondage sur la dotation 2025')}
              />
              <details className="border-t border-[#d3e1ed] pt-2.5">
                <summary className="text-xs font-semibold text-[#0a5795] cursor-pointer hover:underline">
                  {t(lang, `View full 2025 staffing contextual table (${snpsComplete.contextualDemographics2025.length} rows)`, `Voir le tableau complet (${snpsComplete.contextualDemographics2025.length} lignes)`)}
                </summary>
                <div className="overflow-x-auto max-h-96 border border-[#d3e1ed] rounded-md mt-2">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                      <tr>
                        <th className="py-2 px-2.5">{t(lang, 'Category', 'Catégorie')}</th>
                        <th className="py-2 px-2.5">{t(lang, 'Group', 'Groupe')}</th>
                        <th className="py-2 px-2.5">{t(lang, '2025 Staffing Survey Measure', 'Mesure du sondage sur la dotation 2025')}</th>
                        <th className="py-2 px-2.5 text-right">%</th>
                        <th className="py-2 px-2.5 text-right">{t(lang, 'Respondents', 'Répondants')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                      {snpsComplete.contextualDemographics2025.slice(0, 90).map((r, idx) => (
                        <tr key={idx} className="hover:bg-[#f7fafd]">
                          <td className="py-1.5 px-2.5 text-[#486174]">{lang === 'fr' ? r.dimensionFr : r.dimensionEn}</td>
                          <td className="py-1.5 px-2.5 font-medium text-[#173044]">{lang === 'fr' ? r.groupFr : r.groupEn}</td>
                          <td className="py-1.5 px-2.5 text-[#2d4d65]">{lang === 'fr' ? r.measureFr : r.measureEn}</td>
                          <td className="py-1.5 px-2.5 text-right font-bold text-[#083c6b]">{r.value}%</td>
                          <td className="py-1.5 px-2.5 text-right text-[#486174]">{formatCellValue(r.weightedN, 'count', lang)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          )}

          {surveyLens === 'snps_occ' && (
            <ReusableBarSvg
              items={snpsComplete.occupationalBarriers2025
                .filter((r) => r.question === 'STA_14A')
                .slice(0, 16)
                .map((r) => ({
                  label: lang === 'fr' ? r.groupFr : r.groupEn,
                  value: r.value,
                }))}
              unit="%"
              lang={lang}
              ariaLabel="2025 staffing bias barriers by occupational group and level"
            />
          )}

          {surveyLens === 'pses_legacy' && (
            <div className="space-y-4">
              {snapshot && (
                <HistoricSurveyPanel
                  snapshot={snapshot}
                  lang={lang}
                  onOpenDepartment={onOpenDepartment}
                  compact
                />
              )}
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 5: JUSTICE, INTERSECTIONAL DTA & EMPLOYEE NETWORK TRACKER     */}
      {/* ================================================================= */}
      {activeTab === 'justice' && justiceLens === 'dta' && (organizations || snapshot) && (
        <WorkplaceAccommodationReader
          lang={lang}
          organizations={organizations ?? snapshot?.departments ?? []}
          onOpenDepartment={onOpenDepartment}
        />
      )}
      {activeTab === 'justice' && justice && (
        <section className="gc-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#173044]">
                {t(
                  lang,
                  'Workplace Accommodations, Employee Network Support Tracker & Tribunal/Audit Register',
                  'Mesures d’adaptation, suivi des réseaux d’employés et registre des tribunaux et audits'
                )}
              </h2>
              <p className="text-xs text-[#486174] mt-0.5">
                {t(
                  lang,
                  'Quantitative intersectional accommodation metrics (PSES 2024) kept strictly separate from documentary/qualitative oversight tables (100 organizations in Network Support Tracker, 176 recourse precedents, 103 audit findings — zero invented numeric scores).',
                  'Mesures quantitatives d’adaptation (SAFF 2024) séparées des tableaux documentaires qualitatifs (100 organismes du suivi des réseaux, 176 décisions de recours, 103 constatations d’audit — aucun score inventé).'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (justiceLens === 'dta') {
                  triggerCsvDownload(
                    'gc-equity-intersectional-dta-2024.csv',
                    buildCsvFromRows(
                      ['Group_EN', 'Group_FR', 'Requested_Q84_Pct', 'Responses', 'Implemented_Q86_Pct', 'Satisfied_Q87_Pct', 'Comfortable_Q88_Pct'],
                      justice.dtaIntersectionalPublicService.map((r) => [r.groupEn, r.groupFr, r.requestedPct, r.responses, r.implementedPct, r.satisfiedPct, r.comfortablePct])
                    )
                  );
                } else if (justiceLens === 'networks') {
                  triggerCsvDownload(
                    'gc-equity-employee-network-support-tracker.csv',
                    buildCsvFromRows(
                      ['Organization_EN', 'Organization_FR', 'Funding_Documented', 'Consultation_Documented', 'Baseline_Report', 'Later_Report'],
                      justice.employeeNetworkTracker.organizations.map((o) => [o.organizationEn, o.organizationFr, o.hasFunding, o.hasConsultation, o.hasBaseline, o.hasLaterReport])
                    )
                  );
                } else {
                  triggerCsvDownload(
                    'gc-equity-recourse-precedents-176.csv',
                    buildCsvFromRows(
                      ['Citation', 'Forum', 'Year', 'Grounds', 'Outcome', 'Source_URL'],
                      justice.recourseCases.map((c) => [c.citation, c.forum, c.year, c.grounds.join('; '), c.outcome, c.url])
                    )
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-md cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Download CSV', 'Télécharger CSV')}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'dta', en: `Intersectional DTA (${justice.dtaIntersectionalPublicService.length})`, fr: `Adaptation intersectionnelle (${justice.dtaIntersectionalPublicService.length})` },
                  { id: 'networks', en: `Network Support Tracker (${justice.employeeNetworkTracker.totals.organizationsAudited})`, fr: `Suivi réseaux (${justice.employeeNetworkTracker.totals.organizationsAudited})` },
                  { id: 'recourse', en: `Tribunal Decisions (${justice.recourseCases.length})`, fr: `Décisions tribunaux (${justice.recourseCases.length})` },
                  { id: 'audits', en: `OAG & PSC Audits (${justice.auditFindings.length})`, fr: `Audits BVG et CFP (${justice.auditFindings.length})` },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setJusticeLens(opt.id)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                    justiceLens === opt.id
                      ? 'bg-[#083c6b] text-white border-[#083c6b]'
                      : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099]'
                  }`}
                >
                  {lang === 'fr' ? opt.fr : opt.en}
                </button>
              ))}
            </div>
            {justiceLens !== 'dta' && (
              <input
                type="search"
                value={justiceSearch}
                onChange={(e) => setJusticeSearch(e.target.value)}
                placeholder={t(lang, 'Search keyword or org…', 'Chercher mot-clé ou org…')}
                className="px-2.5 py-1 text-xs bg-white border border-[#b9cad8] rounded-md text-[#173044] w-48"
              />
            )}
          </div>

          {justiceLens === 'dta' && (
            <div className="space-y-3">
              <p className="text-xs text-[#173044] bg-[#f7fafd] border border-[#b9cad8] rounded-md p-3">
                <strong>{t(lang, 'Bottom line: ', 'À retenir : ')}</strong>
                {t(
                  lang,
                  'Sorted from lowest to highest satisfaction with workplace accommodations put in place (2024 Employee Survey). Shorter bars highlight groups facing the steepest accommodation barriers.',
                  'Classé de la plus faible à la plus forte satisfaction à l’égard des mesures d’adaptation mises en place (Sondage des employés 2024).'
                )}
              </p>
              <ReusableBarSvg
                items={[...justice.dtaIntersectionalPublicService]
                  .filter((r) => r.satisfiedPct !== null)
                  .sort((a, b) => (a.satisfiedPct ?? 100) - (b.satisfiedPct ?? 100))
                  .slice(0, 16)
                  .map((r) => ({
                    label: lang === 'fr' ? r.groupFr : r.groupEn,
                    value: r.satisfiedPct!,
                  }))}
                unit="%"
                lang={lang}
                ariaLabel="Intersectional Duty to Accommodate satisfaction rates"
              />
            </div>
          )}

          {justiceLens === 'networks' && (() => {
            const totalOrgs = Math.max(1, justice.employeeNetworkTracker.totals.organizationsAudited);
            const withFund = justice.employeeNetworkTracker.totals.withFundingDocumented;
            const withConsult = justice.employeeNetworkTracker.totals.withConsultationDocumented;
            const withLater = justice.employeeNetworkTracker.organizations.filter((o) => o.hasLaterReport).length;
            const bars = [
              {
                label: t(lang, 'Publicly Documented Network Funding', 'Financement des réseaux documenté'),
                count: withFund,
                pct: Math.round((withFund / totalOrgs) * 100),
                color: '#B23844',
              },
              {
                label: t(lang, 'Documented Network Consultation', 'Consultation des réseaux documentée'),
                count: withConsult,
                pct: Math.round((withConsult / totalOrgs) * 100),
                color: '#2D6099',
              },
              {
                label: t(lang, '2024–26 Follow-Up Report Reviewed', 'Rapport de suivi 2024–2026 examiné'),
                count: withLater,
                pct: Math.round((withLater / totalOrgs) * 100),
                color: '#083c6b',
              },
            ];
            return (
              <div className="space-y-4">
                <div className="space-y-3 bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-4">
                  <div className="text-xs font-bold text-[#173044]">
                    {t(
                      lang,
                      `Share of ${totalOrgs} Reviewed Federal Organizations With Documented Support`,
                      `Part des ${totalOrgs} organisations fédérales examinées ayant un soutien documenté`
                    )}
                  </div>
                  {bars.map((b) => (
                    <div key={b.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#173044]">{b.label}</span>
                        <span className="font-mono font-bold tabular-nums text-[#083c6b]">
                          {b.count} / {totalOrgs} ({b.pct}%)
                        </span>
                      </div>
                      <div className="h-3.5 rounded bg-[#e4edf5] overflow-hidden">
                        <div
                          className="h-full rounded transition-all"
                          style={{ width: `${Math.max(2, b.pct)}%`, backgroundColor: b.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <details open={Boolean(justiceSearch.trim())} className="border-t border-[#d3e1ed] pt-2.5">
                  <summary className="text-xs font-semibold text-[#0a5795] cursor-pointer hover:underline">
                    {t(lang, `View organization-by-organization tracker (${totalOrgs} organizations)`, `Voir le registre par organisation (${totalOrgs} organisations)`)}
                  </summary>
                  <div className="overflow-x-auto max-h-80 border border-[#d3e1ed] rounded-md mt-2">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                        <tr>
                          <th className="py-2 px-2.5">{t(lang, 'Federal Organization', 'Organisation fédérale')}</th>
                          <th className="py-2 px-2.5 text-center">{t(lang, 'Network Funding', 'Financement')}</th>
                          <th className="py-2 px-2.5 text-center">{t(lang, 'Consultation', 'Consultation')}</th>
                          <th className="py-2 px-2.5 text-center">{t(lang, '2024–26 Report', 'Rapport 2024–26')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#d3e1ed]">
                        {justice.employeeNetworkTracker.organizations
                          .filter((o) => !justiceSearch.trim() || `${o.organizationEn} ${o.organizationFr}`.toLowerCase().includes(justiceSearch.toLowerCase()))
                          .map((o) => (
                            <tr key={o.organizationEn} className="hover:bg-[#f7fafd]">
                              <td className="py-1.5 px-2.5 font-medium text-[#173044]">{lang === 'fr' ? o.organizationFr : o.organizationEn}</td>
                              <td className={`py-1.5 px-2.5 text-center font-semibold ${o.hasFunding ? 'text-[#083c6b]' : 'text-[#9c3442]'}`}>
                                {o.hasFunding ? t(lang, 'Documented', 'Documenté') : t(lang, 'Insufficient evidence', 'Preuves insuffisantes')}
                              </td>
                              <td className={`py-1.5 px-2.5 text-center ${o.hasConsultation ? 'text-[#083c6b] font-semibold' : 'text-[#7a91a3]'}`}>
                                {o.hasConsultation ? t(lang, 'Documented', 'Documenté') : t(lang, 'Not documented', 'Non documenté')}
                              </td>
                              <td className="py-1.5 px-2.5 text-center text-[#486174]">
                                {o.hasLaterReport ? t(lang, 'Reviewed', 'Examiné') : '—'}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>
            );
          })()}

          {justiceLens === 'recourse' && (() => {
            const filteredCases = justice.recourseCases.filter(
              (c) => !justiceSearch.trim() || `${c.citation} ${c.forum} ${c.summaryEn} ${c.grounds.join(' ')}`.toLowerCase().includes(justiceSearch.toLowerCase())
            );
            const forumCounts = new Map<string, number>();
            for (const c of filteredCases) {
              const key = c.forum || 'Other';
              forumCounts.set(key, (forumCounts.get(key) ?? 0) + 1);
            }
            const forumBars = [...forumCounts.entries()]
              .sort((a, b) => b[1] - a[1])
              .slice(0, 10)
              .map(([label, value]) => ({ label, value }));
            return (
              <div className="space-y-3">
                {forumBars.length > 0 && (
                  <ReusableBarSvg
                    items={forumBars}
                    unit="count"
                    lang={lang}
                    ariaLabel={t(lang, 'Tribunal and court decisions by forum', 'Décisions des tribunaux par instance')}
                  />
                )}
                <details open={Boolean(justiceSearch.trim())} className="border-t border-[#d3e1ed] pt-2.5">
                  <summary className="text-xs font-semibold text-[#0a5795] cursor-pointer hover:underline">
                    {t(lang, `View searchable decisions register (${filteredCases.length} decisions)`, `Voir le registre des décisions (${filteredCases.length} décisions)`)}
                  </summary>
                  <div className="overflow-x-auto max-h-96 border border-[#d3e1ed] rounded-md mt-2">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                        <tr>
                          <th className="py-2 px-2.5">{t(lang, 'Case / Citation', 'Décision / Référence')}</th>
                          <th className="py-2 px-2.5">{t(lang, 'Forum', 'Tribunal')}</th>
                          <th className="py-2 px-2.5">{t(lang, 'Year', 'Année')}</th>
                          <th className="py-2 px-2.5">{t(lang, 'Outcome / Summary', 'Résultat / Résumé')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#d3e1ed]">
                        {filteredCases.slice(0, 80).map((c, idx) => (
                          <tr key={c.id || idx} className="hover:bg-[#f7fafd]">
                            <td className="py-1.5 px-2.5 font-medium text-[#173044]">
                              {c.url ? (
                                <a href={c.url} target="_blank" rel="noreferrer" className="text-[#0a5795] underline inline-flex items-center gap-1">
                                  <span>{c.citation || c.id}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                                </a>
                              ) : (
                                c.citation || c.id
                              )}
                            </td>
                            <td className="py-1.5 px-2.5 text-[#486174]">{c.forum}</td>
                            <td className="py-1.5 px-2.5 text-[#486174] tabular-nums">{c.year}</td>
                            <td className="py-1.5 px-2.5 text-[#2d4d65] max-w-md">{c.outcome || c.summaryEn.slice(0, 140)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>
            );
          })()}

          {justiceLens === 'audits' && (() => {
            const filteredAudits = justice.auditFindings.filter(
              (a) => !justiceSearch.trim() || `${a.reportEn} ${a.reportFr} ${a.excerpt}`.toLowerCase().includes(justiceSearch.toLowerCase())
            );
            const reportCounts = new Map<string, number>();
            for (const a of filteredAudits) {
              const key = lang === 'fr' ? a.reportFr : a.reportEn;
              reportCounts.set(key, (reportCounts.get(key) ?? 0) + 1);
            }
            const reportBars = [...reportCounts.entries()]
              .sort((a, b) => b[1] - a[1])
              .slice(0, 10)
              .map(([label, value]) => ({ label, value }));
            return (
              <div className="space-y-3">
                {reportBars.length > 0 && (
                  <ReusableBarSvg
                    items={reportBars}
                    unit="count"
                    lang={lang}
                    ariaLabel={t(lang, 'OAG and PSC audit findings by report', 'Constatations d’audit par rapport')}
                  />
                )}
                <details open={Boolean(justiceSearch.trim())} className="border-t border-[#d3e1ed] pt-2.5">
                  <summary className="text-xs font-semibold text-[#0a5795] cursor-pointer hover:underline">
                    {t(lang, `View published audit excerpts (${filteredAudits.length} findings)`, `Voir les extraits publiés (${filteredAudits.length} constatations)`)}
                  </summary>
                  <div className="overflow-x-auto max-h-96 border border-[#d3e1ed] rounded-md mt-2">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                        <tr>
                          <th className="py-2 px-2.5">{t(lang, 'Audit / Report', 'Audit / Rapport')}</th>
                          <th className="py-2 px-2.5">{t(lang, 'Published Finding / Excerpt', 'Constatation publiée')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#d3e1ed]">
                        {filteredAudits.slice(0, 80).map((a, idx) => (
                          <tr key={idx} className="hover:bg-[#f7fafd]">
                            <td className="py-1.5 px-2.5 font-medium text-[#173044]">{lang === 'fr' ? a.reportFr : a.reportEn} ({a.section})</td>
                            <td className="py-1.5 px-2.5 text-[#2d4d65] max-w-lg">{a.excerpt}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>
            );
          })()}
        </section>
      )}

      {activeTab === 'surveys' && !(psesHist && snpsComplete && workforce) && !loading && snapshot && (
        <div className="space-y-5">
          <HistoricSurveyPanel
            snapshot={snapshot}
            lang={lang}
            onOpenDepartment={onOpenDepartment}
            compact
          />
          <section className="gc-card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#173044]">
                {t(lang, 'Widest Internal Branch Discrimination Gaps (2024 PSES)', 'Plus grands écarts internes entre directions (SAFF 2024)')}
              </h2>
              <p className="text-xs text-[#486174]">
                {t(lang, 'Percentage-point spread between the highest-barrier branch and departmental average inside each organization.', 'Écart en points de pourcentage entre la direction la plus touchée et la moyenne ministérielle.')}
              </p>
            </div>
            <ReusableBarSvg
              items={snapshot.departments
                .map((d) => ({
                  label: lang === 'fr' ? d.nameFr : d.name,
                  value: extractDepartmentMetric(d, 'branch_max_gap', 'all', 2025),
                }))
                .filter((d): d is { label: string; value: number } => d.value !== null)
                .sort((a, b) => b.value - a.value)
                .slice(0, 14)}
              unit="pp"
              lang={lang}
              ariaLabel={t(lang, 'Widest internal branch discrimination gaps by department', 'Plus grands écarts internes par ministère')}
            />
          </section>
        </div>
      )}

      {activeTab === 'justice' && !justice && !loading && snapshot && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5" data-testid="accommodations-visual-charts">
          <section className="gc-card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#173044]">
                {t(
                  lang,
                  'Satisfaction With Accommodation Process by Group (2024 PSES Q85)',
                  'Satisfaction envers le processus d’adaptation par groupe (SAFF 2024 Q85)'
                )}
              </h2>
              <p className="text-xs text-[#486174]">
                {t(
                  lang,
                  'Sorted lowest to highest. Shows share of employees satisfied with how their Duty to Accommodate request was handled.',
                  'Classé du plus bas au plus élevé. Part des employés satisfaits du traitement de leur demande d’adaptation.'
                )}
              </p>
            </div>
            <ReusableBarSvg
              items={[...(snapshot.dtaGroupSummary ?? [])]
                .filter((g) => g.satisfiedQ85 !== null)
                .sort((a, b) => (a.satisfiedQ85 ?? 100) - (b.satisfiedQ85 ?? 100))
                .map((g) => ({
                  label: lang === 'fr' ? g.groupFr : g.groupEn,
                  value: g.satisfiedQ85!,
                }))}
              unit="%"
              lang={lang}
              ariaLabel={t(lang, 'Workplace accommodation process satisfaction by equity group', 'Satisfaction envers le processus d’adaptation par groupe')}
            />
          </section>
          <section className="gc-card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#173044]">
                {t(
                  lang,
                  'Why Staff Do Not File Discrimination Complaints (2024 PSES Q69)',
                  'Pourquoi les employés ne déposent pas de plainte (SAFF 2024 Q69)'
                )}
              </h2>
              <p className="text-xs text-[#486174]">
                {t(
                  lang,
                  'Top barriers cited by racialized employees who experienced discrimination but did not file a formal complaint.',
                  'Principaux obstacles cités par les employés racisés ayant vécu de la discrimination sans déposer de plainte.'
                )}
              </p>
            </div>
            <ReusableBarSvg
              items={[...(snapshot.reasonsNotFiling ?? [])]
                .filter((r) => r.racializedPct !== null && r.racializedPct !== undefined)
                .sort((a, b) => (b.racializedPct ?? 0) - (a.racializedPct ?? 0))
                .slice(0, 10)
                .map((r) => ({
                  label: lang === 'fr' ? r.reasonFr : r.reasonEn,
                  value: r.racializedPct!,
                }))}
              unit="%"
              lang={lang}
              ariaLabel={t(lang, 'Reasons federal employees do not file discrimination complaints', 'Raisons pour lesquelles les employés ne déposent pas de plainte')}
            />
          </section>
        </div>
      )}

      {activeTab === 'additional' && snapshot && (() => {
        const catalogue = snapshot.datasetCatalogue ?? [];
        const counts = new Map<string, number>();
        for (const ds of catalogue) {
          const key = ds.domain || 'Government of Canada';
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        const domainBars = [...counts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([label, value]) => ({ label, value }));
        return (
          <section className="gc-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#173044]">
                  {t(
                    lang,
                    'Dataset directory',
                    'Répertoire des jeux de données'
                  )}
                </h2>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Open an existing GC Equity table or check the sources used in the Matrix.',
                    'Ouvrez un tableau d’Équité-GC ou consultez les sources de la Matrice.'
                  )}
                </p>
              </div>
            </div>

            <LinkedGcEquityTables lang={lang} />

            {domainBars.length > 0 && (
              <ReusableBarSvg
                items={domainBars}
                unit="count"
                lang={lang}
                ariaLabel={t(lang, 'Published federal datasets by domain', 'Jeux de données fédéraux publiés par domaine')}
              />
            )}

            <details open className="border-t border-[#d3e1ed] pt-3">
              <summary className="text-xs font-semibold text-[#0a5795] cursor-pointer hover:underline">
                {t(lang, `Browse ${catalogue.length} Matrix source records`, `Parcourir les ${catalogue.length} références de la Matrice`)}
              </summary>
              <div className="overflow-x-auto max-h-96 border border-[#d3e1ed] rounded-md mt-2">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                    <tr>
                      <th className="py-2 px-2.5">{t(lang, 'Dataset', 'Jeu de données')}</th>
                      <th className="py-2 px-2.5">{t(lang, 'Domain', 'Domaine')}</th>
                      <th className="py-2 px-2.5">{t(lang, 'Period', 'Période')}</th>
                      <th className="py-2 px-2.5 text-right">{t(lang, 'Source', 'Source')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d3e1ed]">
                    {catalogue.map((ds) => (
                      <tr key={ds.id} className="hover:bg-[#f7fafd]">
                        <td className="py-1.5 px-2.5 font-medium text-[#173044]">
                          {lang === 'fr' ? ds.titleFr : ds.titleEn}
                        </td>
                        <td className="py-1.5 px-2.5 text-[#486174]">{ds.domain}</td>
                        <td className="py-1.5 px-2.5 text-[#486174] tabular-nums">{ds.period}</td>
                        <td className="py-1.5 px-2.5 text-right">
                          {ds.url ? (
                            <a
                              href={ds.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#0a5795] hover:underline"
                            >
                              <span>{t(lang, 'Open', 'Ouvrir')}</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>
        );
      })()}

      {activeTab === 'additional' && additional && (
        <AdditionalEvidencePanel data={additional} lang={lang} />
      )}
    </div>
  );
}
