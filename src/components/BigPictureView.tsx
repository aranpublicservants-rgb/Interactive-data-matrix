import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  ArrowRight,
  ArrowRightLeft,
  BarChart3,
  BookOpen,
  Building2,
  Compass,
  ExternalLink,
  MapPin,
  PlusSquare,
  TrendingDown,
} from 'lucide-react';
import {
  DashboardFilters,
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityGroupKey,
  Language,
  MetricDefinition,
  ViewTab,
} from '../types/equity';
import {
  buildCareerJourney,
  buildDepartmentReportCard,
  buildGroupScorecard,
  buildHiringFunnel,
  buildSilenceAndHarm,
  CareerJourneyData,
  DeptReportCardData,
  HiringFunnelData,
  HiringFunnelPairKey,
  JourneyGroupKey,
  SilenceAndHarmData,
  SilenceGroupKey,
} from '../utils/bigPicture';
import { getGroupLabel, t } from '../utils/i18n';
import { EvidenceTabId } from '../utils/userFriendlyTools';
import { BarrierConsolidationStudio } from './BarrierConsolidationStudio';
import { DepartmentBranchQuadrantMap } from './DepartmentBranchQuadrantMap';
import { EverydayTopicsExplorer } from './EverydayTopicsExplorer';
import { OrganizationDotPlotCard } from './OrganizationDotPlotCard';
import { PublicServiceQuadrantMap } from './PublicServiceQuadrantMap';

interface BigPictureViewProps {
  snapshot: GcEquitySnapshot;
  departments: DepartmentRecord[];
  allDepartments: DepartmentRecord[];
  sectors: string[];
  metrics: MetricDefinition[];
  filters: DashboardFilters;
  lang: Language;
  onChangeFilters: (next: Partial<DashboardFilters>) => void;
  onSelectView: (view: ViewTab, evidenceTab?: EvidenceTabId) => void;
  onOpenDepartment: (deptId: string) => void;
  onOpenCompare: (deptAId?: string) => void;
  onOpenBriefing: () => void;
}

const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';

function D3CareerJourneyChart({
  data,
  lang,
}: {
  data: CareerJourneyData;
  lang: Language;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();

    const width = 820;
    const height = 278;
    const margin = { top: 34, right: 24, bottom: 64, left: 48 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('font-family', FONT_STACK);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const values = data.stages.map((s) => s.value ?? 0);
    const maxVal = Math.max(10, ...values) * 1.18;

    const x = d3
      .scaleBand<string>()
      .domain(data.stages.map((s) => s.id))
      .range([0, innerW])
      .padding(0.28);

    const y = d3.scaleLinear().domain([0, maxVal]).nice().range([innerH, 0]);

    // Subtle horizontal gridlines
    g.append('g')
      .call(
        d3
          .axisLeft(y)
          .ticks(4)
          .tickSize(-innerW)
          .tickFormat((d) => `${d}%`)
      )
      .call((ax) => ax.select('.domain').remove())
      .call((ax) =>
        ax
          .selectAll('.tick line')
          .attr('stroke', '#e3edf5')
          .attr('stroke-dasharray', '2,2')
      )
      .call((ax) => ax.selectAll('text').attr('fill', '#486174').attr('font-size', '11px'));

    // Labour market benchmark line (when published)
    const wfaStage = data.stages.find((s) => s.id === 'wfa');
    if (wfaStage && wfaStage.value !== null) {
      const yBench = y(wfaStage.value);
      g.append('line')
        .attr('x1', 0)
        .attr('x2', innerW)
        .attr('y1', yBench)
        .attr('y2', yBench)
        .attr('stroke', '#083c6b')
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '5,4');

      g.append('text')
        .attr('x', innerW)
        .attr('y', yBench - 6)
        .attr('text-anchor', 'end')
        .attr('fill', '#083c6b')
        .attr('font-size', '10.5px')
        .attr('font-weight', '700')
        .text(
          lang === 'fr'
            ? `Repère marché du travail : ${wfaStage.value}%`
            : `Canadian Workforce Benchmark: ${wfaStage.value}%`
        );
    }

    const staffVal = data.stages.find((s) => s.id === 'staff')?.value ?? null;

    // Bars
    data.stages.forEach((stage) => {
      const bx = x(stage.id) ?? 0;
      const bw = x.bandwidth();

      if (stage.value === null) {
        g.append('rect')
          .attr('x', bx)
          .attr('y', innerH - 28)
          .attr('width', bw)
          .attr('height', 28)
          .attr('rx', 4)
          .attr('fill', '#f1f6f9')
          .attr('stroke', '#b9cad8')
          .attr('stroke-dasharray', '3,2');

        g.append('text')
          .attr('x', bx + bw / 2)
          .attr('y', innerH - 11)
          .attr('text-anchor', 'middle')
          .attr('fill', '#486174')
          .attr('font-size', '10px')
          .attr('font-weight', '600')
          .text(lang === 'fr' ? 'Non publié' : 'Not published');
      } else {
        const by = y(stage.value);
        const bh = Math.max(2, innerH - by);
        const isDrop =
          (stage.id === 'exec' && staffVal !== null && stage.value < staffVal - 1.2) ||
          (stage.id === 'staff' && wfaStage?.value != null && stage.value < wfaStage.value - 1.5) ||
          (stage.id === 'departures' && staffVal !== null && stage.value > staffVal + 0.3 && stage.value > (data.stages.find((s) => s.id === 'hired')?.value ?? 999));

        const fill =
          stage.id === 'wfa'
            ? '#8db1d6'
            : isDrop
            ? '#B23844'
            : stage.id === 'staff'
            ? '#083c6b'
            : '#2D6099';

        g.append('rect')
          .attr('x', bx)
          .attr('y', by)
          .attr('width', bw)
          .attr('height', bh)
          .attr('rx', 4)
          .attr('fill', fill)
          .append('title')
          .text(`${lang === 'fr' ? stage.labelFr : stage.labelEn}: ${stage.value}% — ${lang === 'fr' ? stage.noteFr : stage.noteEn}`);

        g.append('text')
          .attr('x', bx + bw / 2)
          .attr('y', by - 7)
          .attr('text-anchor', 'middle')
          .attr('fill', isDrop ? '#9c3442' : '#173044')
          .attr('font-size', '12px')
          .attr('font-weight', '700')
          .style('font-variant-numeric', 'tabular-nums')
          .text(`${stage.value}%`);
      }

      // 2-line wrapped stage label below x-axis
      const rawLabel = lang === 'fr' ? stage.labelFr : stage.labelEn;
      const words = rawLabel.split(' ');
      const line1 = words.length > 2 ? words.slice(0, 2).join(' ') : words[0];
      const line2 = words.length > 2 ? words.slice(2).join(' ') : words.slice(1).join(' ');

      const lbl = g
        .append('text')
        .attr('x', bx + bw / 2)
        .attr('y', innerH + 18)
        .attr('text-anchor', 'middle')
        .attr('fill', '#173044')
        .attr('font-size', '11px')
        .attr('font-weight', stage.id === 'exec' || stage.id === 'staff' ? '700' : '600');

      lbl.append('tspan').attr('x', bx + bw / 2).attr('dy', '0').text(line1);
      if (line2) {
        lbl.append('tspan').attr('x', bx + bw / 2).attr('dy', '1.2em').text(line2);
      }

      // Source caption underneath
      g.append('text')
        .attr('x', bx + bw / 2)
        .attr('y', innerH + 49)
        .attr('text-anchor', 'middle')
        .attr('fill', '#7a91a3')
        .attr('font-size', '9px')
        .text(
          stage.id === 'wfa'
            ? lang === 'fr' ? 'Marché trav.' : 'Workforce'
            : stage.id === 'applicants'
            ? lang === 'fr' ? 'Dotation' : 'Hiring'
            : stage.id === 'exec'
            ? lang === 'fr' ? 'Cadres' : 'Executives'
            : '2025'
        );
    });

    // Subtle baseline
    g.append('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', innerH)
      .attr('y2', innerH)
      .attr('stroke', '#b9cad8');
  }, [data, lang]);

  return (
    <svg
      ref={svgRef}
      data-testid="d3-career-journey-svg"
      role="img"
      aria-label={t(
        lang,
        `Career journey chart for ${data.groupLabel}`,
        `Parcours professionnel pour ${data.groupLabel}`
      )}
    />
  );
}

function D3HiringFunnelChart({
  data,
  lang,
}: {
  data: HiringFunnelData;
  lang: Language;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();

    const width = 760;
    const rowH = 34;
    const margin = { top: 28, right: 78, bottom: 26, left: 175 };
    const innerH = Math.max(120, data.stages.length * rowH);
    const height = margin.top + innerH + margin.bottom;
    const innerW = width - margin.left - margin.right;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('font-family', FONT_STACK);

    // Inline legend at top
    const leg = svg.append('g').attr('transform', `translate(${margin.left}, 14)`);
    leg.append('rect').attr('x', 0).attr('y', -6).attr('width', 12).attr('height', 10).attr('rx', 2).attr('fill', '#B23844');
    leg
      .append('text')
      .attr('x', 17)
      .attr('y', 3)
      .attr('fill', '#173044')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .text(data.groupLabel);

    leg.append('rect').attr('x', 220).attr('y', -6).attr('width', 12).attr('height', 10).attr('rx', 2).attr('fill', '#8db1d6');
    leg
      .append('text')
      .attr('x', 237)
      .attr('y', 3)
      .attr('fill', '#486174')
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .text(data.peerLabel);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const maxPct = Math.max(45, ...data.stages.flatMap((s) => [s.groupPct, s.peerPct])) + 5;
    const x = d3.scaleLinear().domain([0, maxPct]).range([0, innerW]);
    const y = d3
      .scaleBand<string>()
      .domain(data.stages.map((s) => s.stageKey))
      .range([0, innerH])
      .padding(0.24);

    // Vertical gridlines
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        d3
          .axisBottom(x)
          .ticks(5)
          .tickSize(-innerH)
          .tickFormat((d) => `${d}%`)
      )
      .call((ax) => ax.select('.domain').attr('stroke', '#b9cad8'))
      .call((ax) => ax.selectAll('.tick line').attr('stroke', '#e3edf5'))
      .call((ax) => ax.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px'));

    const halfBar = Math.max(8, y.bandwidth() / 2 - 1);

    data.stages.forEach((st) => {
      const sy = y(st.stageKey) ?? 0;
      const lbl = lang === 'fr' ? st.labelFr : st.labelEn;

      g.append('text')
        .attr('x', -10)
        .attr('y', sy + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('fill', '#173044')
        .attr('font-size', '11.5px')
        .attr('font-weight', '600')
        .text(lbl);

      // Selected group bar (top)
      g.append('rect')
        .attr('x', 0)
        .attr('y', sy)
        .attr('width', Math.max(2, x(st.groupPct)))
        .attr('height', halfBar)
        .attr('rx', 2.5)
        .attr('fill', st.gapPP >= 3 ? '#B23844' : '#2D6099');

      // Peer comparison bar (bottom)
      g.append('rect')
        .attr('x', 0)
        .attr('y', sy + halfBar + 2)
        .attr('width', Math.max(2, x(st.peerPct)))
        .attr('height', halfBar)
        .attr('rx', 2.5)
        .attr('fill', '#8db1d6');

      // Right label with exact % and gap
      const gapText = st.gapPP === 0 ? '0 pts' : `${st.gapPP > 0 ? '+' : ''}${st.gapPP} pts`;
      g.append('text')
        .attr('x', Math.max(x(st.groupPct), x(st.peerPct)) + 6)
        .attr('y', sy + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('fill', st.gapPP >= 3 ? '#9c3442' : '#486174')
        .attr('font-size', '11px')
        .attr('font-weight', st.gapPP >= 3 ? '700' : '600')
        .style('font-variant-numeric', 'tabular-nums')
        .text(`${st.groupPct}% (${gapText})`);
    });
  }, [data, lang]);

  return (
    <svg
      ref={svgRef}
      data-testid="d3-hiring-funnel-svg"
      role="img"
      aria-label={t(
        lang,
        'Perceived bias across the 9 federal hiring stages',
        'Préjugés perçus aux 9 étapes de la dotation fédérale'
      )}
    />
  );
}

function D3SilenceReasonsChart({
  data,
  lang,
}: {
  data: SilenceAndHarmData;
  lang: Language;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();

    const width = 490;
    const rowH = 38;
    const margin = { top: 8, right: 44, bottom: 20, left: 225 };
    const innerH = Math.max(120, data.topReasons.length * rowH);
    const height = margin.top + innerH + margin.bottom;
    const innerW = width - margin.left - margin.right;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('font-family', FONT_STACK);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const x = d3.scaleLinear().domain([0, 82]).range([0, innerW]);
    const y = d3
      .scaleBand<string>()
      .domain(data.topReasons.map((r) => r.code))
      .range([0, innerH])
      .padding(0.28);

    data.topReasons.forEach((reason, idx) => {
      const ry = y(reason.code) ?? 0;
      const label = lang === 'fr' ? reason.labelFr : reason.labelEn;
      const truncated = label.length > 38 ? `${label.slice(0, 37)}…` : label;

      g.append('text')
        .attr('x', -8)
        .attr('y', ry + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('fill', '#173044')
        .attr('font-size', '11px')
        .attr('font-weight', idx < 2 ? '700' : '500')
        .text(truncated)
        .append('title')
        .text(label);

      g.append('rect')
        .attr('x', 0)
        .attr('y', ry)
        .attr('width', innerW)
        .attr('height', y.bandwidth())
        .attr('rx', 3)
        .attr('fill', '#f1f6f9');

      g.append('rect')
        .attr('x', 0)
        .attr('y', ry)
        .attr('width', Math.max(3, x(reason.pct)))
        .attr('height', y.bandwidth())
        .attr('rx', 3)
        .attr('fill', idx < 2 ? '#B23844' : '#2D6099');

      g.append('text')
        .attr('x', x(reason.pct) + 6)
        .attr('y', ry + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('fill', idx < 2 ? '#9c3442' : '#173044')
        .attr('font-size', '11.5px')
        .attr('font-weight', '700')
        .style('font-variant-numeric', 'tabular-nums')
        .text(`${reason.pct}%`);
    });
  }, [data, lang]);

  return (
    <svg
      ref={svgRef}
      data-testid="d3-silence-reasons-svg"
      role="img"
      aria-label={t(
        lang,
        'Top reasons employees did not file a formal complaint',
        'Principales raisons pour lesquelles les employés n’ont pas porté plainte'
      )}
    />
  );
}

function D3ComplaintSafetyChart({
  data,
  lang,
}: {
  data: SilenceAndHarmData;
  lang: Language;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();

    const rows = data.complaintSafetyByGroup;
    const width = 460;
    const rowH = 38;
    const margin = { top: 28, right: 48, bottom: 20, left: 190 };
    const innerH = Math.max(140, rows.length * rowH);
    const height = margin.top + innerH + margin.bottom;
    const innerW = width - margin.left - margin.right;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('font-family', FONT_STACK);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const x = d3.scaleLinear().domain([0, 75]).range([0, innerW]);
    const y = d3
      .scaleBand<string>()
      .domain(rows.map((r) => r.id))
      .range([0, innerH])
      .padding(0.28);

    // Overall benchmark line (only drawn when published)
    const overallSafe = data.overallSafeComplainPct;
    if (overallSafe !== null) {
      const avgX = x(overallSafe);
      g.append('line')
        .attr('x1', avgX)
        .attr('x2', avgX)
        .attr('y1', -6)
        .attr('y2', innerH)
        .attr('stroke', '#083c6b')
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '4,3');

      g.append('text')
        .attr('x', avgX)
        .attr('y', -11)
        .attr('text-anchor', 'middle')
        .attr('fill', '#083c6b')
        .attr('font-size', '10px')
        .attr('font-weight', '700')
        .text(`${t(lang, 'Overall', 'Ensemble')}: ${overallSafe}%`);
    }

    rows.forEach((row) => {
      const ry = y(row.id) ?? 0;
      const label = lang === 'fr' ? row.labelFr : row.labelEn;
      const belowAvg = overallSafe !== null ? row.safeComplainPct < overallSafe : false;

      g.append('text')
        .attr('x', -8)
        .attr('y', ry + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('fill', '#173044')
        .attr('font-size', '11px')
        .attr('font-weight', belowAvg ? '700' : '500')
        .text(label.length > 28 ? `${label.slice(0, 27)}…` : label);

      g.append('rect')
        .attr('x', 0)
        .attr('y', ry)
        .attr('width', innerW)
        .attr('height', y.bandwidth())
        .attr('rx', 3)
        .attr('fill', '#f1f6f9');

      g.append('rect')
        .attr('x', 0)
        .attr('y', ry)
        .attr('width', Math.max(3, x(row.safeComplainPct)))
        .attr('height', y.bandwidth())
        .attr('rx', 3)
        .attr('fill', belowAvg ? '#B23844' : '#2D6099');

      g.append('text')
        .attr('x', x(row.safeComplainPct) + 6)
        .attr('y', ry + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('fill', belowAvg ? '#9c3442' : '#083c6b')
        .attr('font-size', '11.5px')
        .attr('font-weight', '700')
        .style('font-variant-numeric', 'tabular-nums')
        .text(`${row.safeComplainPct}%`);
    });
  }, [data, lang]);

  return (
    <svg
      ref={svgRef}
      data-testid="d3-complaint-safety-svg"
      role="img"
      aria-label={t(
        lang,
        'Share of employees by identity group who feel safe initiating a formal complaint (2024)',
        'Part des employés par groupe qui se sentent en sécurité pour déposer une plainte officielle (2024)'
      )}
    />
  );
}

function D3DepartmentReportCardChart({
  card,
  lang,
}: {
  card: DeptReportCardData;
  lang: Language;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();

    const width = 780;
    const rowH = 42;
    const margin = { top: 30, right: 145, bottom: 20, left: 195 };
    const innerH = Math.max(120, card.rows.length * rowH);
    const height = margin.top + innerH + margin.bottom;
    const innerW = width - margin.left - margin.right;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('font-family', FONT_STACK);

    // Top legend
    const leg = svg.append('g').attr('transform', `translate(${margin.left}, 14)`);
    leg.append('line').attr('x1', 0).attr('x2', 0).attr('y1', -6).attr('y2', 6).attr('stroke', '#083c6b').attr('stroke-width', 2).attr('stroke-dasharray', '3,2');
    leg.append('text').attr('x', 6).attr('y', 3).attr('fill', '#083c6b').attr('font-size', '10.5px').attr('font-weight', '700').text(t(lang, 'Federal Avg', 'Moy. fédérale'));

    leg.append('circle').attr('cx', 108).attr('cy', 0).attr('r', 5).attr('fill', '#B23844');
    leg.append('text').attr('x', 118).attr('y', 3).attr('fill', '#9c3442').attr('font-size', '10.5px').attr('font-weight', '600').text(t(lang, 'Steeper barrier', 'Obstacle plus élevé'));

    leg.append('circle').attr('cx', 238).attr('cy', 0).attr('r', 5).attr('fill', '#2D6099');
    leg.append('text').attr('x', 248).attr('y', 3).attr('fill', '#0a5795').attr('font-size', '10.5px').attr('font-weight', '600').text(t(lang, 'Stronger result', 'Meilleur résultat'));

    if (card.compareDeptName) {
      leg.append('rect').attr('x', 362).attr('y', -5).attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', '#ffffff').attr('stroke', '#173044').attr('stroke-width', 2);
      leg
        .append('text')
        .attr('x', 378)
        .attr('y', 3)
        .attr('fill', '#173044')
        .attr('font-size', '10.5px')
        .attr('font-weight', '600')
        .text(
          card.compareDeptName.length > 26
            ? `${card.compareDeptName.slice(0, 25)}…`
            : card.compareDeptName
        );
    }

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const y = d3
      .scaleBand<string>()
      .domain(card.rows.map((r) => r.metricId))
      .range([0, innerH])
      .padding(0.24);

    // Normalized 0..100 horizontal scale per row (% measures directly on 0..100, pp measures scaled cleanly to 0..50)
    card.rows.forEach((row) => {
      const ry = y(row.metricId) ?? 0;
      const cy = ry + y.bandwidth() / 2;
      const maxDomain = row.unit === 'pp' ? 45 : 100;
      const x = d3.scaleLinear().domain([0, maxDomain]).clamp(true).range([0, innerW]);
      const suf = row.unit === '%' ? '%' : row.unit === 'pp' ? ' pts' : '';

      // Row title + family subtitle
      g.append('text')
        .attr('x', -10)
        .attr('y', cy - 4)
        .attr('text-anchor', 'end')
        .attr('fill', '#173044')
        .attr('font-size', '11.5px')
        .attr('font-weight', '700')
        .text(row.label);

      g.append('text')
        .attr('x', -10)
        .attr('y', cy + 10)
        .attr('text-anchor', 'end')
        .attr('fill', '#486174')
        .attr('font-size', '9.5px')
        .text(row.familyLabel);

      // Background track
      g.append('rect')
        .attr('x', 0)
        .attr('y', cy - 6)
        .attr('width', innerW)
        .attr('height', 12)
        .attr('rx', 6)
        .attr('fill', '#f1f6f9')
        .attr('stroke', '#d3e1ed');

      // Federal average marker
      if (row.federalAvg !== null) {
        const fx = x(Math.abs(row.federalAvg));
        g.append('line')
          .attr('x1', fx)
          .attr('x2', fx)
          .attr('y1', cy - 11)
          .attr('y2', cy + 11)
          .attr('stroke', '#083c6b')
          .attr('stroke-width', 2)
          .attr('stroke-dasharray', '3,2');
      }

      if (row.deptValue === null) {
        g.append('text')
          .attr('x', innerW / 2)
          .attr('y', cy)
          .attr('dy', '0.35em')
          .attr('text-anchor', 'middle')
          .attr('fill', '#7a91a3')
          .attr('font-size', '10px')
          .text(t(lang, 'Not published for this filter', 'Non publié pour ce filtre'));
      } else {
        const vx = x(Math.abs(row.deptValue));
        const barColor =
          row.status === 'worse'
            ? '#B23844'
            : row.status === 'better'
            ? '#2D6099'
            : '#5584b5';

        // Connector from Federal Avg to Department dot
        if (row.federalAvg !== null) {
          const fx = x(Math.abs(row.federalAvg));
          g.append('rect')
            .attr('x', Math.min(fx, vx))
            .attr('y', cy - 4)
            .attr('width', Math.max(2, Math.abs(vx - fx)))
            .attr('height', 8)
            .attr('rx', 4)
            .attr('fill', barColor)
            .attr('opacity', 0.45);
        }

        // Compare dept square marker (if chosen)
        if (row.compareValue !== null) {
          const cx2 = x(Math.abs(row.compareValue));
          g.append('rect')
            .attr('x', cx2 - 5)
            .attr('y', cy - 5)
            .attr('width', 10)
            .attr('height', 10)
            .attr('rx', 2)
            .attr('fill', '#ffffff')
            .attr('stroke', '#173044')
            .attr('stroke-width', 2)
            .append('title')
            .text(`${card.compareDeptName}: ${row.compareValue}${suf}`);
        }

        // Main department dot
        g.append('circle')
          .attr('cx', vx)
          .attr('cy', cy)
          .attr('r', 6.5)
          .attr('fill', barColor)
          .attr('stroke', '#ffffff')
          .attr('stroke-width', 1.8)
          .append('title')
          .text(`${card.deptName}: ${row.deptValue}${suf} (Fed avg: ${row.federalAvg ?? '—'}${suf})`);

        // Right-side plain status readout
        const statusLabel =
          row.status === 'worse'
            ? t(lang, 'Worse', 'Pire')
            : row.status === 'better'
            ? t(lang, 'Better', 'Mieux')
            : t(lang, 'Avg', 'Moy.');

        g.append('text')
          .attr('x', innerW + 10)
          .attr('y', cy)
          .attr('dy', '0.35em')
          .attr('fill', row.status === 'worse' ? '#9c3442' : row.status === 'better' ? '#083c6b' : '#486174')
          .attr('font-size', '11px')
          .attr('font-weight', '700')
          .style('font-variant-numeric', 'tabular-nums')
          .text(
            `${row.deptValue}${suf} · ${statusLabel}${row.federalAvg !== null ? ` (${row.federalAvg}${suf})` : ''}`
          );
      }
    });
  }, [card, lang]);

  return (
    <svg
      ref={svgRef}
      data-testid="d3-dept-report-card-svg"
      role="img"
      aria-label={t(
        lang,
        `Multi-dataset report card for ${card.deptName}`,
        `Bilan multi-jeux pour ${card.deptName}`
      )}
    />
  );
}

export function BigPictureView({
  snapshot,
  departments,
  allDepartments,
  sectors,
  metrics,
  filters,
  lang,
  onChangeFilters,
  onSelectView,
  onOpenDepartment,
  onOpenCompare,
}: BigPictureViewProps) {
  const [journeyGroup, setJourneyGroup] = useState<JourneyGroupKey>('rac');
  const [activeScorecardGroup, setActiveScorecardGroup] = useState<IdentityGroupKey>('pwd');
  const [funnelPair, setFunnelPair] = useState<HiringFunnelPairKey>('pwd');
  const [silenceGroup, setSilenceGroup] = useState<SilenceGroupKey>('rac');
  const [deepDiveTab, setDeepDiveTab] = useState<'compare' | 'hiring' | 'career' | 'reportcard' | 'everyday'>('compare');

  const defaultBranchDeptId = useMemo(() => {
    const gac = allDepartments.find(
      (d) => d.name.includes('Global Affairs') && d.branchSummary && d.branchSummary.rows.length > 0
    );
    const firstWithBranches = allDepartments.find(
      (d) => d.branchSummary && d.branchSummary.rows.length > 0
    );
    return gac?.id || firstWithBranches?.id || '';
  }, [allDepartments]);

  const [branchDeptId, setBranchDeptId] = useState<string>(defaultBranchDeptId);

  const handleInspectBranchesFromMap = (deptId: string) => {
    setBranchDeptId(deptId);
    const el = document.getElementById('inside-department-branches');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const defaultDeptId = useMemo(() => {
    const esdc = allDepartments.find((d) =>
      d.name.includes('Employment and Social Development')
    );
    return esdc?.id || allDepartments[0]?.id || '';
  }, [allDepartments]);

  const [reportDeptId, setReportDeptId] = useState<string>(defaultDeptId);
  const [compareDeptId, setCompareDeptId] = useState<string>('');

  const sortedDepts = useMemo(
    () =>
      [...allDepartments].sort((a, b) =>
        (lang === 'fr' ? a.nameFr : a.name).localeCompare(lang === 'fr' ? b.nameFr : b.name)
      ),
    [allDepartments, lang]
  );

  const journey = useMemo(
    () => buildCareerJourney(snapshot, journeyGroup, lang),
    [snapshot, journeyGroup, lang]
  );

  const scorecard = useMemo(
    () => buildGroupScorecard(snapshot, allDepartments, lang),
    [snapshot, allDepartments, lang]
  );

  const activeScorecardRow = useMemo(
    () => scorecard.find((r) => r.group === activeScorecardGroup) || scorecard[0],
    [scorecard, activeScorecardGroup]
  );

  const hiringFunnel = useMemo(
    () => buildHiringFunnel(snapshot, funnelPair, lang),
    [snapshot, funnelPair, lang]
  );

  const silenceHarm = useMemo(
    () => buildSilenceAndHarm(snapshot, silenceGroup, lang),
    [snapshot, silenceGroup, lang]
  );

  const reportCard = useMemo(
    () =>
      buildDepartmentReportCard(
        allDepartments,
        metrics,
        reportDeptId,
        compareDeptId || null,
        filters.identityGroup,
        filters.year,
        lang
      ),
    [allDepartments, metrics, reportDeptId, compareDeptId, filters.identityGroup, filters.year, lang]
  );

  return (
    <div className="space-y-6">
      {/* Slim Invitation to Guided Storytelling Mode */}
      <section
        aria-label={t(lang, 'Guided Storytelling Mode', 'Mode parcours narratif')}
        className="gc-card px-4 py-3 sm:px-5 sm:py-3.5 flex flex-wrap items-center justify-between gap-3 bg-[#f7fafd]"
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <BookOpen className="w-4 h-4 text-[#0a5795] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
          <p className="text-xs sm:text-[13px] text-[#173044] leading-snug">
            <strong className="text-[#083c6b]">
              {t(lang, 'Prefer a guided walkthrough?', 'Vous préférez un parcours guidé ?')}
            </strong>{' '}
            {t(
              lang,
              'Step through 5 plain-language stories explaining key correlations, branch gaps, and newly published career & military datasets.',
              'Parcourez 5 récits en langage clair expliquant les corrélations clés, les écarts internes et les nouveaux jeux de données.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelectView('stories')}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-[0.48rem] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{t(lang, 'Open Guided Stories', 'Ouvrir les parcours narratifs')}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </section>

      {/* STEP 1: ACROSS THE FEDERAL PUBLIC SERVICE — SIMPLE 4-QUADRANT ORGANIZATION MAP */}
      <PublicServiceQuadrantMap
        departments={allDepartments}
        identityGroup={filters.identityGroup}
        year={filters.year}
        lang={lang}
        onChangeIdentityGroup={(group) => onChangeFilters({ identityGroup: group })}
        onOpenDepartment={onOpenDepartment}
      />

      {/* STEP 2: INSIDE ONE DEPARTMENT — SIMPLE 4-QUADRANT BRANCH MAP */}
      <DepartmentBranchQuadrantMap
        departments={allDepartments}
        selectedDeptId={branchDeptId}
        lang={lang}
        onChangeDeptId={setBranchDeptId}
        onOpenDepartment={onOpenDepartment}
      />

      {/* STEP 3: EXPLORE DEEPER FEDERAL DATA (CLEAN VISIBLE TABS — ZERO OVERWHELM) */}
      <section className="gc-card p-5 sm:p-6 space-y-5" aria-label={t(lang, 'Explore deeper federal data', 'Explorer plus en détail')}>
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#0a5795]">
            {t(lang, 'Step 3 · Go Deeper When You Are Ready', 'Étape 3 · Aller plus loin à votre rythme')}
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-[#173044]">
            {t(lang, 'Explore specific topics, hiring stages & side-by-side comparisons', 'Explorer des thèmes précis, la dotation et les comparaisons')}
          </h2>
          <p className="text-xs sm:text-sm text-[#486174]">
            {t(
              lang,
              'Pick one view below to explore rankings, hiring steps, executive levels, Call to Action comparisons, or everyday workplace well-being.',
              'Choisissez une vue ci-dessous pour explorer les classements, les étapes de dotation, les cadres supérieurs, l’Appel à l’action ou le mieux-être au travail.'
            )}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={t(lang, 'Additional federal data views', 'Vues fédérales supplémentaires')}
          className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-[#d3e1ed]"
        >
          {(
            [
              {
                id: 'compare',
                en: 'Compare organizations (ranked list)',
                fr: 'Comparer les organisations (classement)',
              },
              {
                id: 'hiring',
                en: 'Hiring stages, leadership & actions',
                fr: 'Dotation, cadres et actions',
              },
              {
                id: 'career',
                en: 'Career path & speaking up',
                fr: 'Parcours et recours',
              },
              {
                id: 'reportcard',
                en: 'Department report card',
                fr: 'Bilan d’un ministère',
              },
              {
                id: 'everyday',
                en: 'Everyday workplace life',
                fr: 'Vie quotidienne au travail',
              },
            ] as const
          ).map((tab) => {
            const active = deepDiveTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setDeepDiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#083c6b] text-white border-[#083c6b]'
                    : 'bg-[#f7fafd] text-[#173044] border-[#b9cad8] hover:border-[#2D6099] hover:bg-[#eaf3fb]'
                }`}
              >
                {lang === 'fr' ? tab.fr : tab.en}
              </button>
            );
          })}
        </div>

        {deepDiveTab === 'compare' && (
          <OrganizationDotPlotCard
            departments={departments}
            allDepartments={allDepartments}
            sectors={sectors}
            filters={filters}
            lang={lang}
            onChangeFilters={onChangeFilters}
            onOpenDepartment={onOpenDepartment}
            onOpenFullCompare={(deptAId) => onOpenCompare(deptAId)}
          />
        )}

        {deepDiveTab === 'hiring' && (
          <BarrierConsolidationStudio
            departments={departments}
            allDepartments={allDepartments}
            filters={filters}
            lang={lang}
            defaultTab="hiring"
            onOpenDepartment={onOpenDepartment}
          />
        )}

        {deepDiveTab === 'career' && (
          <div className="space-y-6">

      {/* (Career path, scorecard, hiring funnel, silence & harm rendered inside deepDiveTab === 'career') */}

      {/* CHART 1: THE COMPLETE PUBLIC SERVICE CAREER JOURNEY */}
      <section className="gc-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#0a5795]">
              {t(lang, '1 · Connects 6 Federal Datasets', '1 · Relie 6 jeux de données fédéraux')}
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[#173044]">
              {t(
                lang,
                'The Complete Career Journey: From Applying to Senior Leadership',
                'Le parcours professionnel complet : de la candidature à la haute direction'
              )}
            </h3>
            <p className="text-xs text-[#486174] max-w-3xl">
              {t(
                lang,
                'What am I looking at? Follow one group from left to right across 7 career milestones — from who is qualified in Canada to who applies, gets hired, gets promoted, reaches Senior Executive ranks, or leaves.',
                'Que montre ce graphique ? Suivez un groupe de gauche à droite à travers 7 étapes — de la disponibilité au Canada jusqu’aux candidatures, embauches, promotions, cadres supérieurs et départs.'
              )}
            </p>
          </div>

          <div
            role="group"
            aria-label={t(lang, 'Choose group for career journey', 'Choisir un groupe pour le parcours')}
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#eaf3fb] border border-[#b9cad8] rounded-md shrink-0"
          >
            {(
              [
                { id: 'rac', en: 'Racialized', fr: 'Racisés' },
                { id: 'black', en: 'Black', fr: 'Noirs' },
                { id: 'pwd', en: 'Disabilities', fr: 'Handicap' },
                { id: 'ind', en: 'Indigenous', fr: 'Autochtones' },
                { id: 'woman', en: 'Women', fr: 'Femmes' },
              ] as Array<{ id: JourneyGroupKey; en: string; fr: string }>
            ).map((btn) => {
              const active = journeyGroup === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setJourneyGroup(btn.id)}
                  aria-pressed={active}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2D6099] text-white font-semibold'
                      : 'text-[#2d4d65] hover:text-[#173044]'
                  }`}
                >
                  {lang === 'fr' ? btn.fr : btn.en}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border border-[#d3e1ed] rounded-lg bg-white p-2 sm:p-3 overflow-x-auto">
          <div className="min-w-[560px] sm:min-w-0">
            <D3CareerJourneyChart data={journey} lang={lang} />
          </div>
        </div>

        {/* Linked Pay & Everyday Workplace Strip for the exact same group */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3">
            <div className="text-[11px] font-semibold text-[#486174]">
              {t(lang, '2025 Median Annual Pay', 'Salaire annuel médian (2025)')}
            </div>
            <div className="mt-1 text-lg font-bold text-[#173044] tabular-nums">
              {journey.medianSalary2025 !== null
                ? `$${journey.medianSalary2025.toLocaleString()}`
                : t(lang, 'Not published', 'Non publié')}
            </div>
            <div className="text-[11px] text-[#486174] mt-0.5 tabular-nums">
              {journey.salaryGapCad !== null
                ? lang === 'fr'
                  ? `${journey.salaryGapCad < 0 ? '−' : '+'}${Math.abs(journey.salaryGapCad).toLocaleString()} $ c. non racisés`
                  : `${journey.salaryGapCad < 0 ? '−' : '+'}$${Math.abs(journey.salaryGapCad).toLocaleString()}/yr vs. non-racialized`
                : t(lang, 'Published by equity subgroup in TBS Pay', 'Publié par sous-groupe dans les données SCT')}
            </div>
          </div>

          <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3">
            <div className="text-[11px] font-semibold text-[#486174]">
              {t(lang, 'Workplace Discrimination (2024)', 'Discrimination au travail (2024)')}
            </div>
            <div className="mt-1 text-lg font-bold text-[#9c3442] tabular-nums">
              {journey.discriminationPct !== null ? `${journey.discriminationPct}%` : '—'}
            </div>
            <div className="text-[11px] text-[#486174] mt-0.5 tabular-nums">
              {journey.peerDiscriminationPct !== null
                ? t(
                    lang,
                    `vs. ${journey.peerDiscriminationPct}% for comparison group`,
                    `c. ${journey.peerDiscriminationPct} % pour le groupe de référence`
                  )
                : t(lang, '2024 Employee Survey', 'Sondage des employés 2024')}
            </div>
          </div>

          <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3">
            <div className="text-[11px] font-semibold text-[#486174]">
              {t(lang, 'Feel Safe to File a Complaint', 'Se sentent en sécurité pour se plaindre')}
            </div>
            <div className="mt-1 text-lg font-bold text-[#083c6b] tabular-nums">
              {journey.safeComplainPct !== null ? `${journey.safeComplainPct}%` : '—'}
            </div>
            <div className="text-[11px] text-[#486174] mt-0.5">
              {t(lang, '2024 Employee Survey', 'Sondage des employés 2024')}
            </div>
          </div>

          <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3">
            <div className="text-[11px] font-semibold text-[#486174]">
              {journey.accomSatisfiedPct !== null
                ? t(lang, 'Satisfied with Accommodations', 'Satisfaits des mesures d’adaptation')
                : t(lang, 'Workplace Harassment (2024)', 'Harcèlement au travail (2024)')}
            </div>
            <div className="mt-1 text-lg font-bold text-[#9c3442] tabular-nums">
              {journey.accomSatisfiedPct !== null
                ? `${journey.accomSatisfiedPct}%`
                : journey.harassmentPct !== null
                ? `${journey.harassmentPct}%`
                : '—'}
            </div>
            <div className="text-[11px] text-[#486174] mt-0.5 tabular-nums">
              {journey.accomSatisfiedPct !== null && journey.accomPeerSatisfiedPct !== null
                ? t(
                    lang,
                    `vs. ${journey.accomPeerSatisfiedPct}% for comparison peers`,
                    `c. ${journey.accomPeerSatisfiedPct} % pour les collègues`
                  )
                : t(lang, '2024 Employee Survey', 'Sondage des employés 2024')}
            </div>
          </div>
        </div>

        <div className="bg-[#eaf3fb] border-l-4 border-l-[#2D6099] rounded-r-md px-3.5 py-2.5 text-xs sm:text-[13px] text-[#173044] leading-relaxed">
          <span className="font-bold">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
          {journey.plainSummary}
        </div>
      </section>

      {/* CHART 2: ALL 7 IDENTITY GROUPS SIDE-BY-SIDE SCORECARD */}
      <section className="gc-card p-4 sm:p-5 space-y-3.5">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#0a5795]">
            {t(lang, '2 · All 7 Groups Across 8 Indicators', '2 · Les 7 groupes sur 8 indicateurs')}
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#173044]">
            {t(
              lang,
              'Every Identity Group Side-by-Side (One Unified Scorecard)',
              'Tous les groupes d’identité côte à côte (tableau unifié)'
            )}
          </h3>
          <p className="text-xs text-[#486174]">
            {t(
              lang,
              'What am I looking at? One simple table combining employee survey results, hiring fairness (department average), 2025 median pay, and executive share. Click any row to highlight it.',
              'Que montre ce tableau ? Un aperçu unique réunissant le sondage des employés, l’équité en dotation (moyenne des ministères), le salaire médian 2025 et la part des cadres supérieurs. Cliquez une ligne.'
            )}
          </p>
        </div>

        <div className="overflow-x-auto border border-[#d3e1ed] rounded-lg">
          <table className="w-full text-xs text-left border-collapse min-w-[740px]">
            <thead>
              <tr className="bg-[#f7fafd] border-b border-[#d3e1ed] text-[#173044]">
                <th className="py-2.5 px-3 font-bold">{t(lang, 'Identity Group', 'Groupe d’identité')}</th>
                <th className="py-2.5 px-2.5 font-bold text-right">
                  {t(lang, 'Discrimination', 'Discrimination')}
                  <div className="text-[10px] font-normal text-[#486174]">{t(lang, 'Lower is better', 'Plus bas = mieux')}</div>
                </th>
                <th className="py-2.5 px-2.5 font-bold text-right">
                  {t(lang, 'Harassment', 'Harcèlement')}
                  <div className="text-[10px] font-normal text-[#486174]">{t(lang, 'Lower is better', 'Plus bas = mieux')}</div>
                </th>
                <th className="py-2.5 px-2.5 font-bold text-right">
                  {t(lang, 'Safe to Complain', 'Recours sûr')}
                  <div className="text-[10px] font-normal text-[#486174]">{t(lang, 'Higher is better', 'Plus haut = mieux')}</div>
                </th>
                <th className="py-2.5 px-2.5 font-bold text-right">
                  {t(lang, 'Fair Promotions', 'Promotions')}
                  <div className="text-[10px] font-normal text-[#486174]">{t(lang, 'Higher is better', 'Plus haut = mieux')}</div>
                </th>
                <th className="py-2.5 px-2.5 font-bold text-right">
                  {t(lang, 'Hiring Bias*', 'Biais dotation*')}
                  <div className="text-[10px] font-normal text-[#486174]">{t(lang, 'Dept avg 2025', 'Moy. min. 2025')}</div>
                </th>
                <th className="py-2.5 px-2.5 font-bold text-right">
                  {t(lang, '2025 Median Pay', 'Salaire médian')}
                  <div className="text-[10px] font-normal text-[#486174]">TBS 2025</div>
                </th>
                <th className="py-2.5 px-2.5 font-bold text-right">
                  {t(lang, 'Exec Share (EX)', 'Cadres (EX)')}
                  <div className="text-[10px] font-normal text-[#486174]">TBS 2025</div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3edf5]">
              {scorecard.map((row) => {
                const isSelected = activeScorecardGroup === row.group;
                const isAll = row.group === 'all';
                return (
                  <tr
                    key={row.group}
                    onClick={() => setActiveScorecardGroup(row.group)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#eaf3fb]'
                        : isAll
                        ? 'bg-[#f7fafd] hover:bg-[#eaf3fb]/70'
                        : 'bg-white hover:bg-[#f7fafd]'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-bold text-[#173044] whitespace-nowrap">
                      <span>{row.shortLabel}</span>
                      {isAll && (
                        <span className="ml-1.5 text-[10px] font-semibold text-[#486174]">
                          ({t(lang, 'Baseline', 'Repère')})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-right tabular-nums">
                      <span
                        className={`font-bold ${
                          (row.discriminationPct ?? 0) >= 14 ? 'text-[#9c3442]' : 'text-[#173044]'
                        }`}
                      >
                        {row.discriminationPct !== null ? `${row.discriminationPct}%` : '—'}
                      </span>
                      {row.discriminationPct !== null && (
                        <div className="mt-1 h-1.5 w-16 ml-auto bg-[#f1f6f9] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, row.discriminationPct * 4)}%`,
                              backgroundColor: row.discriminationPct >= 14 ? '#B23844' : '#2D6099',
                            }}
                          />
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-right tabular-nums">
                      <span
                        className={`font-bold ${
                          (row.harassmentPct ?? 0) >= 16 ? 'text-[#9c3442]' : 'text-[#173044]'
                        }`}
                      >
                        {row.harassmentPct !== null ? `${row.harassmentPct}%` : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 text-right tabular-nums">
                      <span
                        className={`font-bold ${
                          row.safeComplainPct !== null && row.safeComplainPct <= 46
                            ? 'text-[#9c3442]'
                            : 'text-[#083c6b]'
                        }`}
                      >
                        {row.safeComplainPct !== null ? `${row.safeComplainPct}%` : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 text-right tabular-nums">
                      <span
                        className={`font-semibold ${
                          row.fairPromotionPct !== null && row.fairPromotionPct <= 46
                            ? 'text-[#9c3442]'
                            : 'text-[#173044]'
                        }`}
                      >
                        {row.fairPromotionPct !== null ? `${row.fairPromotionPct}%` : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 text-right tabular-nums">
                      <span
                        className={`font-bold ${
                          (row.hiringBiasDeptAvgPct ?? 0) >= 20 ? 'text-[#9c3442]' : 'text-[#173044]'
                        }`}
                      >
                        {row.hiringBiasDeptAvgPct !== null ? `${row.hiringBiasDeptAvgPct}%` : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 text-right tabular-nums font-semibold text-[#173044]">
                      {row.medianSalary2025 !== null
                        ? `$${row.medianSalary2025.toLocaleString()}`
                        : t(lang, 'Not pub.', 'Non pub.')}
                    </td>
                    <td className="py-2.5 px-2.5 text-right tabular-nums font-semibold text-[#173044]">
                      {row.execShare2025 !== null && !isAll
                        ? `${row.execShare2025}%`
                        : isAll
                        ? '7,926'
                        : t(lang, 'Not pub.', 'Non pub.')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {activeScorecardRow && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#f7fafd] border border-[#d3e1ed] rounded-lg px-3.5 py-2.5 text-xs">
            <div className="text-[#173044]">
              <span className="font-bold">{activeScorecardRow.label}: </span>
              {activeScorecardRow.plainTakeaway}
            </div>
            <button
              type="button"
              onClick={() => onChangeFilters({ identityGroup: activeScorecardRow.group })}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0a5795] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{t(lang, 'Filter whole site to this group', 'Filtrer tout le site sur ce groupe')}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        <p className="text-[11px] text-[#486174]">
          {t(
            lang,
            '*Hiring Bias shows the average across federal organizations that publish 2025 Staffing Survey results for that group; all other survey rows are official Government of Canada public service totals (2024 PSES).',
            '*Le biais en dotation montre la moyenne des organismes publiant les résultats du sondage de dotation 2025 pour ce groupe; les autres lignes sont les totaux officiels de la fonction publique (SAFF 2024).'
          )}
        </p>
      </section>

      {/* CHART 3: INSIDE THE HIRING FUNNEL */}
      <section className="gc-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#0a5795]">
              {t(lang, '3 · 2025 Hiring Fairness Survey (9 Hiring Steps)', '3 · Sondage de dotation 2025 (9 étapes)')}
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[#173044]">
              {t(
                lang,
                'Inside the Hiring Funnel: Where Perceived Bias Strikes Most',
                'Dans le processus d’embauche : où les préjugés frappent le plus'
              )}
            </h3>
            <p className="text-xs text-[#486174] max-w-2xl">
              {t(
                lang,
                'What am I looking at? Each pair of bars compares how often two groups felt bias or unfair barriers at each step of applying for a federal job (sorted from highest to lowest).',
                'Que montre ce graphique ? Chaque paire de barres compare la fréquence des préjugés perçus par deux groupes à chaque étape d’un concours fédéral (du plus élevé au plus bas).'
              )}
            </p>
          </div>

          <div
            role="group"
            aria-label={t(lang, 'Hiring funnel comparison group', 'Comparaison des étapes de dotation')}
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#eaf3fb] border border-[#b9cad8] rounded-md shrink-0"
          >
            {(
              [
                { id: 'pwd', en: 'Disabilities', fr: 'Handicap' },
                { id: 'rac', en: 'Racialized', fr: 'Racisés' },
                { id: 'ind', en: 'Indigenous', fr: 'Autochtones' },
                { id: 'woman', en: 'Women vs. Men', fr: 'Femmes c. Hommes' },
              ] as Array<{ id: HiringFunnelPairKey; en: string; fr: string }>
            ).map((btn) => {
              const active = funnelPair === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setFunnelPair(btn.id)}
                  aria-pressed={active}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2D6099] text-white font-semibold'
                      : 'text-[#2d4d65] hover:text-[#173044]'
                  }`}
                >
                  {lang === 'fr' ? btn.fr : btn.en}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border border-[#d3e1ed] rounded-lg bg-white p-2 sm:p-3 overflow-x-auto">
          <div className="min-w-[540px] sm:min-w-0">
            <D3HiringFunnelChart data={hiringFunnel} lang={lang} />
          </div>
        </div>

        {hiringFunnel.plainSummary && (
          <div className="bg-[#eaf3fb] border-l-4 border-l-[#2D6099] rounded-r-md px-3.5 py-2.5 text-xs sm:text-[13px] text-[#173044] leading-relaxed">
            <span className="font-bold">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
            {hiringFunnel.plainSummary}
          </div>
        )}
      </section>

      {/* CHART 4: WHY PEOPLE STAY SILENT + COMPLAINT SAFETY BY GROUP */}
      <section className="gc-card p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#0a5795]">
            {t(lang, '4 · 2024 Federal Employee Survey', '4 · Sondage auprès des fonctionnaires fédéraux 2024')}
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#173044]">
            {t(
              lang,
              'Why Employees Stay Silent — and Who Feels Safe Filing a Complaint',
              'Pourquoi le personnel garde le silence — et qui se sent en sécurité pour se plaindre'
            )}
          </h3>
          <p className="text-xs text-[#486174]">
            {t(
              lang,
              'What am I looking at? On the left: top reasons staff gave for not filing a formal complaint after experiencing discrimination. On the right: share of each employee group who feel safe initiating a formal complaint.',
              'Que montrent ces graphiques ? À gauche : les principales raisons pour lesquelles les employés n’ont pas porté plainte. À droite : la part de chaque groupe qui se sent en sécurité pour déposer une plainte officielle.'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 border border-[#d3e1ed] rounded-lg bg-white p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#173044]">
                {t(lang, 'Top Reasons Staff Did Not File a Complaint (2024)', 'Pourquoi les employés n’ont pas porté plainte (2024)')}
              </div>
              <select
                aria-label={t(lang, 'Group for non-filing reasons', 'Groupe pour les raisons de non-plainte')}
                value={silenceGroup}
                onChange={(e) => setSilenceGroup(e.target.value as SilenceGroupKey)}
                className="bg-[#f7fafd] border border-[#b9cad8] rounded px-2 py-1 text-xs font-semibold text-[#173044] cursor-pointer"
              >
                <option value="rac">{t(lang, 'Racialized Employees', 'Employés racisés')}</option>
                <option value="black">{t(lang, 'Black Employees', 'Employés noirs')}</option>
                <option value="lgbt">{t(lang, '2SLGBTQIA+ Employees', 'Employés 2ELGBTQIA+')}</option>
                <option value="trans">{t(lang, 'Trans & Non-Binary', 'Trans et non binaires')}</option>
                <option value="nonRac">{t(lang, 'Non-Racialized Employees', 'Employés non racisés')}</option>
              </select>
            </div>
            <D3SilenceReasonsChart data={silenceHarm} lang={lang} />
          </div>

          <div className="lg:col-span-6 border border-[#d3e1ed] rounded-lg bg-white p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#173044]">
                {t(lang, 'Feel Safe Filing a Formal Complaint by Group (2024)', 'Se sentent en sécurité pour porter plainte selon le groupe (2024)')}
              </div>
              <span className="text-xs font-bold text-[#083c6b] tabular-nums">
                {t(lang, `Overall: ${silenceHarm.overallSafeComplainPct}%`, `Ensemble : ${silenceHarm.overallSafeComplainPct} %`)}
              </span>
            </div>
            <D3ComplaintSafetyChart data={silenceHarm} lang={lang} />
          </div>
        </div>

        {silenceHarm.plainSummary && (
          <div className="bg-[#eaf3fb] border border-[#b9cad8] rounded-md px-3.5 py-2.5 text-xs sm:text-[13px] text-[#173044] leading-relaxed">
            <span className="font-bold">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
            {silenceHarm.plainSummary}
          </div>
        )}
      </section>
          </div>
        )}

        {/* TAB 4: INTERACTIVE DEPARTMENT REPORT CARD (ALL 8 DATASETS) */}
        {deepDiveTab === 'reportcard' && reportCard && (
        <section className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#0a5795]">
                {t(lang, '5 · Look Up Any Federal Organization', '5 · Consulter n’importe quel ministère')}
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#173044]">
                {t(
                  lang,
                  `My Department Report Card (${getGroupLabel(filters.identityGroup, 'en', true)}, ${filters.year})`,
                  `Bilan de mon ministère (${getGroupLabel(filters.identityGroup, 'fr', true)}, ${filters.year})`
                )}
              </h3>
              <p className="text-xs text-[#486174] max-w-2xl">
                {t(
                  lang,
                  'What am I looking at? Pick any of the 75 federal organizations to see all 8 key survey, hiring, branch, and accommodation measures side-by-side against the federal average.',
                  'Que montre ce bilan ? Choisissez l’un des 75 organismes fédéraux pour comparer ses 8 indicateurs clés (sondage, dotation, directions, adaptation) à la moyenne fédérale.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#486174]">
                <span>{t(lang, 'Choose department:', 'Choisir un ministère :')}</span>
                <select
                  aria-label={t(lang, 'Choose department for report card', 'Choisir un ministère pour le bilan')}
                  value={reportDeptId}
                  onChange={(e) => setReportDeptId(e.target.value)}
                  className="h-9 px-2.5 text-xs font-semibold text-[#173044] bg-white border border-[#2D6099] rounded-md max-w-[260px] cursor-pointer"
                >
                  {sortedDepts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {lang === 'fr' ? d.nameFr : d.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#486174]">
                <span>{t(lang, 'Compare with (optional):', 'Comparer avec (optionnel) :')}</span>
                <select
                  aria-label={t(lang, 'Compare with second department', 'Comparer avec un deuxième ministère')}
                  value={compareDeptId}
                  onChange={(e) => setCompareDeptId(e.target.value)}
                  className="h-9 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md max-w-[230px] cursor-pointer"
                >
                  <option value="">{t(lang, 'Federal Average only', 'Moyenne fédérale seulement')}</option>
                  {sortedDepts
                    .filter((d) => d.id !== reportDeptId)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {lang === 'fr' ? d.nameFr : d.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
          </div>

          <div className="border border-[#d3e1ed] rounded-lg bg-white p-2 sm:p-3 overflow-x-auto">
            <div className="min-w-[560px] sm:min-w-0">
              <D3DepartmentReportCardChart card={reportCard} lang={lang} />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#eaf3fb] border border-[#b9cad8] rounded-md px-3.5 py-2.5 text-xs sm:text-[13px] text-[#173044]">
            <div>
              <span className="font-bold">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
              {reportCard.plainSummary}
            </div>
            <button
              type="button"
              onClick={() => onOpenDepartment(reportCard.dept.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#f7fafd] border border-[#2D6099] rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{t(lang, 'Open Full Dossier', 'Ouvrir le dossier complet')}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
        )}

        {/* TAB 5: EVERYDAY TOPICS EXPLORER */}
        {deepDiveTab === 'everyday' && (
          <EverydayTopicsExplorer snapshot={snapshot} lang={lang} />
        )}
      </section>

      {/* CLEAN BOTTOM LAUNCHER: JUMP DIRECTLY TO OTHER TOOLS IN THE HUB */}
      <section className="gc-card p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base sm:text-lg font-bold text-[#173044]">
            {t(lang, 'Where else would you like to go?', 'Que souhaitez-vous explorer d’autre ?')}
          </h2>
          <p className="text-xs sm:text-sm text-[#486174]">
            {t(
              lang,
              'Every view below uses published Government of Canada data in plain language — pick any question to jump right in.',
              'Chaque vue ci-dessous utilise des données publiées du gouvernement du Canada en langage clair — choisissez une question pour y accéder.'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onSelectView('stories')}
            className="text-left p-4 rounded-lg border border-[#2D6099] bg-[#eaf3fb]/60 hover:bg-[#eaf3fb] transition-colors cursor-pointer space-y-1.5"
          >
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#083c6b]">
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t(lang, 'Guided stories', 'Parcours narratifs')}</span>
            </div>
            <div className="text-sm font-bold text-[#173044]">
              {t(
                lang,
                'Walk step-by-step through key findings & correlations',
                'Parcourir étape par étape les grands constats et corrélations'
              )}
            </div>
            <p className="text-xs text-[#486174]">
              {t(
                lang,
                '5 curated plain-language stories covering complaint safety, branch gaps, career years of service, hiring bias & accommodations.',
                '5 récits en langage clair sur la sécurité des plaintes, les directions, les années de service, la dotation et l’adaptation.'
              )}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('datasets', 'canada')}
            className="text-left p-4 rounded-lg border border-[#b9cad8] bg-[#f7fafd] hover:bg-[#eaf3fb] hover:border-[#2D6099] transition-colors cursor-pointer space-y-1.5"
          >
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0a5795]">
              <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t(lang, 'Across Canada', 'Partout au Canada')}</span>
            </div>
            <div className="text-sm font-bold text-[#173044]">
              {t(
                lang,
                'Where are federal jobs, bilingual roles & younger staff?',
                'Où se trouvent les emplois, les postes bilingues et les jeunes ?'
              )}
            </div>
            <p className="text-xs text-[#486174]">
              {t(
                lang,
                'Regions, bilingualism by group, small vs. huge departments, average age & temporary jobs.',
                'Régions, bilinguisme par groupe, petits c. grands ministères, âge moyen et postes temporaires.'
              )}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('datasets', 'austerity')}
            className="text-left p-4 rounded-lg border border-[#b9cad8] bg-[#f7fafd] hover:bg-[#eaf3fb] hover:border-[#2D6099] transition-colors cursor-pointer space-y-1.5"
          >
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9c3442]">
              <TrendingDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t(lang, 'Workforce changes', 'Évolution des effectifs')}</span>
            </div>
            <div className="text-sm font-bold text-[#173044]">
              {t(
                lang,
                'Which departments are cutting jobs or planned positions?',
                'Quels ministères réduisent le plus leurs effectifs ?'
              )}
            </div>
            <p className="text-xs text-[#486174]">
              {t(
                lang,
                'Quarterly employment trends since 2015, temporary vs. permanent cuts, and 3-year plans.',
                'Tendances trimestrielles depuis 2015, recul des postes temporaires et plans sur 3 ans.'
              )}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onOpenCompare()}
            className="text-left p-4 rounded-lg border border-[#b9cad8] bg-[#f7fafd] hover:bg-[#eaf3fb] hover:border-[#2D6099] transition-colors cursor-pointer space-y-1.5"
          >
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0a5795]">
              <ArrowRightLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t(lang, 'Head-to-head', 'Face-à-face')}</span>
            </div>
            <div className="text-sm font-bold text-[#173044]">
              {t(
                lang,
                'Compare any 2 departments across 10 key measures',
                'Comparer 2 ministères sur 10 mesures clés'
              )}
            </div>
            <p className="text-xs text-[#486174]">
              {t(
                lang,
                'See discrimination, harassment, psychological health, hiring fairness, and branches side-by-side.',
                'Voyez discrimination, harcèlement, santé psychologique, dotation et directions côte à côte.'
              )}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('builder')}
            className="text-left p-4 rounded-lg border border-[#b9cad8] bg-[#f7fafd] hover:bg-[#eaf3fb] hover:border-[#2D6099] transition-colors cursor-pointer space-y-1.5"
          >
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0a5795]">
              <PlusSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t(lang, 'Custom charts', 'Graphiques sur mesure')}</span>
            </div>
            <div className="text-sm font-bold text-[#173044]">
              {t(
                lang,
                'Build your own simple chart & download CSV',
                'Créer votre propre graphique et télécharger en CSV'
              )}
            </div>
            <p className="text-xs text-[#486174]">
              {t(
                lang,
                'Pick a ready-made question or choose your own departments and measures in 3 easy steps.',
                'Choisissez une question prête à l’emploi ou vos propres ministères et mesures en 3 étapes.'
              )}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('branches')}
            className="text-left p-4 rounded-lg border border-[#b9cad8] bg-[#f7fafd] hover:bg-[#eaf3fb] hover:border-[#2D6099] transition-colors cursor-pointer space-y-1.5"
          >
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9c3442]">
              <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t(lang, 'Inside departments', 'Au sein des ministères')}</span>
            </div>
            <div className="text-sm font-bold text-[#173044]">
              {t(
                lang,
                'Explore all branches & community-level groups',
                'Explorer toutes les directions et communautés'
              )}
            </div>
            <p className="text-xs text-[#486174]">
              {t(
                lang,
                'Look behind department averages to explore specific branches and 68+ demographic groups.',
                'Regardez derrière les moyennes pour explorer les directions précises et plus de 68 groupes.'
              )}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('timelines')}
            className="text-left p-4 rounded-lg border border-[#b9cad8] bg-[#f7fafd] hover:bg-[#eaf3fb] hover:border-[#2D6099] transition-colors cursor-pointer space-y-1.5"
          >
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0a5795]">
              <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t(lang, 'Historic trends (2011–2025)', 'Tendances historiques (2011–2025)')}</span>
            </div>
            <div className="text-sm font-bold text-[#173044]">
              {t(
                lang,
                'Track historic employee survey & multi-dataset shifts',
                'Suivre l’historique du sondage et les tendances multi-données'
              )}
            </div>
            <p className="text-xs text-[#486174]">
              {t(
                lang,
                'Compare 2017–2024 equity group trends, 70 organizations since 2019, pay gaps, and federal workforce size on one timeline.',
                'Comparez les tendances par groupe (2017–2024), 70 organisations depuis 2019, les salaires et l’effectif sur une même chronologie.'
              )}
            </p>
          </button>
        </div>

        <div className="pt-2 border-t border-[#d3e1ed] flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#486174]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#B23844] inline-block" aria-hidden="true" />
            <span>{t(lang, 'Crimson highlights areas needing closer attention', 'Le rouge met en évidence les écarts les plus marqués')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2D6099] inline-block" aria-hidden="true" />
            <span>{t(lang, 'Blue shows stronger results or baselines', 'Le bleu indique les repères ou meilleurs résultats')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-[#083c6b]" aria-hidden="true" />
            <span>{t(lang, 'Dashed lines mark the federal or branch average', 'Les lignes pointillées indiquent la moyenne')}</span>
          </span>
        </div>
      </section>
    </div>
  );
}
