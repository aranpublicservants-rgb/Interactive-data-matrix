import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  Briefcase,
  Building2,
  Database,
  Globe2,
  HeartPulse,
  ShieldAlert,
} from 'lucide-react';
import { GcEquitySnapshot, Language } from '../types/equity';
import {
  EverydayTopicId,
  expandedData,
  getNcrConcentration,
  getSurveyVsFormalReality,
  getTopPromotionBarriers,
  getWellbeingKeyMetrics,
  getWorkLocationAndShiftSplit,
} from '../utils/expandedAnalytics';
import { t } from '../utils/i18n';

const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';

interface EverydayTopicsExplorerProps {
  snapshot: GcEquitySnapshot;
  lang: Language;
}

const TOPIC_TABS: Array<{
  id: EverydayTopicId;
  en: string;
  fr: string;
  subEn: string;
  subFr: string;
  icon: typeof HeartPulse;
}> = [
  {
    id: 'wellbeing',
    en: 'Daily Life & Mental Health',
    fr: 'Vie au travail et santé mentale',
    subEn: 'Well-being, bosses vs. staff, shifts, age & jobs',
    subFr: 'Bien-être, cadres c. personnel, quarts, âge et métiers',
    icon: HeartPulse,
  },
  {
    id: 'hiring_barriers',
    en: 'Why People Skip Promotions',
    fr: 'Freins aux promotions et biais',
    subEn: 'Top barriers, grounds of bias, subgroups & religion',
    subFr: 'Obstacles, motifs de discrimination, sous-groupes et religion',
    icon: ShieldAlert,
  },
  {
    id: 'staffing_outcomes',
    en: 'Actual Hiring & Acting',
    fr: 'Embauches et intérims réels',
    subEn: 'Acting roles, non-advertised jobs & departures',
    subFr: 'Postes intérimaires, non annoncés et départs',
    icon: Briefcase,
  },
  {
    id: 'workforce_leadership',
    en: 'Job Security & Executives',
    fr: 'Précarité et haute direction',
    subEn: 'Permanent vs. term jobs, regions & EX pipeline',
    subFr: 'Postes permanents c. temporaires, régions et cadres EX',
    icon: Building2,
  },
  {
    id: 'official_languages',
    en: 'Official Languages',
    fr: 'Langues officielles',
    subEn: 'Bilingual jobs across Canada & speaking freely',
    subFr: 'Postes bilingues au Canada et liberté de langue',
    icon: Globe2,
  },
  {
    id: 'data_transparency',
    en: 'Survey vs. Formal Records',
    fr: 'Sondages c. dossiers officiels',
    subEn: 'Anonymous survey reports vs. formal employer records & tribunals',
    subFr: 'Sondages anonymes c. dossiers officiels et tribunaux',
    icon: Database,
  },
];

// ---------------------------------------------------------------------------
// Reusable clean D3 horizontal bar chart (single or grouped two-bar)
// ---------------------------------------------------------------------------
interface SimpleBarRow {
  id: string;
  label: string;
  value: number;
  compareValue?: number | null;
  highlight?: boolean;
  suffix?: string;
  subNote?: string;
}

function D3PlainHorizontalBars({
  rows,
  maxVal,
  primaryLabel,
  compareLabel,
  ariaLabel,
  testId,
  leftMargin = 200,
}: {
  rows: SimpleBarRow[];
  maxVal?: number;
  primaryLabel?: string;
  compareLabel?: string;
  ariaLabel: string;
  testId: string;
  leftMargin?: number;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el || !rows.length) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();

    const hasCompare = rows.some((r) => r.compareValue !== undefined && r.compareValue !== null);
    const width = 760;
    const rowH = hasCompare ? 36 : 30;
    const margin = { top: hasCompare ? 28 : 10, right: 86, bottom: 24, left: leftMargin };
    const innerH = Math.max(100, rows.length * rowH);
    const height = margin.top + innerH + margin.bottom;
    const innerW = width - margin.left - margin.right;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('font-family', FONT_STACK);

    if (hasCompare && primaryLabel && compareLabel) {
      const leg = svg.append('g').attr('transform', `translate(${margin.left}, 14)`);
      leg.append('rect').attr('x', 0).attr('y', -6).attr('width', 11).attr('height', 10).attr('rx', 2).attr('fill', '#B23844');
      leg.append('text').attr('x', 16).attr('y', 3).attr('fill', '#173044').attr('font-size', '11px').attr('font-weight', '700').text(primaryLabel);

      leg.append('rect').attr('x', 240).attr('y', -6).attr('width', 11).attr('height', 10).attr('rx', 2).attr('fill', '#8db1d6');
      leg.append('text').attr('x', 256).attr('y', 3).attr('fill', '#486174').attr('font-size', '11px').attr('font-weight', '600').text(compareLabel);
    }

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const allNums = rows.flatMap((r) => [r.value, r.compareValue ?? 0]);
    const domainMax = maxVal ?? Math.max(10, ...allNums) * 1.15;
    const x = d3.scaleLinear().domain([0, domainMax]).nice().range([0, innerW]);
    const y = d3
      .scaleBand<string>()
      .domain(rows.map((r) => r.id))
      .range([0, innerH])
      .padding(0.24);

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        d3
          .axisBottom(x)
          .ticks(5)
          .tickSize(-innerH)
          .tickFormat((d) => `${d}${rows[0]?.suffix ?? '%'}`)
      )
      .call((ax) => ax.select('.domain').attr('stroke', '#b9cad8'))
      .call((ax) => ax.selectAll('.tick line').attr('stroke', '#e3edf5'))
      .call((ax) => ax.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px'));

    const halfBar = Math.max(8, y.bandwidth() / 2 - 1);

    rows.forEach((r) => {
      const sy = y(r.id) ?? 0;
      const suf = r.suffix ?? '%';
      const maxChars = Math.floor(leftMargin / 6.3);
      const shortLbl = r.label.length > maxChars ? `${r.label.slice(0, maxChars - 1)}…` : r.label;

      g.append('text')
        .attr('x', -10)
        .attr('y', sy + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('fill', '#173044')
        .attr('font-size', '11px')
        .attr('font-weight', r.highlight ? '700' : '500')
        .text(shortLbl)
        .append('title')
        .text(r.label + (r.subNote ? ` (${r.subNote})` : ''));

      if (hasCompare && r.compareValue !== undefined && r.compareValue !== null) {
        g.append('rect')
          .attr('x', 0)
          .attr('y', sy)
          .attr('width', Math.max(2, x(r.value)))
          .attr('height', halfBar)
          .attr('rx', 2.5)
          .attr('fill', r.highlight ? '#B23844' : '#2D6099')
          .append('title')
          .text(`${r.label}: ${r.value}${suf}${r.subNote ? ` · ${r.subNote}` : ''}`);

        g.append('rect')
          .attr('x', 0)
          .attr('y', sy + halfBar + 2)
          .attr('width', Math.max(2, x(r.compareValue)))
          .attr('height', halfBar)
          .attr('rx', 2.5)
          .attr('fill', '#8db1d6')
          .append('title')
          .text(`${compareLabel || 'Comparison'}: ${r.compareValue}${suf}`);

        const diff = Number((r.value - r.compareValue).toFixed(1));
        const endX = Math.max(x(r.value), x(r.compareValue)) + 6;
        g.append('text')
          .attr('x', endX)
          .attr('y', sy + y.bandwidth() / 2)
          .attr('dy', '0.35em')
          .attr('fill', r.highlight ? '#9c3442' : '#173044')
          .attr('font-size', '10.5px')
          .attr('font-weight', '700')
          .style('font-variant-numeric', 'tabular-nums')
          .text(`${r.value}${suf} (${diff > 0 ? '+' : ''}${diff})`);
      } else {
        g.append('rect')
          .attr('x', 0)
          .attr('y', sy)
          .attr('width', Math.max(2, x(r.value)))
          .attr('height', y.bandwidth())
          .attr('rx', 3)
          .attr('fill', r.highlight ? '#B23844' : '#2D6099')
          .append('title')
          .text(`${r.label}: ${r.value}${suf}${r.subNote ? ` · ${r.subNote}` : ''}`);

        g.append('text')
          .attr('x', x(r.value) + 6)
          .attr('y', sy + y.bandwidth() / 2)
          .attr('dy', '0.35em')
          .attr('fill', r.highlight ? '#9c3442' : '#173044')
          .attr('font-size', '11px')
          .attr('font-weight', '700')
          .style('font-variant-numeric', 'tabular-nums')
          .text(`${r.value}${suf}`);
      }
    });
  }, [rows, maxVal, primaryLabel, compareLabel, leftMargin]);

  return <svg ref={svgRef} data-testid={testId} role="img" aria-label={ariaLabel} />;
}

// ---------------------------------------------------------------------------
// D3 Dumbbell Chart for Executives vs. Middle Managers vs. Employees (Blind Spot)
// ---------------------------------------------------------------------------
function D3ManagementBlindSpotChart({ lang }: { lang: Language }) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const items = expandedData.byManagementLevel;

  useEffect(() => {
    const el = svgRef.current;
    if (!el || !items.length) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();

    const width = 760;
    const rowH = 34;
    const margin = { top: 30, right: 82, bottom: 26, left: 235 };
    const innerH = items.length * rowH;
    const height = margin.top + innerH + margin.bottom;
    const innerW = width - margin.left - margin.right;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('font-family', FONT_STACK);

    // Legend
    const leg = svg.append('g').attr('transform', `translate(${margin.left}, 14)`);
    leg.append('circle').attr('cx', 5).attr('cy', 0).attr('r', 5).attr('fill', '#B23844');
    leg.append('text').attr('x', 15).attr('y', 3).attr('fill', '#173044').attr('font-size', '11px').attr('font-weight', '700').text(t(lang, 'Regular Employees', 'Autres employés'));

    leg.append('circle').attr('cx', 155).attr('cy', 0).attr('r', 4.5).attr('fill', '#5584b5');
    leg.append('text').attr('x', 165).attr('y', 3).attr('fill', '#486174').attr('font-size', '11px').attr('font-weight', '600').text(t(lang, 'Middle Managers', 'Gestionnaires intermédiaires'));

    leg.append('circle').attr('cx', 330).attr('cy', 0).attr('r', 5.5).attr('fill', '#083c6b');
    leg.append('text').attr('x', 340).attr('y', 3).attr('fill', '#083c6b').attr('font-size', '11px').attr('font-weight', '700').text(t(lang, 'Executives (EX)', 'Cadres supérieurs (EX)'));

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const x = d3.scaleLinear().domain([30, 95]).range([0, innerW]);
    const y = d3.scaleBand<string>().domain(items.map((d) => d.code)).range([0, innerH]).padding(0.2);

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x).ticks(6).tickSize(-innerH).tickFormat((d) => `${d}%`))
      .call((ax) => ax.select('.domain').attr('stroke', '#b9cad8'))
      .call((ax) => ax.selectAll('.tick line').attr('stroke', '#e3edf5'))
      .call((ax) => ax.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px'));

    items.forEach((d) => {
      const cy = (y(d.code) ?? 0) + y.bandwidth() / 2;
      const lbl = lang === 'fr' ? d.labelFr : d.labelEn;

      g.append('text')
        .attr('x', -10)
        .attr('y', cy)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('fill', '#173044')
        .attr('font-size', '11px')
        .attr('font-weight', d.gapPP >= 10 ? '700' : '500')
        .text(lbl.length > 36 ? `${lbl.slice(0, 35)}…` : lbl)
        .append('title')
        .text(`${lbl} (${d.code})`);

      // Connecting bar between Employee and Executive
      const x1 = x(Math.min(d.employeePct, d.execPct));
      const x2 = x(Math.max(d.employeePct, d.execPct));
      g.append('line')
        .attr('x1', x1)
        .attr('x2', x2)
        .attr('y1', cy)
        .attr('y2', cy)
        .attr('stroke', d.gapPP >= 10 ? '#d89aa1' : '#b9cad8')
        .attr('stroke-width', 4)
        .attr('stroke-linecap', 'round');

      if (d.managerPct !== null) {
        g.append('circle')
          .attr('cx', x(d.managerPct))
          .attr('cy', cy)
          .attr('r', 4.5)
          .attr('fill', '#5584b5')
          .attr('stroke', '#ffffff')
          .attr('stroke-width', 1.2)
          .append('title')
          .text(`${t(lang, 'Middle Managers', 'Gestionnaires')}: ${d.managerPct}% (n=${d.managerN.toLocaleString()})`);
      }

      g.append('circle')
        .attr('cx', x(d.employeePct))
        .attr('cy', cy)
        .attr('r', 5.5)
        .attr('fill', '#B23844')
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.5)
        .append('title')
        .text(`${t(lang, 'Employees', 'Employés')}: ${d.employeePct}% (n=${d.employeeN.toLocaleString()})`);

      g.append('circle')
        .attr('cx', x(d.execPct))
        .attr('cy', cy)
        .attr('r', 6)
        .attr('fill', '#083c6b')
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.5)
        .append('title')
        .text(`${t(lang, 'Executives', 'Cadres EX')}: ${d.execPct}% (n=${d.execN.toLocaleString()})`);

      g.append('text')
        .attr('x', innerW + 8)
        .attr('y', cy)
        .attr('dy', '0.35em')
        .attr('fill', d.gapPP >= 10 ? '#9c3442' : '#083c6b')
        .attr('font-size', '11px')
        .attr('font-weight', '700')
        .style('font-variant-numeric', 'tabular-nums')
        .text(`+${d.gapPP} pts`);
    });
  }, [items, lang]);

  return (
    <svg
      ref={svgRef}
      data-testid="d3-management-blindspot-svg"
      role="img"
      aria-label={t(
        lang,
        'Executives versus employees workplace perception gap across 9 indicators',
        'Écart de perception entre cadres supérieurs et employés sur 9 indicateurs'
      )}
    />
  );
}

// ---------------------------------------------------------------------------
// D3 Multi-Line Chart for 2019–2024 Workplace Well-Being Trends
// ---------------------------------------------------------------------------
function D3WellbeingTrendChart({ lang }: { lang: Language }) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const metrics = useMemo(() => getWellbeingKeyMetrics().slice(0, 6), []);

  useEffect(() => {
    const el = svgRef.current;
    if (!el || !metrics.length) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();

    const width = 760;
    const height = 265;
    const margin = { top: 20, right: 210, bottom: 32, left: 46 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('font-family', FONT_STACK);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const years = [2019, 2020, 2022, 2024];
    const x = d3.scalePoint<number>().domain(years).range([14, innerW - 14]);
    const y = d3.scaleLinear().domain([25, 92]).range([innerH, 0]);

    g.append('g')
      .call(d3.axisLeft(y).ticks(5).tickSize(-innerW).tickFormat((d) => `${d}%`))
      .call((ax) => ax.select('.domain').remove())
      .call((ax) => ax.selectAll('.tick line').attr('stroke', '#e3edf5'))
      .call((ax) => ax.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px'));

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x).tickFormat((d) => String(d)))
      .call((ax) => ax.select('.domain').attr('stroke', '#b9cad8'))
      .call((ax) => ax.selectAll('text').attr('fill', '#173044').attr('font-size', '11px').attr('font-weight', '700'));

    const colors: Record<string, string> = {
      Q81: '#B23844',
      Q77: '#7f232e',
      Q53: '#083c6b',
      Q78: '#2D6099',
      Q76: '#5584b5',
      Q88: '#486174',
    };

    const lineGen = d3
      .line<{ yr: number; val: number }>()
      .x((d) => x(d.yr) ?? 0)
      .y((d) => y(d.val));

    // Avoid label collision on the right edge
    const placedY: number[] = [];

    metrics.forEach((m) => {
      const pts: Array<{ yr: number; val: number }> = [];
      if (m.y2019 !== null) pts.push({ yr: 2019, val: m.y2019 });
      if (m.y2020 !== null) pts.push({ yr: 2020, val: m.y2020 });
      if (m.y2022 !== null) pts.push({ yr: 2022, val: m.y2022 });
      if (m.y2024 !== null) pts.push({ yr: 2024, val: m.y2024 });
      if (pts.length < 2) return;

      const stroke = colors[m.code] || '#2D6099';
      const isAlert = m.code === 'Q81' || m.code === 'Q77';

      g.append('path')
        .datum(pts)
        .attr('fill', 'none')
        .attr('stroke', stroke)
        .attr('stroke-width', isAlert ? 2.8 : 1.9)
        .attr('stroke-dasharray', m.code === 'Q76' ? '5,3' : 'none')
        .attr('d', lineGen);

      pts.forEach((p) => {
        g.append('circle')
          .attr('cx', x(p.yr) ?? 0)
          .attr('cy', y(p.val))
          .attr('r', isAlert ? 4 : 3.2)
          .attr('fill', stroke)
          .attr('stroke', '#ffffff')
          .attr('stroke-width', 1.2)
          .append('title')
          .text(`${lang === 'fr' ? m.labelFr : m.labelEn} (${p.yr}): ${p.val}%`);
      });

      const last = pts[pts.length - 1];
      let ly = y(last.val);
      for (const prev of placedY) {
        if (Math.abs(ly - prev) < 15) ly = prev + 15;
      }
      placedY.push(ly);

      const shortLbl = lang === 'fr' ? m.labelFr : m.labelEn;
      g.append('text')
        .attr('x', innerW + 8)
        .attr('y', ly)
        .attr('dy', '0.35em')
        .attr('fill', stroke)
        .attr('font-size', '10.5px')
        .attr('font-weight', isAlert ? '700' : '600')
        .text(`${last.val}% · ${shortLbl.length > 26 ? `${shortLbl.slice(0, 25)}…` : shortLbl}`);
    });
  }, [metrics, lang]);

  return (
    <svg
      ref={svgRef}
      data-testid="d3-wellbeing-trend-svg"
      role="img"
      aria-label={t(
        lang,
        'Federal workplace well-being trends from 2019 to 2024',
        'Tendances du bien-être au travail fédéral de 2019 à 2024'
      )}
    />
  );
}

// ---------------------------------------------------------------------------
// D3 Stacked Area / Bar Chart for Workforce Tenure (2010–2026)
// ---------------------------------------------------------------------------
function D3TenureTrendChart({ lang }: { lang: Language }) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const series = expandedData.workforceTenureHistory;

  useEffect(() => {
    const el = svgRef.current;
    if (!el || !series.length) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();

    const width = 760;
    const height = 240;
    const margin = { top: 28, right: 20, bottom: 32, left: 56 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('font-family', FONT_STACK);

    // Legend
    const leg = svg.append('g').attr('transform', `translate(${margin.left}, 14)`);
    leg.append('rect').attr('x', 0).attr('y', -6).attr('width', 11).attr('height', 10).attr('rx', 2).attr('fill', '#2D6099');
    leg.append('text').attr('x', 15).attr('y', 3).attr('fill', '#173044').attr('font-size', '11px').attr('font-weight', '700').text(t(lang, 'Permanent (Indeterminate)', 'Permanent (Indéterminé)'));

    leg.append('rect').attr('x', 195).attr('y', -6).attr('width', 11).attr('height', 10).attr('rx', 2).attr('fill', '#B23844');
    leg.append('text').attr('x', 210).attr('y', 3).attr('fill', '#9c3442').attr('font-size', '11px').attr('font-weight', '700').text(t(lang, 'Temporary Term', 'Temporaire (Durée déterminée)'));

    leg.append('rect').attr('x', 395).attr('y', -6).attr('width', 11).attr('height', 10).attr('rx', 2).attr('fill', '#8db1d6');
    leg.append('text').attr('x', 410).attr('y', 3).attr('fill', '#486174').attr('font-size', '11px').attr('font-weight', '600').text(t(lang, 'Casual & Students', 'Occasionnels et étudiants'));

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const x = d3.scaleBand<string>().domain(series.map((d) => String(d.year))).range([0, innerW]).padding(0.22);
    const maxTotal = Math.max(...series.map((d) => d.total)) * 1.1;
    const y = d3.scaleLinear().domain([0, maxTotal]).nice().range([innerH, 0]);

    g.append('g')
      .call(d3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat((d) => `${Math.round(Number(d) / 1000)}k`))
      .call((ax) => ax.select('.domain').remove())
      .call((ax) => ax.selectAll('.tick line').attr('stroke', '#e3edf5'))
      .call((ax) => ax.selectAll('text').attr('fill', '#486174').attr('font-size', '10px'));

    series.forEach((d) => {
      const bx = x(String(d.year)) ?? 0;
      const bw = x.bandwidth();
      const yInd = y(d.indeterminate);
      const yTerm = y(d.indeterminate + d.term);
      const yAll = y(d.indeterminate + d.term + d.casual + d.student);

      g.append('rect')
        .attr('x', bx)
        .attr('y', yInd)
        .attr('width', bw)
        .attr('height', Math.max(0, innerH - yInd))
        .attr('fill', '#2D6099')
        .append('title')
        .text(`${d.year}: ${d.indeterminate.toLocaleString()} permanent, ${d.term.toLocaleString()} term, ${(d.casual + d.student).toLocaleString()} casual/student`);

      g.append('rect')
        .attr('x', bx)
        .attr('y', yTerm)
        .attr('width', bw)
        .attr('height', Math.max(0, yInd - yTerm))
        .attr('fill', '#B23844')
        .append('title')
        .text(`${d.year} Term: ${d.term.toLocaleString()} (${((d.term / d.total) * 100).toFixed(1)}%)`);

      g.append('rect')
        .attr('x', bx)
        .attr('y', yAll)
        .attr('width', bw)
        .attr('height', Math.max(0, yTerm - yAll))
        .attr('fill', '#8db1d6');

      if (d.year % 2 === 0 || d.year === 2025) {
        g.append('text')
          .attr('x', bx + bw / 2)
          .attr('y', innerH + 16)
          .attr('text-anchor', 'middle')
          .attr('fill', '#173044')
          .attr('font-size', '10px')
          .attr('font-weight', d.year === 2026 ? '700' : '500')
          .text(String(d.year));
      }
    });
  }, [series, lang]);

  return (
    <svg
      ref={svgRef}
      data-testid="d3-tenure-trend-svg"
      role="img"
      aria-label={t(
        lang,
        'Federal public service workforce by permanent, term, and casual tenure from 2010 to 2026',
        'Effectif de la fonction publique fédérale par durée d’emploi de 2010 à 2026'
      )}
    />
  );
}

// ---------------------------------------------------------------------------
// Main Component: Everyday Topics Explorer (All 7 Priority Evidence Areas)
// ---------------------------------------------------------------------------
export function EverydayTopicsExplorer({ snapshot, lang }: EverydayTopicsExplorerProps) {
  const [activeTopic, setActiveTopic] = useState<EverydayTopicId>('wellbeing');
  const [snpsDim, setSnpsDim] = useState<'vmsub' | 'indsub' | 'disability' | 'orient' | 'ident'>('vmsub');
  const [occMetric, setOccMetric] = useState<'disc' | 'har'>('disc');

  const { workLocation, shiftWork } = useMemo(() => getWorkLocationAndShiftSplit(), []);
  const promotionBarriers = useMemo(() => getTopPromotionBarriers(lang), [lang]);
  const ncrInfo = useMemo(() => getNcrConcentration(), []);
  const surveyVsFormal = useMemo(() => getSurveyVsFormalReality(snapshot, lang), [snapshot, lang]);

  const latestTenure = expandedData.workforceTenureHistory.at(-1);
  const peakTermYear = useMemo(
    () => [...expandedData.workforceTenureHistory].sort((a, b) => b.term - a.term)[0],
    []
  );
  const latestExec = expandedData.executivePopulationTrend.at(-1);
  const firstExec = expandedData.executivePopulationTrend[0];

  return (
    <section
      id="everyday-topics-explorer"
      aria-label={t(lang, 'Explore every federal topic in plain language', 'Explorer chaque sujet fédéral en langage clair')}
      className="gc-card p-4 sm:p-5 space-y-4"
    >
      {/* Header */}
      <div className="space-y-1">
        <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#0a5795]">
          {t(
            lang,
            '6 · Deep Evidence Across All 7 Priority Areas',
            '6 · Données approfondies sur les 7 domaines prioritaires'
          )}
        </div>
        <h3 className="text-base sm:text-lg font-bold text-[#173044]">
          {t(
            lang,
            'Explore Everyday Workplace Topics (Beyond Headline Averages)',
            'Explorer les réalités quotidiennes au travail (au-delà des moyennes)'
          )}
        </h3>
        <p className="text-xs text-[#486174] max-w-3xl leading-relaxed">
          {t(
            lang,
            'Pick one everyday topic below. Every chart pulls directly from verified Government of Canada datasets in the GC Equity archive — mental health, shift work, why staff skip promotions, acting & non-advertised hiring, job security, official languages, and what federal privacy rules hide.',
            'Choisissez un thème du quotidien ci-dessous. Chaque graphique provient directement des jeux de données officiels vérifiés d’Équité-GC — santé mentale, quarts de travail, freins aux promotions, intérims et postes non annoncés, précarité, langues officielles et données supprimées.'
          )}
        </p>
      </div>

      {/* 6 Everyday Topic Switcher Buttons */}
      <div
        role="tablist"
        aria-label={t(lang, 'Everyday workplace topics', 'Thèmes du quotidien au travail')}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
      >
        {TOPIC_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTopic === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTopic(tab.id)}
              className={`flex items-start gap-2.5 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2D6099] text-white border-[#2D6099]'
                  : 'bg-[#f7fafd] text-[#173044] border-[#d3e1ed] hover:bg-[#eaf3fb] hover:border-[#2D6099]'
              }`}
            >
              <Icon
                className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-white' : 'text-[#0a5795]'}`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold leading-snug">
                  {lang === 'fr' ? tab.fr : tab.en}
                </div>
                <div
                  className={`text-[11px] leading-snug mt-0.5 ${
                    active ? 'text-[#eaf3fb]' : 'text-[#486174]'
                  }`}
                >
                  {lang === 'fr' ? tab.subFr : tab.subEn}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TOPIC 1: DAILY LIFE & MENTAL HEALTH (Priority 1)                      */}
      {/* ===================================================================== */}
      {activeTopic === 'wellbeing' && (
        <div className="space-y-5 pt-2">
          {/* 1A: 2019–2024 Well-being & Psychological Safety Trends */}
          <div className="border border-[#d3e1ed] rounded-lg p-3.5 sm:p-4 bg-white space-y-3">
            <div>
              <h4 className="text-sm font-bold text-[#173044]">
                {t(
                  lang,
                  'Workplace Well-Being & Psychological Safety Fell Sharply Since 2022 (2019–2024)',
                  'Le bien-être et la sécurité psychologique ont chuté depuis 2022 (2019–2024)'
                )}
              </h4>
              <p className="text-xs text-[#486174] mt-0.5">
                {t(
                  lang,
                  'What am I looking at? Share of ~186,000 federal employees giving positive answers on psychological health, mental health, respect, and accommodation comfort across four survey waves.',
                  'Que montre ce graphique ? Part des quelque 186 000 fonctionnaires donnant une réponse positive sur la santé psychologique, la santé mentale, le respect et les mesures d’adaptation sur quatre sondages.'
                )}
              </p>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[540px] sm:min-w-0">
                <D3WellbeingTrendChart lang={lang} />
              </div>
            </div>
            <div className="bg-[#fbf2f3] border-l-4 border-l-[#B23844] rounded-r-md px-3.5 py-2 text-xs text-[#173044] leading-relaxed">
              <span className="font-bold text-[#9c3442]">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
              {t(
                lang,
                'Psychologically healthy workplace scores dropped 9 points in just two years (68% in 2022 down to 59% in 2024). Only 35% of federal staff rate their mental health as very good or excellent (down from 39%), and satisfaction with how racism complaints are resolved remains stuck at 11%.',
                'La perception d’un milieu psychologiquement sain a chuté de 9 points en deux ans (de 68 % en 2022 à 59 % en 2024). Seuls 35 % des employés jugent leur santé mentale très bonne ou excellente (contre 39 %), et la satisfaction face au règlement des plaintes de racisme stagne à 11 %.'
              )}
            </div>
          </div>

          {/* 1B: The Leadership Blind Spot (Executives vs. Middle Managers vs. Staff) */}
          <div className="border border-[#d3e1ed] rounded-lg p-3.5 sm:p-4 bg-white space-y-3">
            <div>
              <h4 className="text-sm font-bold text-[#173044]">
                {t(
                  lang,
                  'The Leadership Blind Spot: Executives See a Healthier Workplace Than Staff Do',
                  'L’angle mort de la direction : les cadres voient un milieu plus sain que le personnel'
                )}
              </h4>
              <p className="text-xs text-[#486174] mt-0.5">
                {t(
                  lang,
                  'What am I looking at? Exact 2024 survey gap between Senior Executives (dark navy dot, n ≈ 5,600), Middle Managers (mid-blue dot, n ≈ 40,000), and Regular Employees (crimson dot, n ≈ 137,700) across 62 organizations.',
                  'Que montre ce graphique ? L’écart réel en 2024 entre cadres supérieurs (bleu foncé, n ≈ 5 600), gestionnaires intermédiaires (bleu moyen, n ≈ 40 000) et employés (rouge, n ≈ 137 700) dans 62 organismes.'
                )}
              </p>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[560px] sm:min-w-0">
                <D3ManagementBlindSpotChart lang={lang} />
              </div>
            </div>
            <div className="bg-[#eaf3fb] border-l-4 border-l-[#2D6099] rounded-r-md px-3.5 py-2 text-xs text-[#173044] leading-relaxed">
              <span className="font-bold">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
              {t(
                lang,
                'On every single workplace climate measure, executives score 7 to 14 percentage points higher than regular employees — widest on feeling safe speaking about racism (+14.1 pts) and believing the Call to Action worked (+13.0 pts).',
                'Sur chaque mesure du climat de travail, les cadres supérieurs donnent une note de 7 à 14 points supérieure à celle des employés — l’écart atteint +14,1 points sur l’aisance à parler de racisme et +13,0 points sur l’Appel à l’action.'
              )}
            </div>
          </div>

          {/* 1C: Everyday Work Conditions — Work Arrangement, Shift Work, Age & Org Size */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border border-[#d3e1ed] rounded-lg p-3.5 bg-white space-y-3">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'On-Site, Remote & Shift Workers (2024)', 'Sur place, télétravail et quarts de travail (2024)')}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'What am I looking at? Share of employees experiencing discrimination by work schedule and location.',
                    'Part des employés victimes de discrimination selon le lieu et l’horaire de travail.'
                  )}
                </p>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="font-semibold text-[#083c6b] uppercase text-[10px] tracking-wider">
                  {t(lang, 'By Work Schedule (Shift vs. Non-Shift)', 'Selon l’horaire (quarts de travail)')}
                </div>
                {shiftWork.map((row) => (
                  <div key={row.labelEn} className="space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="font-medium text-[#173044]">
                        {lang === 'fr' ? row.labelFr : row.labelEn}
                        <span className="text-[#486174] font-normal"> ({row.respondents?.toLocaleString()})</span>
                      </span>
                      <span className={`font-bold tabular-nums ${row.discriminationPct >= 13 ? 'text-[#9c3442]' : 'text-[#173044]'}`}>
                        {row.discriminationPct}%
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#f1f6f9] rounded overflow-hidden">
                      <div
                        className={`h-full rounded ${row.discriminationPct >= 13 ? 'bg-[#B23844]' : 'bg-[#2D6099]'}`}
                        style={{ width: `${Math.min(100, row.discriminationPct * 5)}%` }}
                      />
                    </div>
                  </div>
                ))}

                <div className="font-semibold text-[#083c6b] uppercase text-[10px] tracking-wider pt-2">
                  {t(lang, 'By Work Location (On-Site vs. Hybrid vs. Remote)', 'Selon le lieu de travail')}
                </div>
                {workLocation.map((row) => (
                  <div key={row.labelEn} className="space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="font-medium text-[#173044]">
                        {lang === 'fr'
                          ? row.labelFr.replace(' à un site du gouvernement du Canada', '')
                          : row.labelEn.replace(' at a Government of Canada location', '').replace(' (i.e. any combination of telework and on-site work)', '')}
                        <span className="text-[#486174] font-normal"> ({row.respondents?.toLocaleString()})</span>
                      </span>
                      <span className={`font-bold tabular-nums ${row.discriminationPct >= 12 ? 'text-[#9c3442]' : 'text-[#173044]'}`}>
                        {row.discriminationPct}%
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#f1f6f9] rounded overflow-hidden">
                      <div
                        className={`h-full rounded ${row.discriminationPct >= 12 ? 'bg-[#B23844]' : 'bg-[#2D6099]'}`}
                        style={{ width: `${Math.min(100, row.discriminationPct * 5)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="bg-[#f7fafd] border-l-4 border-l-[#B23844] rounded-r px-3 py-2 text-[11.5px] text-[#173044]">
                <span className="font-bold">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
                {t(
                  lang,
                  'Shift workers (15%) and full-time on-site staff (13%) face notably more workplace discrimination than hybrid employees (8%).',
                  'Les travailleurs par quarts (15 %) et sur place à temps plein (13 %) vivent nettement plus de discrimination que le personnel hybride (8 %).'
                )}
              </div>
            </div>

            {/* 1D: By Age Group & Organization Size */}
            <div className="border border-[#d3e1ed] rounded-lg p-3.5 bg-white space-y-3">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Harassment & Discrimination by Age Group (2024)', 'Harcèlement et discrimination selon l’âge (2024)')}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'What am I looking at? How workplace harassment and discrimination shift across career stages.',
                    'Évolution du harcèlement et de la discrimination selon la tranche d’âge.'
                  )}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#d3e1ed] text-[#486174]">
                      <th className="py-1.5 text-left font-semibold">{t(lang, 'Age Group', 'Âge')}</th>
                      <th className="py-1.5 text-right font-semibold">{t(lang, 'Harassment', 'Harcèlement')}</th>
                      <th className="py-1.5 text-right font-semibold">{t(lang, 'Discrimination', 'Discrimination')}</th>
                      <th className="py-1.5 text-right font-semibold">{t(lang, 'Respondents', 'Répondants')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f7]">
                    {expandedData.byAgeGroup.map((a) => (
                      <tr key={a.code}>
                        <td className="py-1.5 font-medium text-[#173044]">{lang === 'fr' ? a.labelFr : a.labelEn}</td>
                        <td className={`py-1.5 text-right font-bold tabular-nums ${(a.harassmentPct ?? 0) >= 13 ? 'text-[#9c3442]' : 'text-[#173044]'}`}>
                          {a.harassmentPct ?? '—'}%
                        </td>
                        <td className={`py-1.5 text-right font-bold tabular-nums ${(a.discriminationPct ?? 0) >= 11 ? 'text-[#9c3442]' : 'text-[#173044]'}`}>
                          {a.discriminationPct ?? '—'}%
                        </td>
                        <td className="py-1.5 text-right text-[#486174] tabular-nums">{a.respondents?.toLocaleString() ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="bg-[#f7fafd] border-l-4 border-l-[#2D6099] rounded-r px-3 py-2 text-[11.5px] text-[#173044]">
                <span className="font-bold">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
                {t(
                  lang,
                  'Mid-career staff ages 35–59 report the steepest harassment (13%) and discrimination (10–11%), roughly double the rate of staff under 25 (7% harassment, 5% discrimination).',
                  'Les employés en mi-carrière (35 à 59 ans) déclarent le plus haut taux de harcèlement (13 %) et de discrimination (10–11 %), près du double des moins de 25 ans.'
                )}
              </div>
            </div>
          </div>

          {/* 1E: Occupation Group Hotspots */}
          <div className="border border-[#d3e1ed] rounded-lg p-3.5 sm:p-4 bg-white space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Highest-Barrier Federal Job Classifications (Occupations, 2024)', 'Groupes professionnels fédéraux les plus touchés (2024)')}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'What am I looking at? Published occupational groups (200+ respondents) with the highest reported discrimination or harassment. Note: 83 smaller occupation cells (17.1%) are hidden by federal privacy rules.',
                    'Groupes professionnels publiés (200+ répondants) présentant les taux les plus élevés. À noter : 83 cellules (17,1 %) sont supprimées pour protéger la confidentialité.'
                  )}
                </p>
              </div>
              <div className="inline-flex p-1 bg-[#eaf3fb] border border-[#b9cad8] rounded-md shrink-0">
                <button
                  type="button"
                  onClick={() => setOccMetric('disc')}
                  aria-pressed={occMetric === 'disc'}
                  className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${
                    occMetric === 'disc' ? 'bg-[#2D6099] text-white' : 'text-[#2d4d65]'
                  }`}
                >
                  {t(lang, 'Discrimination', 'Discrimination')}
                </button>
                <button
                  type="button"
                  onClick={() => setOccMetric('har')}
                  aria-pressed={occMetric === 'har'}
                  className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${
                    occMetric === 'har' ? 'bg-[#2D6099] text-white' : 'text-[#2d4d65]'
                  }`}
                >
                  {t(lang, 'Harassment', 'Harcèlement')}
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[520px] sm:min-w-0">
                <D3PlainHorizontalBars
                  testId="d3-occupations-svg"
                  leftMargin={140}
                  ariaLabel={t(lang, 'Top federal occupational groups by barrier rate', 'Principaux groupes professionnels selon les obstacles')}
                  rows={(occMetric === 'disc'
                    ? expandedData.topOccupationsByDiscrimination
                    : expandedData.topOccupationsByHarassment
                  )
                    .slice(0, 12)
                    .map((o) => ({
                      id: o.code,
                      label: `${o.code} (n=${o.respondents?.toLocaleString() ?? '—'})`,
                      value: (occMetric === 'disc' ? o.discriminationPct : o.harassmentPct) ?? 0,
                      highlight: ((occMetric === 'disc' ? o.discriminationPct : o.harassmentPct) ?? 0) >= (occMetric === 'disc' ? 14 : 18),
                    }))}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TOPIC 2: WHY PEOPLE SKIP PROMOTIONS & HIRING GROUNDS (Priority 2)     */}
      {/* ===================================================================== */}
      {activeTopic === 'hiring_barriers' && (
        <div className="space-y-5 pt-2">
          {/* 2A: Why Employees Did NOT Apply for a Promotion (SNPS 2025) */}
          <div className="border border-[#d3e1ed] rounded-lg p-3.5 sm:p-4 bg-white space-y-3">
            <div>
              <h4 className="text-sm font-bold text-[#173044]">
                {t(
                  lang,
                  'Why Qualified Employees Don’t Even Apply for Promotions (2025 Hiring Survey)',
                  'Pourquoi des employés qualifiés ne postulent même pas aux promotions (SDIP 2025)'
                )}
              </h4>
              <p className="text-xs text-[#486174] mt-0.5">
                {t(
                  lang,
                  'What am I looking at? Top systemic reasons federal employees skipped promotion competitions in 2025 — comparing Persons with Disabilities (crimson) against coworkers without disabilities (light blue).',
                  'Principales raisons systémiques pour lesquelles des fonctionnaires ont évité les concours de promotion en 2025 — Personnes en situation de handicap (rouge) c. collègues sans handicap (bleu clair).'
                )}
              </p>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[560px] sm:min-w-0">
                <D3PlainHorizontalBars
                  testId="d3-why-not-apply-svg"
                  leftMargin={245}
                  primaryLabel={t(lang, 'Persons with Disabilities', 'Personnes en situation de handicap')}
                  compareLabel={t(lang, 'Employees without Disabilities', 'Employés sans handicap')}
                  ariaLabel={t(lang, 'Reasons employees did not apply for a promotion', 'Raisons de non-participation aux promotions')}
                  rows={promotionBarriers.map((r) => ({
                    id: r.code,
                    label: r.label,
                    value: r.pwdPct,
                    compareValue: r.nonPwdPct,
                    highlight: r.gapPP >= 3,
                    subNote: r.fullLabel,
                  }))}
                />
              </div>
            </div>
            <div className="bg-[#fbf2f3] border-l-4 border-l-[#B23844] rounded-r-md px-3.5 py-2 text-xs text-[#173044] leading-relaxed">
              <span className="font-bold text-[#9c3442]">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
              {t(
                lang,
                'Hidden attrition happens BEFORE anyone applies. Persons with disabilities are much more likely to opt out because applications are burdensome (21.9% vs. 14.6%), processes drag on (18.5% vs. 12.9%), they fear losing workplace accommodations in a new role, or they believe jobs are pre-selected.',
                'L’exclusion commence AVANT même la candidature. Les personnes en situation de handicap renoncent bien plus souvent en raison de la lourdeur du processus (21,9 % c. 14,6 %), des délais (18,5 % c. 12,9 %) ou de la crainte de perdre leurs mesures d’adaptation.'
              )}
            </div>
          </div>

          {/* 2B: Reported Prohibited Grounds of Staffing Discrimination + Religion */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border border-[#d3e1ed] rounded-lg p-3.5 bg-white space-y-3">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Reported Grounds of Hiring Discrimination (2025)', 'Motifs déclarés de discrimination en dotation (2025)')}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'What am I looking at? Among staff who experienced hiring bias across 37 reporting organizations (n = 11,285), which Human Rights Act grounds they cited most.',
                    'Parmi le personnel ayant vécu des biais en dotation dans 37 organismes (n = 11 285), les motifs de la Loi canadienne sur les droits de la personne les plus cités.'
                  )}
                </p>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[440px] sm:min-w-0">
                  <D3PlainHorizontalBars
                    testId="d3-staffing-grounds-svg"
                    leftMargin={175}
                    ariaLabel={t(lang, 'Prohibited grounds of staffing discrimination', 'Motifs de discrimination en dotation')}
                    rows={expandedData.snpsReportedGrounds
                      .filter((g) => g.code !== 'STA_14B_99')
                      .slice(0, 10)
                      .map((g) => ({
                        id: g.code,
                        label: lang === 'fr' ? g.groundFr : g.groundEn,
                        value: g.pct,
                        highlight: g.pct >= 20,
                      }))}
                  />
                </div>
              </div>
            </div>

            <div className="border border-[#d3e1ed] rounded-lg p-3.5 bg-white space-y-3">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Hiring Bias by Religious & Spiritual Identity (2023 SNPS)', 'Biais en dotation selon la religion ou spiritualité (SDIP 2023)')}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'What am I looking at? Share of employees who reported experiencing biases or barriers that disadvantaged them in a hiring process.',
                    'Part des employés déclarant avoir vécu des préjugés ou obstacles lors d’un processus de dotation.'
                  )}
                </p>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[440px] sm:min-w-0">
                  <D3PlainHorizontalBars
                    testId="d3-religion-snps-svg"
                    leftMargin={185}
                    ariaLabel={t(lang, 'Hiring barriers by religion', 'Obstacles en dotation selon la religion')}
                    rows={expandedData.snpsByReligion.map((r) => ({
                      id: r.labelEn,
                      label: lang === 'fr' ? r.labelFr : r.labelEn,
                      value: r.greatOrModPct,
                      highlight: r.greatOrModPct >= 22,
                      subNote: `n=${r.respondents.toLocaleString()}`,
                    }))}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 2C: SNPS 2025 5-Dimension Subgroup Explorer */}
          <div className="border border-[#d3e1ed] rounded-lg p-3.5 sm:p-4 bg-white space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Hiring Bias Inside Specific Communities (2025 SNPS)', 'Préjugés en dotation selon les communautés précises (SDIP 2025)')}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'What am I looking at? Broad equity categories hide sharp differences between subgroups. Pick any identity dimension below to see who faces the steepest hiring barriers.',
                    'Les grandes catégories masquent de forts écarts entre sous-groupes. Choisissez une dimension ci-dessous.'
                  )}
                </p>
              </div>
              <div className="inline-flex flex-wrap gap-1 p-1 bg-[#eaf3fb] border border-[#b9cad8] rounded-md">
                {(
                  [
                    { id: 'vmsub', en: 'Racialized Subgroups', fr: 'Groupes racisés' },
                    { id: 'indsub', en: 'Indigenous', fr: 'Autochtones' },
                    { id: 'disability', en: 'Disability Types', fr: 'Types de handicap' },
                    { id: 'orient', en: 'Sexual Orientation', fr: 'Orientation' },
                    { id: 'ident', en: 'Gender Identity', fr: 'Identité de genre' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSnpsDim(d.id)}
                    aria-pressed={snpsDim === d.id}
                    className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                      snpsDim === d.id ? 'bg-[#2D6099] text-white' : 'text-[#2d4d65]'
                    }`}
                  >
                    {lang === 'fr' ? d.fr : d.en}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[540px] sm:min-w-0">
                <D3PlainHorizontalBars
                  testId="d3-snps-subgroups-svg"
                  leftMargin={220}
                  ariaLabel={t(lang, 'Hiring bias across detailed subgroups', 'Préjugés en dotation par sous-groupe')}
                  rows={(expandedData.snpsSubgroups[snpsDim] || [])
                    .filter((g) => g.sta14a !== null)
                    .slice(0, 12)
                    .map((g) => ({
                      id: g.en,
                      label: lang === 'fr' ? g.fr : g.en,
                      value: g.sta14a ?? 0,
                      highlight: (g.sta14a ?? 0) >= 20,
                      subNote: `Fair selection: ${g.sta01e ?? '—'}%, n=${g.respondents.toLocaleString()}`,
                    }))}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TOPIC 3: ACTUAL HIRING, ACTING & DEPARTURES (Priority 3)              */}
      {/* ===================================================================== */}
      {activeTopic === 'staffing_outcomes' && (
        <div className="space-y-5 pt-2">
          {/* 3A: Non-Advertised vs. Advertised Appointments across 13 Groups */}
          <div className="border border-[#d3e1ed] rounded-lg p-3.5 sm:p-4 bg-white space-y-3">
            <div>
              <h4 className="text-sm font-bold text-[#173044]">
                {t(
                  lang,
                  'Open Job Competitions vs. Non-Advertised Manager Picks (2022–23 PSC Data)',
                  'Concours ouverts c. nominations non annoncées par les gestionnaires (CFP 2022–2023)'
                )}
              </h4>
              <p className="text-xs text-[#486174] mt-0.5">
                {t(
                  lang,
                  'What am I looking at? Real administrative hiring records from the Public Service Commission comparing each group’s share of non-advertised (manager-selected) appointments against advertised (open competition) appointments.',
                  'Données administratives réelles de la Commission de la fonction publique comparant la part de chaque groupe dans les nominations non annoncées (choix du gestionnaire) par rapport aux concours annoncés.'
                )}
              </p>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[560px] sm:min-w-0">
                <D3PlainHorizontalBars
                  testId="d3-nonadv-vs-adv-svg"
                  leftMargin={225}
                  primaryLabel={t(lang, 'Non-Advertised Appointments (%)', 'Nominations non annoncées (%)')}
                  compareLabel={t(lang, 'Advertised Open Competitions (%)', 'Concours annoncés (%)')}
                  ariaLabel={t(lang, 'Non-advertised versus advertised appointments by equity group', 'Nominations non annoncées c. annoncées')}
                  rows={expandedData.appointmentsByType
                    .filter((g) => g.latestNonAdvPct !== null && g.latestAdvPct !== null)
                    .slice(0, 10)
                    .map((g) => ({
                      id: g.id,
                      label: lang === 'fr' ? g.labelFr : g.labelEn,
                      value: g.latestNonAdvPct ?? 0,
                      compareValue: g.latestAdvPct ?? 0,
                      highlight: (g.latestGapPP ?? 0) <= -0.5,
                    }))}
                />
              </div>
            </div>
            <div className="bg-[#fbf2f3] border-l-4 border-l-[#B23844] rounded-r-md px-3.5 py-2 text-xs text-[#173044] leading-relaxed">
              <span className="font-bold text-[#9c3442]">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
              {t(
                lang,
                'Racialized employees win 26.8% of open advertised competitions, yet drop to 23.8% of non-advertised manager-selected appointments (−3.0 pts). The exact same drop shows up for Black (6.2% → 5.3%), South Asian (4.4% → 3.9%), and Chinese (3.5% → 3.0%) candidates.',
                'Les employés racisés obtiennent 26,8 % des postes par concours annoncé, mais seulement 23,8 % par nomination non annoncée (−3,0 points). Le même recul touche les candidats noirs (6,2 % → 5,3 %), sud-asiatiques et chinois.'
              )}
            </div>
          </div>

          {/* 3B: Acting Appointments & Departures vs. Workforce Share */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border border-[#d3e1ed] rounded-lg p-3.5 bg-white space-y-3">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Who Gets Acting Roles? (2022–23 PSC Records)', 'Qui obtient les postes intérimaires ? (CFP 2022–2023)')}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Acting roles are a major stepping stone to promotions. Comparing each group’s share of acting appointments to their workforce share.',
                    'Les affectations intérimaires mènent aux promotions. Comparaison entre part des intérims et part de l’effectif.'
                  )}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#d3e1ed] text-[#486174]">
                      <th className="py-1.5 text-left font-semibold">{t(lang, 'Group', 'Groupe')}</th>
                      <th className="py-1.5 text-right font-semibold">{t(lang, 'Acting Share', 'Part intérims')}</th>
                      <th className="py-1.5 text-right font-semibold">{t(lang, 'Workforce Share', 'Part effectif')}</th>
                      <th className="py-1.5 text-right font-semibold">{t(lang, 'Gap', 'Écart')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f7]">
                    {expandedData.actingAppointments.map((g) => {
                      const last = g.series.at(-1);
                      const diff =
                        last?.actingPct != null && last?.workforcePct != null
                          ? Number((last.actingPct - last.workforcePct).toFixed(1))
                          : null;
                      return (
                        <tr key={g.id}>
                          <td className="py-1.5 font-medium text-[#173044]">{lang === 'fr' ? g.labelFr : g.labelEn}</td>
                          <td className="py-1.5 text-right font-bold tabular-nums text-[#173044]">{last?.actingPct ?? '—'}%</td>
                          <td className="py-1.5 text-right tabular-nums text-[#486174]">{last?.workforcePct ?? '—'}%</td>
                          <td
                            className={`py-1.5 text-right font-bold tabular-nums ${
                              (diff ?? 0) < 0 ? 'text-[#9c3442]' : 'text-[#083c6b]'
                            }`}
                          >
                            {diff !== null ? `${diff > 0 ? '+' : ''}${diff} pts` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="border border-[#d3e1ed] rounded-lg p-3.5 bg-white space-y-3">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Who Is Leaving? Separation Trends (PSC Study)', 'Qui quitte ? Tendances des départs (Étude CFP)')}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Share of all departures compared with share of total employees (PSC Spring 2024 EE Separation Study).',
                    'Part de l’ensemble des cessations d’emploi comparée à la part de l’effectif (Étude CFP 2024).'
                  )}
                </p>
              </div>
              <div className="space-y-3 pt-1">
                {expandedData.separationTrends.map((s) => {
                  const diff = Number((s.separationSharePct - s.workforceSharePct).toFixed(1));
                  return (
                    <div key={s.groupEn} className="p-2.5 bg-[#f7fafd] border border-[#d3e1ed] rounded-md space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-bold text-[#173044]">{lang === 'fr' ? s.groupFr : s.groupEn}</span>
                        <span className="font-bold tabular-nums text-[#083c6b]">
                          {s.separationSharePct}% {t(lang, 'of departures', 'des départs')}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#486174] tabular-nums">
                        {t(
                          lang,
                          `Workforce share: ${s.workforceSharePct}% (${diff > 0 ? '+' : ''}${diff} pts vs. representation)`,
                          `Part de l’effectif : ${s.workforceSharePct} % (${diff > 0 ? '+' : ''}${diff} pts)`
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TOPIC 4: JOB SECURITY, REGIONS & EXECUTIVE PIPELINE (Priorities 4 & 5)*/}
      {/* ===================================================================== */}
      {activeTopic === 'workforce_leadership' && (
        <div className="space-y-5 pt-2">
          {/* 4A: Workforce by Tenure 2010–2026 */}
          <div className="border border-[#d3e1ed] rounded-lg p-3.5 sm:p-4 bg-white space-y-3">
            <div>
              <h4 className="text-sm font-bold text-[#173044]">
                {t(
                  lang,
                  'Permanent vs. Temporary Federal Jobs Over 16 Years (2010–2026)',
                  'Emplois permanents c. temporaires sur 16 ans (2010–2026)'
                )}
              </h4>
              <p className="text-xs text-[#486174] mt-0.5">
                {t(
                  lang,
                  'What am I looking at? Every bar shows the total federal public service each March — split into Permanent (Indeterminate), Temporary Term, and Casual/Student positions.',
                  'Chaque barre montre l’effectif fédéral en mars — réparti en emplois permanents (durée indéterminée), temporaires (durée déterminée) et occasionnels/étudiants.'
                )}
              </p>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[540px] sm:min-w-0">
                <D3TenureTrendChart lang={lang} />
              </div>
            </div>
            <div className="bg-[#eaf3fb] border-l-4 border-l-[#2D6099] rounded-r-md px-3.5 py-2 text-xs text-[#173044] leading-relaxed">
              <span className="font-bold">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
              {t(
                lang,
                `The federal workforce stood at ${latestTenure?.total.toLocaleString() ?? '345,282'} in March 2026, with ${latestTenure?.term.toLocaleString() ?? '35,648'} temporary Term employees (down from a peak of ${peakTermYear?.term.toLocaleString() ?? '—'} in ${peakTermYear?.year ?? '—'}). Because Term contracts are the first cut during budget freezes, who holds Term jobs determines who gets hurt first.`,
                `La fonction publique comptait ${latestTenure?.total.toLocaleString('fr-CA') ?? '345 282'} employés en mars 2026, dont ${latestTenure?.term.toLocaleString('fr-CA') ?? '35 648'} employés temporaires (en baisse par rapport au sommet de ${peakTermYear?.term.toLocaleString('fr-CA') ?? '—'} en ${peakTermYear?.year ?? '—'}).`
              )}
            </div>
          </div>

          {/* 4B: Who Holds Precarious Term Jobs? + Geographic Concentration */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border border-[#d3e1ed] rounded-lg p-3.5 bg-white space-y-3">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Who Holds Temporary (Term) Jobs? (2024 TBS Data)', 'Qui occupe les postes temporaires (durée déterminée) ? (SCT 2024)')}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Share of each equity group’s workforce in temporary Term contracts (vs. Permanent Indeterminate).',
                    'Part de chaque groupe occupant un poste temporaire plutôt que permanent.'
                  )}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#d3e1ed] text-[#486174]">
                      <th className="py-1.5 text-left font-semibold">{t(lang, 'Group', 'Groupe')}</th>
                      <th className="py-1.5 text-right font-semibold">{t(lang, 'On Term %', 'Temporaire %')}</th>
                      <th className="py-1.5 text-right font-semibold">{t(lang, 'Share of All Terms', 'Part des temporaires')}</th>
                      <th className="py-1.5 text-right font-semibold">{t(lang, 'Share of Permanent', 'Part des permanents')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f7]">
                    {expandedData.tenureByEquityGroup.map((row) => (
                      <tr key={row.groupEn}>
                        <td className="py-1.5 font-medium text-[#173044]">{lang === 'fr' ? row.groupFr : row.groupEn}</td>
                        <td className={`py-1.5 text-right font-bold tabular-nums ${row.termPct >= 14 ? 'text-[#9c3442]' : 'text-[#173044]'}`}>
                          {row.termPct}%
                        </td>
                        <td className="py-1.5 text-right font-bold tabular-nums text-[#9c3442]">{row.termShareOfWorkforce}%</td>
                        <td className="py-1.5 text-right tabular-nums text-[#486174]">{row.indetShareOfWorkforce}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="bg-[#fbf2f3] border-l-4 border-l-[#B23844] rounded-r px-3 py-2 text-[11.5px] text-[#173044]">
                <span className="font-bold text-[#9c3442]">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
                {t(
                  lang,
                  'Racialized employees make up 32.1% of all temporary Term staff vs. 21.6% of Permanent staff — leaving them disproportionately exposed whenever Term contracts are not renewed.',
                  'Les employés racisés représentent 32,1 % des employés temporaires contre 21,6 % des employés permanents — ce qui les expose beaucoup plus lors des compressions.'
                )}
              </div>
            </div>

            <div className="border border-[#d3e1ed] rounded-lg p-3.5 bg-white space-y-3">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Where Federal Jobs Are Located & Executive Growth (2010–2026)', 'Répartition régionale et croissance des cadres EX (2010–2026)')}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    `National Capital Region holds ${ncrInfo.ncrPct}% (${ncrInfo.ncrCount.toLocaleString()}) of all ${ncrInfo.total.toLocaleString()} federal jobs. Core Public Service Executives grew from ${firstExec?.totalEx.toLocaleString()} (2010) to ${latestExec?.totalEx.toLocaleString()} (2026).`,
                    `La RCN regroupe ${ncrInfo.ncrPct} % (${ncrInfo.ncrCount.toLocaleString('fr-CA')}) des ${ncrInfo.total.toLocaleString('fr-CA')} emplois fédéraux. Les cadres EX sont passés de ${firstExec?.totalEx.toLocaleString('fr-CA')} (2010) à ${latestExec?.totalEx.toLocaleString('fr-CA')} (2026).`
                  )}
                </p>
              </div>
              <div className="space-y-1.5">
                {expandedData.workforceRegions.slice(0, 8).map((reg) => {
                  const share = ncrInfo.total > 0 ? Number(((reg.count / ncrInfo.total) * 100).toFixed(1)) : 0;
                  const isNcr = /National Capital/i.test(reg.regionEn);
                  return (
                    <div key={reg.regionEn} className="space-y-0.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className={`truncate ${isNcr ? 'font-bold text-[#083c6b]' : 'text-[#173044]'}`}>
                          {lang === 'fr' ? reg.regionFr : reg.regionEn}
                        </span>
                        <span className="font-bold tabular-nums text-[#173044] shrink-0">
                          {reg.count.toLocaleString()} ({share}%)
                        </span>
                      </div>
                      <div className="h-2 bg-[#f1f6f9] rounded overflow-hidden">
                        <div
                          className={`h-full rounded ${isNcr ? 'bg-[#083c6b]' : 'bg-[#5584b5]'}`}
                          style={{ width: `${Math.min(100, share * 2.1)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TOPIC 5: OFFICIAL LANGUAGES AT WORK (Priority 6)                      */}
      {/* ===================================================================== */}
      {activeTopic === 'official_languages' && (
        <div className="space-y-5 pt-2">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border border-[#d3e1ed] rounded-lg p-3.5 sm:p-4 bg-white space-y-3">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Bilingual Position Requirements Across Canada (2025 TBS)', 'Exigences de postes bilingues au Canada (SCT 2025)')}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'What am I looking at? Share of federal jobs in each province or region that legally require bilingualism (English and French).',
                    'Part des postes fédéraux exigeant légalement le bilinguisme (anglais et français) par région.'
                  )}
                </p>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[440px] sm:min-w-0">
                  <D3PlainHorizontalBars
                    testId="d3-bilingual-regions-svg"
                    leftMargin={180}
                    maxVal={100}
                    ariaLabel={t(lang, 'Percentage of bilingual positions by region', 'Pourcentage de postes bilingues par région')}
                    rows={expandedData.languageRequirementsByRegion.slice(0, 12).map((r) => ({
                      id: r.regionEn,
                      label: lang === 'fr' ? r.regionFr : r.regionEn,
                      value: r.bilingualPct,
                      highlight: r.bilingualPct >= 50,
                      subNote: `${r.bilingual.toLocaleString()} / ${r.total.toLocaleString()} jobs`,
                    }))}
                  />
                </div>
              </div>
            </div>

            <div className="border border-[#d3e1ed] rounded-lg p-3.5 sm:p-4 bg-white space-y-3">
              <div>
                <h4 className="text-sm font-bold text-[#173044]">
                  {t(lang, 'Freedom to Speak Your Official Language & Complaint Safety (2024)', 'Liberté d’utiliser sa langue officielle et sécurité des recours (2024)')}
                </h4>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'What am I looking at? Comparing staff in Bilingual vs. Unilingual jobs on feeling free to use their preferred official language in meetings and feeling safe filing a complaint.',
                    'Comparaison selon les exigences linguistiques du poste : liberté d’utiliser la langue de son choix en réunion et sécurité pour déposer un recours.'
                  )}
                </p>
              </div>
              <div className="space-y-2.5 pt-1">
                {expandedData.positionLanguageExperiences.map((row) => (
                  <div key={row.code} className="p-3 bg-[#f7fafd] border border-[#d3e1ed] rounded-md space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-[#173044]">{lang === 'fr' ? row.labelFr : row.labelEn}</span>
                      <span className="text-[11px] text-[#486174] tabular-nums">
                        n = {row.respondents?.toLocaleString() ?? '—'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <div className="text-[11px] text-[#486174]">{t(lang, 'Free to speak language in meetings', 'Libre de parler sa langue en réunion')}</div>
                        <div className={`text-sm font-bold tabular-nums ${row.meetingFreedomPct <= 84 ? 'text-[#9c3442]' : 'text-[#083c6b]'}`}>
                          {row.meetingFreedomPct}%
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#486174]">{t(lang, 'Safe to file formal complaint', 'Sécurité pour déposer un recours')}</div>
                        <div className={`text-sm font-bold tabular-nums ${(row.recourseSafePct ?? 100) <= 49 ? 'text-[#9c3442]' : 'text-[#173044]'}`}>
                          {row.recourseSafePct ?? '—'}%
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="bg-[#eaf3fb] border-l-4 border-l-[#2D6099] rounded-r px-3 py-2 text-xs text-[#173044]">
                <span className="font-bold">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
                {t(
                  lang,
                  'Bilingual requirements are concentrated heavily in the National Capital Region and Quebec, creating a major geographic and linguistic gatekeeper for senior promotions — and staff in bilingual roles are actually less likely (82%) than unilingual English staff (93%) to feel free speaking their chosen official language in meetings.',
                  'Les postes bilingues se concentrent surtout dans la RCN et au Québec, et les employés de postes bilingues se sentent moins libres (82 %) que ceux des postes unilingues anglais (93 %) d’utiliser la langue de leur choix en réunion.'
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TOPIC 6: SURVEY VS. RECORDS & DATA TRANSPARENCY (Priority 7)          */}
      {/* ===================================================================== */}
      {activeTopic === 'data_transparency' && (
        <div className="space-y-5 pt-2">
          {/* 6A: Employee Survey Experience vs. Formal Employer Records */}
          <div className="border border-[#d3e1ed] rounded-lg p-3.5 sm:p-4 bg-white space-y-3">
            <div>
              <h4 className="text-sm font-bold text-[#173044]">
                {t(
                  lang,
                  'What Employees Report in Surveys vs. What Employers Officially Record',
                  'Ce que vivent les employés dans les sondages c. les dossiers officiels des employeurs'
                )}
              </h4>
              <p className="text-xs text-[#486174]">
                {t(
                  lang,
                  'What am I looking at? Side-by-side comparison of estimated federal employees reporting discrimination in the anonymous 2024 survey against formal employer workplace incident records and indexed tribunal cases.',
                  'Comparaison entre le nombre estimé de fonctionnaires déclarant de la discrimination dans le sondage anonyme 2024 et les dossiers officiels d’incidents et de tribunaux.'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-[#fbf2f3] border border-[#d89aa1] rounded-lg p-3.5">
                <div className="text-[11px] font-bold uppercase text-[#9c3442]">
                  {t(lang, 'Anonymous Survey (2024 PSES)', 'Sondage anonyme (SAFF 2024)')}
                </div>
                <div className="text-2xl font-bold text-[#7f232e] mt-1 tabular-nums">
                  ~{surveyVsFormal.estDiscEmployees.toLocaleString()}
                </div>
                <div className="text-xs text-[#173044] mt-1">
                  {t(
                    lang,
                    `${surveyVsFormal.discPct}% of ~${surveyVsFormal.totalStaff.toLocaleString()} staff experienced discrimination`,
                    `${surveyVsFormal.discPct} % des ~${surveyVsFormal.totalStaff.toLocaleString('fr-CA')} employés ont vécu de la discrimination`
                  )}
                </div>
              </div>

              <div className="bg-[#f7fafd] border border-[#b9cad8] rounded-lg p-3.5">
                <div className="text-[11px] font-bold uppercase text-[#0a5795]">
                  {t(lang, 'Formal Employer Records (2024)', 'Dossiers officiels employeurs (2024)')}
                </div>
                <div className="text-2xl font-bold text-[#083c6b] mt-1 tabular-nums">
                  {surveyVsFormal.formalDiscLinked2024.toLocaleString()}
                </div>
                <div className="text-xs text-[#173044] mt-1">
                  {t(
                    lang,
                    `Discrimination-linked notices out of ${surveyVsFormal.formalOccurrences2024.toLocaleString()} total formal occurrences`,
                    `Avis liés à la discrimination sur ${surveyVsFormal.formalOccurrences2024.toLocaleString('fr-CA')} incidents officiels`
                  )}
                </div>
              </div>

              <div className="bg-[#f7fafd] border border-[#b9cad8] rounded-lg p-3.5">
                <div className="text-[11px] font-bold uppercase text-[#486174]">
                  {t(lang, 'Indexed Tribunal Decisions', 'Décisions de tribunaux indexées')}
                </div>
                <div className="text-2xl font-bold text-[#173044] mt-1 tabular-nums">
                  {surveyVsFormal.recourseIndexCases.toLocaleString()}
                </div>
                <div className="text-xs text-[#173044] mt-1">
                  {t(
                    lang,
                    'Curated formal recourse decisions indexed across CHRT, FPSLREB & Federal Court',
                    'Décisions formelles indexées (TCDP, CRTESPF et Cour fédérale)'
                  )}
                </div>
              </div>
            </div>

            <div className="bg-[#fbf2f3] border-l-4 border-l-[#B23844] rounded-r-md px-3.5 py-2 text-xs text-[#173044] leading-relaxed">
              <span className="font-bold text-[#9c3442]">{t(lang, 'Bottom line: ', 'En résumé : ')}</span>
              {surveyVsFormal.plainSummary}
            </div>
            <div className="bg-[#eaf3fb] border-l-4 border-l-[#2D6099] rounded-r-md px-3.5 py-2 text-xs text-[#173044] leading-relaxed">
              <span className="font-bold">{t(lang, 'Why some small-group numbers show "Not published": ', 'Pourquoi certains chiffres indiquent « Non publié » : ')}</span>
              {t(
                lang,
                'When fewer than 10 employees from an equity group respond in a small department, branch, or job group, Statistics Canada and Treasury Board withhold the percentage to protect individual privacy. We always show "Not published" rather than guessing or showing 0%.',
                'Lorsque moins de 10 employés d’un groupe répondent dans un petit organisme ou métier, Statistique Canada et le SCT ne publient pas le pourcentage pour protéger la vie privée. Nous indiquons toujours « Non publié » plutôt que 0 %.'
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
