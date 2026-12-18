import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { ChevronDown, ChevronUp, Download, HelpCircle } from 'lucide-react';
import {
  CorrelationCell,
  DashboardFilters,
  DatasetFamily,
  DepartmentRecord,
  IdentityGroupKey,
  Language,
  MetricDefinition,
} from '../types/equity';
import { describeStrength } from '../utils/analytics';
import { describeCorrelationPlain } from '../utils/chartBuilder';
import {
  ALL_DATASET_FAMILIES,
  buildCorrelationMatrixCsv,
  buildDepartmentProfileMatrix,
  CorrelationMethod,
  DATASET_PRESETS,
  DeptProfileSort,
  GroupCorrelationCell,
  IdentityGroupMatrixResult,
  MatrixCellStyle,
  MatrixPerspective,
  MatrixSortMode,
  MatrixThresholdMode,
  orderMetrics,
  passesThresholdMask,
} from '../utils/d3Correlation';
import { getGroupLabel, t } from '../utils/i18n';

export const FAMILY_META: Record<DatasetFamily, { en: string; fr: string; color: string }> = {
  tbs: { en: 'Workforce Share', fr: 'Effectif fédéral', color: '#083c6b' },
  pses: { en: '2024 Employee Survey', fr: 'Sondage employés 2024', color: '#2D6099' },
  snps: { en: '2025 Hiring Survey', fr: 'Sondage dotation 2025', color: '#5584b5' },
  branch: { en: 'Branch Hotspots', fr: 'Directions', color: '#B23844' },
  dta: { en: 'Accommodations', fr: 'Adaptation', color: '#9c3442' },
  cta: { en: 'Equity Pledges', fr: 'Appel à l’action', color: '#0a5795' },
  plans: { en: '2026–27 Plans', fr: 'Plans 2026–27', color: '#7a91a3' },
  fol: { en: 'Official Languages', fr: 'Langues officielles', color: '#486174' },
};

const COMPACT_METRIC_LABELS: Record<string, { en: string; fr: string }> = {
  rep: { en: 'Workforce Share', fr: 'Part effectif' },
  wfa_gap: { en: 'Market Gap', fr: 'Écart marché' },
  pses_q65: { en: 'Discrimination', fr: 'Discrimination' },
  pses_q58: { en: 'Harassment', fr: 'Harcèlement' },
  pses_q42: { en: 'Safe Complain', fr: 'Recours sûr' },
  pses_q24: { en: 'Talk Racism', fr: 'Parler racisme' },
  pses_q45: { en: 'Fair Promo.', fr: 'Promotions' },
  pses_q81: { en: 'Psych Health', fr: 'Santé psych.' },
  pses_q77: { en: 'Mental Health', fr: 'Santé ment.' },
  pses_q78: { en: 'Sup. Support', fr: 'Appui sup.' },
  pses_q53: { en: 'Respect', fr: 'Respect' },
  pses_q88: { en: 'Ask Accomm.', fr: 'Dem. adapt.' },
  exec_gap_q81: { en: 'Exec Gap', fr: 'Écart EX' },
  snps_sta14a: { en: 'Hiring Bias', fr: 'Biais dotation' },
  snps_sta13: { en: 'Fair Hiring', fr: 'Dotation équit.' },
  branch_max_gap: { en: 'Branch Spike', fr: 'Pic direction' },
  dta_sat_gap: { en: 'Accomm. Gap', fr: 'Écart adapt.' },
  cta_actions: { en: 'Equity Pledges', fr: 'Engagements' },
  cta_rep_chg: { en: '2021–25 Growth', fr: 'Croiss. 21–25' },
  plan_targets: { en: 'Plan Targets', fr: 'Cibles 26–27' },
  fol_q65_gap: { en: 'Language Gap', fr: 'Écart langue' },
};

const GROUP_MATRIX_METRIC_IDS = [
  'pses_q65',
  'pses_q58',
  'pses_q42',
  'pses_q24',
  'pses_q45',
  'snps_sta14a',
  'snps_sta13',
  'rep',
  'wfa_gap',
  'branch_max_gap',
];

const DEPT_SHORT_NAMES: Record<string, string> = {
  'Correctional Service Canada': 'CSC',
  'Canada Border Services Agency': 'CBSA',
  'Public Prosecution Service of Canada': 'PPSC',
  'Public Service Commission of Canada': 'PSC',
  'Canadian Human Rights Commission': 'CHRC',
  'Parole Board of Canada': 'PBC',
  'Employment and Social Development Canada': 'ESDC',
  'Public Services and Procurement Canada': 'PSPC',
  'Immigration, Refugees and Citizenship Canada': 'IRCC',
  'Royal Canadian Mounted Police (public service employees)': 'RCMP (PS)',
  'Shared Services Canada': 'SSC',
  'Department of Justice Canada': 'Justice',
  'Treasury Board of Canada Secretariat': 'TBS',
  'Privy Council Office': 'PCO',
  'Environment and Climate Change Canada': 'ECCC',
  'Fisheries and Oceans Canada': 'DFO',
  'Innovation, Science and Economic Development Canada': 'ISED',
  'Global Affairs Canada': 'GAC',
  'National Defence': 'DND',
  'Health Canada': 'HC',
  'Public Health Agency of Canada': 'PHAC',
  'Canada Revenue Agency': 'CRA',
};

function shortDeptName(d: DepartmentRecord, lang: Language): string {
  const full = lang === 'fr' ? d.nameFr : d.name;
  if (d.acronym) return `${d.acronym} — ${full.length > 22 ? `${full.slice(0, 21)}…` : full}`;
  if (DEPT_SHORT_NAMES[d.name]) return DEPT_SHORT_NAMES[d.name];
  return full.length > 26 ? `${full.slice(0, 25)}…` : full;
}

interface TooltipState {
  x: number;
  y: number;
  title: string;
  subtitle: string;
  primaryStat: string;
  secondaryStat: string;
  plainNote: string;
}

interface D3CorrelationMatrixProps {
  departments: DepartmentRecord[];
  allMetrics: MetricDefinition[];
  activeFamilies: DatasetFamily[];
  onChangeFamilies: (families: DatasetFamily[]) => void;
  perspective: MatrixPerspective;
  onChangePerspective: (p: MatrixPerspective) => void;
  method: CorrelationMethod;
  onChangeMethod: (m: CorrelationMethod) => void;
  datasetMatrix: Record<string, CorrelationCell>;
  selectedDatasetPair: { xId: string; yId: string };
  onSelectDatasetPair: (xId: string, yId: string) => void;
  groupMetricId: string;
  onChangeGroupMetricId: (id: string) => void;
  groupMatrix: IdentityGroupMatrixResult;
  selectedGroupPair: { xId: IdentityGroupKey; yId: IdentityGroupKey };
  onSelectGroupPair: (xId: IdentityGroupKey, yId: IdentityGroupKey) => void;
  filters: DashboardFilters;
  lang: Language;
  onOpenDepartment: (deptId: string) => void;
}

export function D3CorrelationMatrix({
  departments,
  allMetrics,
  activeFamilies,
  onChangeFamilies,
  perspective,
  onChangePerspective,
  method,
  onChangeMethod,
  datasetMatrix,
  selectedDatasetPair,
  onSelectDatasetPair,
  groupMetricId,
  onChangeGroupMetricId,
  groupMatrix,
  selectedGroupPair,
  onSelectGroupPair,
  filters,
  lang,
  onOpenDepartment,
}: D3CorrelationMatrixProps) {
  const [sortMode, setSortMode] = useState<MatrixSortMode>('family');
  const [thresholdMode, setThresholdMode] = useState<MatrixThresholdMode>('all');
  const [cellStyle, setCellStyle] = useState<MatrixCellStyle>('heatmap');
  const [labelMode, setLabelMode] = useState<'numbers' | 'words'>('words');
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [showCustomize, setShowCustomize] = useState<boolean>(false);
  const [deptSort, setDeptSort] = useState<DeptProfileSort>('barrier');
  const [deptLimit, setDeptLimit] = useState<number>(20);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Filter metrics to selected GC Equity dataset families
  const selectedMetrics = useMemo(() => {
    const filtered = allMetrics.filter((m) => activeFamilies.includes(m.family));
    return filtered.length >= 2 ? filtered : allMetrics.slice(0, 2);
  }, [allMetrics, activeFamilies]);

  const orderedMetrics = useMemo(
    () => orderMetrics(selectedMetrics, datasetMatrix, sortMode),
    [selectedMetrics, datasetMatrix, sortMode]
  );

  const deptProfileRows = useMemo(
    () =>
      perspective === 'departments'
        ? buildDepartmentProfileMatrix(
            departments,
            orderedMetrics,
            filters.identityGroup,
            filters.year,
            deptSort,
            deptLimit
          )
        : [],
    [perspective, departments, orderedMetrics, filters.identityGroup, filters.year, deptSort, deptLimit]
  );

  // Count significant & moderate pairs for header summary
  const summaryCounts = useMemo(() => {
    if (perspective === 'datasets') {
      let totalPairs = 0;
      let strongPairs = 0;
      let sigPairs = 0;
      for (let i = 0; i < orderedMetrics.length; i++) {
        for (let j = i + 1; j < orderedMetrics.length; j++) {
          const c = datasetMatrix[`${orderedMetrics[i].id}__${orderedMetrics[j].id}`];
          if (c && c.r !== null) {
            totalPairs++;
            if (Math.abs(c.r) >= 0.3) strongPairs++;
            if (c.pBand === 'p < 0.001' || c.pBand === 'p < 0.01' || c.pBand === 'p < 0.05') {
              sigPairs++;
            }
          }
        }
      }
      return { totalPairs, strongPairs, sigPairs };
    }
    if (perspective === 'groups') {
      let totalPairs = 0;
      let strongPairs = 0;
      let sigPairs = 0;
      const gs = groupMatrix.groups;
      for (let i = 0; i < gs.length; i++) {
        for (let j = i + 1; j < gs.length; j++) {
          const c = groupMatrix.cells[`${gs[i].key}__${gs[j].key}`];
          if (c && c.r !== null) {
            totalPairs++;
            if (Math.abs(c.r) >= 0.3) strongPairs++;
            if (c.pBand === 'p < 0.001' || c.pBand === 'p < 0.01' || c.pBand === 'p < 0.05') {
              sigPairs++;
            }
          }
        }
      }
      return { totalPairs, strongPairs, sigPairs };
    }
    return {
      totalPairs: deptProfileRows.length * orderedMetrics.length,
      strongPairs: deptProfileRows.filter((r) => (r.compositeBarrierZ ?? 0) >= 0.5).length,
      sigPairs: deptProfileRows.length,
    };
  }, [perspective, orderedMetrics, datasetMatrix, groupMatrix, deptProfileRows]);

  const toggleFamily = (fam: DatasetFamily) => {
    const exists = activeFamilies.includes(fam);
    if (exists) {
      const next = activeFamilies.filter((f) => f !== fam);
      const remainingMetrics = allMetrics.filter((m) => next.includes(m.family));
      // Keep at least 2 metrics so a correlation matrix is always valid
      if (remainingMetrics.length >= 2) {
        onChangeFamilies(next);
      }
    } else {
      onChangeFamilies([...activeFamilies, fam]);
    }
  };

  const handleDownloadMatrixCsv = () => {
    let csv = '';
    let filename = '';
    if (perspective === 'datasets') {
      const labels = orderedMetrics.map((m) => (lang === 'fr' ? m.shortLabelFr : m.shortLabel));
      csv = buildCorrelationMatrixCsv(labels, labels, (rIdx, cIdx) => {
        const cell = datasetMatrix[`${orderedMetrics[cIdx].id}__${orderedMetrics[rIdx].id}`];
        return cell?.r ?? null;
      });
      filename = `gc-equity-d3-dataset-matrix-${method}-${filters.identityGroup}-${filters.year}.csv`;
    } else if (perspective === 'groups') {
      const labels = groupMatrix.groups.map((g) => (lang === 'fr' ? g.shortFr : g.shortEn));
      csv = buildCorrelationMatrixCsv(labels, labels, (rIdx, cIdx) => {
        const cell = groupMatrix.cells[`${groupMatrix.groups[cIdx].key}__${groupMatrix.groups[rIdx].key}`];
        return cell?.r ?? null;
      });
      filename = `gc-equity-d3-group-matrix-${groupMetricId}-${method}-${filters.year}.csv`;
    } else {
      const rowLabels = deptProfileRows.map((r) => (lang === 'fr' ? r.dept.nameFr : r.dept.name));
      const colLabels = orderedMetrics.map((m) => (lang === 'fr' ? m.shortLabelFr : m.shortLabel));
      csv = buildCorrelationMatrixCsv(rowLabels, colLabels, (rIdx, cIdx) => {
        return deptProfileRows[rIdx].cells[orderedMetrics[cIdx].id]?.barrierZ ?? null;
      });
      filename = `gc-equity-d3-department-zscores-${filters.identityGroup}-${filters.year}.csv`;
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // D3.js SVG Render Engine
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animMs = reducedMotion ? 0 : 220;

    // Strict ARAN / GC Equity diverging color scales
    const corrColorScale = d3
      .scaleLinear<string>()
      .domain([-1, -0.5, 0, 0.5, 1])
      .range(['#7f232e', '#B23844', '#f1f6f9', '#2D6099', '#083c6b'])
      .clamp(true);

    // For department barrier Z-scores: negative (-2.5) = stronger outcome (ARAN blue), positive (+2.5) = steeper barrier (ARAN crimson)
    const barrierZColorScale = d3
      .scaleLinear<string>()
      .domain([-2.5, -1, 0, 1, 2.5])
      .range(['#083c6b', '#2D6099', '#f1f6f9', '#B23844', '#7f232e'])
      .clamp(true);

    const textColorForCorr = (r: number | null, isDiag: boolean, dimmed: boolean) => {
      if (dimmed) return '#7a91a3';
      if (isDiag) return '#2d4d65';
      if (r === null) return '#7a91a3';
      return Math.abs(r) >= 0.45 ? '#ffffff' : '#173044';
    };

    const textColorForZ = (z: number | null) => {
      if (z === null) return '#7a91a3';
      return Math.abs(z) >= 1.05 ? '#ffffff' : '#173044';
    };

    const positionTooltip = (event: MouseEvent, next: Omit<TooltipState, 'x' | 'y'>) => {
      const host = containerRef.current;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      const rawX = event.clientX - rect.left;
      const rawY = event.clientY - rect.top;
      const clampedX = Math.max(12, Math.min(rect.width - 285, rawX + 14));
      const clampedY = Math.max(12, Math.min(rect.height - 135, rawY - 16));
      setTooltip({ ...next, x: clampedX, y: clampedY });
    };

    const statSymbol = method === 'spearman' ? 'ρ' : 'r';

    if (perspective === 'datasets' || perspective === 'groups') {
      const isGroups = perspective === 'groups';
      const items = isGroups
        ? groupMatrix.groups.map((g) => ({
            id: g.key as string,
            label: lang === 'fr' ? g.shortFr : g.shortEn,
            fullLabel: lang === 'fr' ? g.fr : g.en,
            familyColor: '#2D6099',
          }))
        : orderedMetrics.map((m) => ({
            id: m.id,
            label:
              COMPACT_METRIC_LABELS[m.id]?.[lang] ||
              (lang === 'fr' ? m.shortLabelFr : m.shortLabel),
            fullLabel: lang === 'fr' ? m.labelFr : m.label,
            familyColor: FAMILY_META[m.family].color,
          }));

      const nItems = items.length;
      const cellSize = isGroups
        ? 82
        : labelMode === 'words'
        ? nItems <= 6
          ? 78
          : nItems <= 10
          ? 68
          : 62
        : nItems <= 6
        ? 74
        : nItems <= 10
        ? 62
        : 54;
      const margin = {
        top: isGroups ? 104 : 126,
        right: 92,
        bottom: 24,
        left: isGroups ? 168 : 196,
      };
      const gridSize = nItems * cellSize;
      const width = margin.left + gridSize + margin.right;
      const height = margin.top + gridSize + margin.bottom;

      svg
        .attr('viewBox', `0 0 ${width} ${height}`)
        .attr('width', width)
        .attr('height', height)
        .style('max-width', '100%')
        .style('height', 'auto')
        .style('display', 'block')
        .style('margin', '0 auto');

      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

      const band = d3
        .scaleBand<string>()
        .domain(items.map((d) => d.id))
        .range([0, gridSize])
        .paddingInner(0.08)
        .paddingOuter(0.03);

      const cellW = band.bandwidth();

      // Crosshair highlight bars behind cells
      const rowHighlight = g
        .append('rect')
        .attr('x', -margin.left + 8)
        .attr('width', gridSize + margin.left - 8)
        .attr('height', cellW + 4)
        .attr('rx', 4)
        .attr('fill', '#eaf3fb')
        .attr('opacity', 0)
        .style('pointer-events', 'none');

      const colHighlight = g
        .append('rect')
        .attr('y', -margin.top + 8)
        .attr('width', cellW + 4)
        .attr('height', gridSize + margin.top - 8)
        .attr('rx', 4)
        .attr('fill', '#eaf3fb')
        .attr('opacity', 0)
        .style('pointer-events', 'none');

      // Row labels (left)
      const rowLabels = g
        .selectAll<SVGGElement, (typeof items)[number]>('g.row-label')
        .data(items, (d) => d.id)
        .join('g')
        .attr('class', 'row-label')
        .attr('transform', (d) => `translate(-10, ${(band(d.id) ?? 0) + cellW / 2})`);

      rowLabels
        .append('rect')
        .attr('x', -margin.left + 18)
        .attr('y', -7)
        .attr('width', 4)
        .attr('height', 14)
        .attr('rx', 1.5)
        .attr('fill', (d) => d.familyColor);

      rowLabels
        .append('text')
        .attr('x', 0)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('fill', (d) => {
          const selY = isGroups ? selectedGroupPair.yId : selectedDatasetPair.yId;
          return d.id === selY ? '#083c6b' : '#173044';
        })
        .attr('font-size', isGroups ? '14.5px' : '13.5px')
        .attr('font-weight', (d) => {
          const selY = isGroups ? selectedGroupPair.yId : selectedDatasetPair.yId;
          return d.id === selY ? '700' : '600';
        })
        .text((d) => d.label)
        .append('title')
        .text((d) => d.fullLabel);

      // Column labels (rotated 38° cleanly at top)
      const colLabels = g
        .selectAll<SVGGElement, (typeof items)[number]>('g.col-label')
        .data(items, (d) => d.id)
        .join('g')
        .attr('class', 'col-label')
        .attr('transform', (d) => `translate(${(band(d.id) ?? 0) + cellW / 2}, -10)`);

      colLabels
        .append('rect')
        .attr('x', -Math.min(12, cellW * 0.28))
        .attr('y', 1)
        .attr('width', Math.min(24, cellW * 0.56))
        .attr('height', 4)
        .attr('rx', 1.5)
        .attr('fill', (d) => d.familyColor);

      colLabels
        .append('text')
        .attr('transform', 'translate(0, -5) rotate(-38)')
        .attr('text-anchor', 'start')
        .attr('fill', (d) => {
          const selX = isGroups ? selectedGroupPair.xId : selectedDatasetPair.xId;
          return d.id === selX ? '#083c6b' : '#173044';
        })
        .attr('font-size', isGroups ? '14.5px' : '13.5px')
        .attr('font-weight', (d) => {
          const selX = isGroups ? selectedGroupPair.xId : selectedDatasetPair.xId;
          return d.id === selX ? '700' : '600';
        })
        .text((d) => d.label)
        .append('title')
        .text((d) => d.fullLabel);

      // Build flat cell datum array
      interface MatrixCellDatum {
        xItem: (typeof items)[number];
        yItem: (typeof items)[number];
        isDiag: boolean;
        cell: CorrelationCell | GroupCorrelationCell | undefined;
        passesMask: boolean;
        isSelected: boolean;
      }

      const cellData: MatrixCellDatum[] = [];
      for (const yItem of items) {
        for (const xItem of items) {
          const key = `${xItem.id}__${yItem.id}`;
          const cell = isGroups ? groupMatrix.cells[key] : datasetMatrix[key];
          const isDiag = xItem.id === yItem.id;
          const passesMask = passesThresholdMask(cell, isDiag, thresholdMode);
          const isSelected = isGroups
            ? selectedGroupPair.xId === xItem.id && selectedGroupPair.yId === yItem.id
            : selectedDatasetPair.xId === xItem.id && selectedDatasetPair.yId === yItem.id;
          cellData.push({ xItem, yItem, isDiag, cell, passesMask, isSelected });
        }
      }

      const cells = g
        .selectAll<SVGGElement, MatrixCellDatum>('g.matrix-cell')
        .data(cellData, (d) => `${d.xItem.id}__${d.yItem.id}`)
        .join('g')
        .attr('class', 'matrix-cell')
        .attr(
          'transform',
          (d) => `translate(${band(d.xItem.id) ?? 0}, ${band(d.yItem.id) ?? 0})`
        )
        .attr('role', (d) => (!d.isDiag && d.cell?.r !== null ? 'button' : 'img'))
        .attr('tabindex', (d) => (!d.isDiag && d.cell?.r !== null ? 0 : -1))
        .attr('aria-label', (d) => {
          const valStr =
            d.cell?.r !== null && d.cell?.r !== undefined
              ? `${statSymbol} = ${d.cell.r > 0 ? '+' : ''}${d.cell.r.toFixed(2)}, n = ${d.cell.n}`
              : t(lang, 'insufficient data', 'données insuffisantes');
          return `${d.xItem.label} × ${d.yItem.label}: ${valStr}`;
        })
        .style('cursor', (d) => (!d.isDiag && d.cell?.r !== null ? 'pointer' : 'default'));

      // Background cell rectangle
      cells
        .append('rect')
        .attr('class', 'cell-bg')
        .attr('width', cellW)
        .attr('height', cellW)
        .attr('rx', 4)
        .attr('fill', (d) => {
          if (d.isDiag) return '#d3e1ed';
          if (!d.cell || d.cell.r === null) return '#f1f6f9';
          if (cellStyle === 'bubbles') return '#f7fafd';
          if (!d.passesMask) return '#f1f6f9';
          return corrColorScale(d.cell.r);
        })
        .attr('stroke', (d) => {
          if (d.isSelected) return '#173044';
          if (cellStyle === 'bubbles') return '#d3e1ed';
          return '#ffffff';
        })
        .attr('stroke-width', (d) => (d.isSelected ? 2.5 : 0.75))
        .attr('opacity', 0)
        .transition()
        .duration(animMs)
        .attr('opacity', (d) => (d.passesMask || d.isDiag ? 1 : 0.45));

      // Bubble mode circles (radius proportional to |r|)
      if (cellStyle === 'bubbles') {
        const radiusScale = d3
          .scaleSqrt()
          .domain([0, 1])
          .range([3, cellW * 0.44]);

        cells
          .filter((d) => !d.isDiag && d.cell?.r !== null && d.cell?.r !== undefined)
          .append('circle')
          .attr('cx', cellW / 2)
          .attr('cy', cellW / 2)
          .attr('r', 0)
          .attr('fill', (d) => (d.passesMask ? corrColorScale(d.cell!.r!) : '#d3e1ed'))
          .attr('stroke', (d) => (d.isSelected ? '#173044' : '#ffffff'))
          .attr('stroke-width', (d) => (d.isSelected ? 1.8 : 0.8))
          .transition()
          .duration(animMs)
          .attr('r', (d) => radiusScale(Math.abs(d.cell!.r!)));
      }

      // Cell text value (r / rho or plain everyday words)
      const cellText = cells
        .append('text')
        .attr('x', cellW / 2)
        .attr('y', cellW / 2)
        .attr('text-anchor', 'middle')
        .attr('font-size', () => {
          if (labelMode === 'words') {
            return cellW >= 64 ? '12px' : '11px';
          }
          return cellW >= 56 ? '13.5px' : '12.5px';
        })
        .attr('font-weight', (d) => (d.isSelected ? '800' : '700'))
        .style('font-variant-numeric', 'tabular-nums')
        .style('pointer-events', 'none')
        .attr('fill', (d) => {
          if (cellStyle === 'bubbles' && !d.isDiag && d.cell && d.cell.r !== null) {
            return Math.abs(d.cell.r) >= 0.55 && d.passesMask ? '#ffffff' : '#173044';
          }
          return textColorForCorr(d.cell?.r ?? null, d.isDiag, !d.passesMask);
        });

      cellText.each(function (d) {
        const textNode = d3.select(this);
        if (labelMode === 'numbers') {
          let str = '—';
          if (d.isDiag) str = '1.00';
          else if (d.cell && d.cell.r !== null) {
            str =
              cellStyle === 'bubbles' && Math.abs(d.cell.r) < 0.25
                ? ''
                : `${d.cell.r > 0 ? '+' : ''}${d.cell.r.toFixed(2)}`;
          }
          textNode.attr('dy', '0.35em').text(str);
          return;
        }

        // Plain Words mode
        if (d.isDiag) {
          textNode.attr('dy', '0.35em').text(t(lang, 'Same', 'Même'));
          return;
        }
        if (!d.cell || d.cell.r === null) {
          textNode.attr('dy', '0.35em').text('—');
          return;
        }
        if (cellStyle === 'bubbles' && Math.abs(d.cell.r) < 0.25) {
          textNode.text('');
          return;
        }
        const phrase = describeCorrelationPlain(d.cell.r, lang);
        const parts = phrase.split(' ');
        if (parts.length >= 3) {
          // e.g. "Very strong +" -> line 1 "Very", line 2 "strong +"
          textNode
            .append('tspan')
            .attr('x', cellW / 2)
            .attr('dy', '-0.18em')
            .text(parts[0]);
          textNode
            .append('tspan')
            .attr('x', cellW / 2)
            .attr('dy', '1.12em')
            .text(parts.slice(1).join(' '));
        } else {
          textNode.attr('dy', '0.35em').text(phrase);
        }
      });

      // Tiny significance star in top-right corner when p < 0.01 and heatmap mode
      cells
        .filter(
          (d) =>
            !d.isDiag &&
            d.passesMask &&
            cellStyle === 'heatmap' &&
            (d.cell?.pBand === 'p < 0.001' || d.cell?.pBand === 'p < 0.01')
        )
        .append('circle')
        .attr('cx', cellW - 5)
        .attr('cy', 5)
        .attr('r', 1.8)
        .attr('fill', (d) => (Math.abs(d.cell!.r!) >= 0.45 ? '#ffffff' : '#083c6b'))
        .attr('opacity', 0.85)
        .style('pointer-events', 'none');

      // Interactive hover crosshairs + rich dynamic tooltip + click/keyboard selection
      cells
        .on('mouseenter', function (event: MouseEvent, d) {
          rowHighlight
            .attr('y', (band(d.yItem.id) ?? 0) - 2)
            .attr('opacity', 1);
          colHighlight
            .attr('x', (band(d.xItem.id) ?? 0) - 2)
            .attr('opacity', 1);

          if (!d.isDiag && d.cell?.r !== null) {
            d3.select(this)
              .select('rect.cell-bg')
              .attr('stroke', '#173044')
              .attr('stroke-width', 2);
          }

          const r = d.cell?.r ?? null;
          const n = d.cell?.n ?? 0;
          const r2 = d.cell?.rSquared ?? null;

          let plainNote = '';
          if (d.isDiag) {
            plainNote = t(
              lang,
              `Same series baseline (${n} departments with published data).`,
              `Même série de référence (${n} ministères avec données publiées).`
            );
          } else if (r === null) {
            plainNote = t(
              lang,
              `Fewer than 4 paired organizations (${n} available) under active filters.`,
              `Moins de 4 organisations appariées (${n} disponibles) selon les filtres.`
            );
          } else if (isGroups) {
            const gCell = d.cell as GroupCorrelationCell;
            const gapNote =
              gCell.meanDiffYMinusX !== null
                ? lang === 'fr'
                  ? `Écart moyen : ${gCell.meanDiffYMinusX > 0 ? '+' : ''}${gCell.meanDiffYMinusX} pts (${d.yItem.label} c. ${d.xItem.label}).`
                  : `Avg difference: ${gCell.meanDiffYMinusX > 0 ? '+' : ''}${gCell.meanDiffYMinusX} pts (${d.yItem.label} vs. ${d.xItem.label}).`
                : '';
            plainNote =
              lang === 'fr'
                ? `Les deux groupes évoluent ${describeStrength(r, 'fr')} ${r > 0 ? 'ensemble' : 'en sens opposé'}. ${gapNote}`
                : `Both identity groups move ${describeStrength(r, 'en')} ${r > 0 ? 'together' : 'oppositely'} across departments. ${gapNote}`;
          } else {
            plainNote =
              Math.abs(r) < 0.2
                ? t(
                    lang,
                    'Little to no direct linear link across departments. Click to inspect scatter.',
                    'Lien très faible ou nul entre ministères. Cliquez pour voir le graphique.'
                  )
                : lang === 'fr'
                ? `Évoluent ${describeStrength(r, 'fr')} ${r > 0 ? 'dans le même sens' : 'en sens opposé'}. Cliquez pour tracer.`
                : `Move ${describeStrength(r, 'en')} ${r > 0 ? 'together' : 'in opposite directions'}. Click to plot departments.`;
          }

          positionTooltip(event, {
            title: `${d.xItem.label} × ${d.yItem.label}`,
            subtitle: `${d.xItem.fullLabel} vs. ${d.yItem.fullLabel}`,
            primaryStat:
              r !== null
                ? `${statSymbol} = ${r > 0 ? '+' : ''}${r.toFixed(2)}  ·  R² = ${r2 !== null ? `${Math.round(r2 * 100)}%` : '—'}`
                : t(lang, 'Insufficient overlap', 'Données insuffisantes'),
            secondaryStat:
              r !== null
                ? `n = ${n} ${t(lang, 'organizations', 'organismes')}  ·  ${d.cell?.pBand}`
                : `n = ${n}`,
            plainNote,
          });
        })
        .on('mousemove', function (event: MouseEvent) {
          setTooltip((prev) => {
            if (!prev || !containerRef.current) return prev;
            const rect = containerRef.current.getBoundingClientRect();
            return {
              ...prev,
              x: Math.max(12, Math.min(rect.width - 285, event.clientX - rect.left + 14)),
              y: Math.max(12, Math.min(rect.height - 135, event.clientY - rect.top - 16)),
            };
          });
        })
        .on('mouseleave', function (_, d) {
          rowHighlight.attr('opacity', 0);
          colHighlight.attr('opacity', 0);
          d3.select(this)
            .select('rect.cell-bg')
            .attr('stroke', d.isSelected ? '#173044' : cellStyle === 'bubbles' ? '#d3e1ed' : '#ffffff')
            .attr('stroke-width', d.isSelected ? 2.5 : 0.75);
          setTooltip(null);
        })
        .on('click', (_, d) => {
          if (d.isDiag || !d.cell || d.cell.r === null) return;
          if (isGroups) {
            onSelectGroupPair(d.xItem.id as IdentityGroupKey, d.yItem.id as IdentityGroupKey);
          } else {
            onSelectDatasetPair(d.xItem.id, d.yItem.id);
          }
        })
        .on('keydown', (event: KeyboardEvent, d) => {
          if ((event.key === 'Enter' || event.key === ' ') && !d.isDiag && d.cell?.r !== null) {
            event.preventDefault();
            if (isGroups) {
              onSelectGroupPair(d.xItem.id as IdentityGroupKey, d.yItem.id as IdentityGroupKey);
            } else {
              onSelectDatasetPair(d.xItem.id, d.yItem.id);
            }
          }
        });
    } else {
      // PERSPECTIVE 3: Departments x Selected GC Equity Datasets (Standardized Barrier Z-Score Matrix)
      const cols = orderedMetrics;
      const rows = deptProfileRows;
      const colW = cols.length <= 6 ? 68 : cols.length <= 10 ? 54 : 46;
      const rowH = 30;
      const margin = { top: 106, right: 92, bottom: 20, left: 215 };
      const gridW = cols.length * colW;
      const gridH = Math.max(rowH, rows.length * rowH);
      const width = margin.left + gridW + margin.right;
      const height = margin.top + gridH + margin.bottom;

      svg
        .attr('viewBox', `0 0 ${width} ${height}`)
        .attr('width', width)
        .attr('height', height)
        .style('max-width', '100%')
        .style('height', 'auto')
        .style('display', 'block')
        .style('margin', '0 auto');

      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

      const xBand = d3
        .scaleBand<string>()
        .domain(cols.map((m) => m.id))
        .range([0, gridW])
        .paddingInner(0.08);

      const yBand = d3
        .scaleBand<string>()
        .domain(rows.map((r) => r.dept.id))
        .range([0, gridH])
        .paddingInner(0.1);

      const cw = xBand.bandwidth();
      const ch = yBand.bandwidth();

      const rowHoverBar = g
        .append('rect')
        .attr('x', -margin.left + 8)
        .attr('width', gridW + margin.left + margin.right - 16)
        .attr('height', ch + 3)
        .attr('rx', 4)
        .attr('fill', '#eaf3fb')
        .attr('opacity', 0)
        .style('pointer-events', 'none');

      // Column headers
      const colG = g
        .selectAll<SVGGElement, MetricDefinition>('g.dept-col-label')
        .data(cols, (d) => d.id)
        .join('g')
        .attr('class', 'dept-col-label')
        .attr('transform', (d) => `translate(${(xBand(d.id) ?? 0) + cw / 2}, -10)`);

      colG
        .append('rect')
        .attr('x', -12)
        .attr('y', 1)
        .attr('width', 24)
        .attr('height', 3.5)
        .attr('rx', 1.5)
        .attr('fill', (d) => FAMILY_META[d.family].color);

      colG
        .append('text')
        .attr('transform', 'translate(0, -5) rotate(-38)')
        .attr('text-anchor', 'start')
        .attr('fill', '#173044')
        .attr('font-size', '13px')
        .attr('font-weight', '600')
        .text((d) => COMPACT_METRIC_LABELS[d.id]?.[lang] || (lang === 'fr' ? d.shortLabelFr : d.shortLabel));

      // Composite barrier header on right
      g.append('text')
        .attr('x', gridW + 38)
        .attr('y', -14)
        .attr('text-anchor', 'middle')
        .attr('fill', '#173044')
        .attr('font-size', '12.5px')
        .attr('font-weight', '700')
        .text(t(lang, 'Avg Index', 'Indice moy.'));

      // Department row labels (clickable to open dossier)
      const rowG = g
        .selectAll<SVGGElement, (typeof rows)[number]>('g.dept-row-label')
        .data(rows, (d) => d.dept.id)
        .join('g')
        .attr('class', 'dept-row-label')
        .attr('transform', (d) => `translate(-10, ${(yBand(d.dept.id) ?? 0) + ch / 2})`)
        .attr('role', 'button')
        .attr('tabindex', 0)
        .style('cursor', 'pointer')
        .on('click', (_, d) => onOpenDepartment(d.dept.id))
        .on('keydown', (e: KeyboardEvent, d) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenDepartment(d.dept.id);
          }
        });

      rowG
        .append('text')
        .attr('text-anchor', 'end')
        .attr('dy', '0.35em')
        .attr('fill', '#0a5795')
        .attr('font-size', '13px')
        .attr('font-weight', '600')
        .text((d) => shortDeptName(d.dept, lang))
        .append('title')
        .text((d) => `${lang === 'fr' ? d.dept.nameFr : d.dept.name} (${d.dept.sector})`);

      // Composite Barrier Z column on right
      g.selectAll<SVGTextElement, (typeof rows)[number]>('text.comp-z')
        .data(rows, (d) => d.dept.id)
        .join('text')
        .attr('class', 'comp-z')
        .attr('x', gridW + 38)
        .attr('y', (d) => (yBand(d.dept.id) ?? 0) + ch / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'middle')
        .attr('font-size', '13px')
        .attr('font-weight', '700')
        .style('font-variant-numeric', 'tabular-nums')
        .attr('fill', (d) => {
          const z = d.compositeBarrierZ;
          if (z === null) return '#7a91a3';
          return z >= 0.4 ? '#9c3442' : z <= -0.4 ? '#083c6b' : '#486174';
        })
        .text((d) =>
          d.compositeBarrierZ !== null
            ? `${d.compositeBarrierZ > 0 ? '+' : ''}${d.compositeBarrierZ.toFixed(2)}`
            : '—'
        );

      // Cells
      interface DeptCellDatum {
        row: (typeof rows)[number];
        metric: MetricDefinition;
      }
      const flatCells: DeptCellDatum[] = [];
      for (const row of rows) {
        for (const metric of cols) {
          flatCells.push({ row, metric });
        }
      }

      const dCells = g
        .selectAll<SVGGElement, DeptCellDatum>('g.dept-cell')
        .data(flatCells, (d) => `${d.row.dept.id}__${d.metric.id}`)
        .join('g')
        .attr('class', 'dept-cell')
        .attr(
          'transform',
          (d) => `translate(${xBand(d.metric.id) ?? 0}, ${yBand(d.row.dept.id) ?? 0})`
        )
        .style('cursor', 'pointer');

      dCells
        .append('rect')
        .attr('width', cw)
        .attr('height', ch)
        .attr('rx', 3)
        .attr('fill', (d) => {
          const z = d.row.cells[d.metric.id]?.barrierZ;
          return z === null || z === undefined ? '#f1f6f9' : barrierZColorScale(z);
        })
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 0.75)
        .attr('opacity', 0)
        .transition()
        .duration(animMs)
        .attr('opacity', 1);

      dCells
        .append('text')
        .attr('x', cw / 2)
        .attr('y', ch / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'middle')
        .attr('font-size', '12.5px')
        .attr('font-weight', '700')
        .style('font-variant-numeric', 'tabular-nums')
        .style('pointer-events', 'none')
        .attr('fill', (d) => textColorForZ(d.row.cells[d.metric.id]?.barrierZ ?? null))
        .text((d) => {
          const raw = d.row.cells[d.metric.id]?.rawValue;
          if (raw === null || raw === undefined) return '—';
          return `${raw}${d.metric.unit === '%' ? '%' : ''}`;
        });

      dCells
        .on('mouseenter', function (event: MouseEvent, d) {
          rowHoverBar.attr('y', (yBand(d.row.dept.id) ?? 0) - 1.5).attr('opacity', 1);
          d3.select(this).select('rect').attr('stroke', '#173044').attr('stroke-width', 2);

          const c = d.row.cells[d.metric.id];
          const unitStr = d.metric.unit === '%' ? '%' : d.metric.unit === 'pp' ? ' pts' : '';
          const z = c?.barrierZ ?? null;
          const statusNote =
            z === null
              ? t(lang, 'No published value for this department under active filters.', 'Aucune valeur publiée pour ce ministère.')
              : z >= 0.6
              ? t(lang, 'Less favourable than the average of reporting organizations. Open the department profile for details.', 'Résultat moins favorable que la moyenne des organismes déclarants. Consultez le profil du ministère.')
              : z <= -0.6
              ? t(lang, 'More favourable than the average of reporting organizations. Open the department profile for details.', 'Résultat plus favorable que la moyenne des organismes déclarants. Consultez le profil du ministère.')
              : t(lang, 'Close to the average of reporting organizations. Open the department profile for details.', 'Près de la moyenne des organismes déclarants. Consultez le profil du ministère.');

          positionTooltip(event, {
            title: lang === 'fr' ? d.row.dept.nameFr : d.row.dept.name,
            subtitle: `${d.row.dept.sector} · ${lang === 'fr' ? d.metric.shortLabelFr : d.metric.shortLabel}`,
            primaryStat:
              c?.rawValue !== null && c?.rawValue !== undefined
                ? `${c.rawValue}${unitStr}  (${t(lang, 'reporting organization average', 'moyenne des organismes déclarants')} ${c.metricMean}${unitStr})`
                : t(lang, 'Not reported', 'Non publié'),
            secondaryStat:
              z !== null
                ? `${t(lang, 'Barrier Z-score', 'Score Z d’obstacle')}: ${z > 0 ? '+' : ''}${z.toFixed(2)} SD`
                : '—',
            plainNote: statusNote,
          });
        })
        .on('mouseleave', function () {
          rowHoverBar.attr('opacity', 0);
          d3.select(this).select('rect').attr('stroke', '#ffffff').attr('stroke-width', 0.75);
          setTooltip(null);
        })
        .on('click', (_, d) => onOpenDepartment(d.row.dept.id));
    }
  }, [
    perspective,
    orderedMetrics,
    datasetMatrix,
    selectedDatasetPair,
    groupMatrix,
    selectedGroupPair,
    deptProfileRows,
    method,
    thresholdMode,
    cellStyle,
    labelMode,
    lang,
    onSelectDatasetPair,
    onSelectGroupPair,
    onOpenDepartment,
  ]);

  const groupMetricOptions = useMemo(
    () => allMetrics.filter((m) => GROUP_MATRIX_METRIC_IDS.includes(m.id)),
    [allMetrics]
  );

  return (
    <div className="space-y-3 p-3.5 sm:p-4">
      {/* Compact Single-Row Matrix Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2 pb-2.5 border-b border-[#d3e1ed]">
        <div
          role="tablist"
          aria-label={t(lang, 'Correlation matrix perspective', 'Perspective de la matrice')}
          className="inline-flex items-center gap-0.5 p-1 bg-[#eaf3fb] border border-[#b9cad8] rounded-md shrink-0 max-w-full overflow-x-auto"
        >
          {(
            [
              { id: 'datasets', en: 'Datasets × Datasets', fr: 'Jeux × Jeux' },
              { id: 'groups', en: 'Groups × Groups', fr: 'Groupes × Groupes' },
              { id: 'departments', en: 'Orgs × Datasets', fr: 'Org. × Jeux' },
            ] as const
          ).map((tab) => {
            const active = perspective === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangePerspective(tab.id)}
                className={`px-3 py-1.5 text-sm font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#2D6099] text-white'
                    : 'text-[#2d4d65] hover:text-[#173044]'
                }`}
              >
                {lang === 'fr' ? tab.fr : tab.en}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          {perspective !== 'departments' && (
            <div className="inline-flex items-center p-0.5 bg-[#eaf3fb] border border-[#b9cad8] rounded-md">
              <button
                type="button"
                onClick={() => setLabelMode('words')}
                aria-pressed={labelMode === 'words'}
                className={`px-2.5 py-1 text-sm font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                  labelMode === 'words'
                    ? 'bg-[#083c6b] text-white'
                    : 'text-[#2d4d65] hover:text-[#173044]'
                }`}
              >
                {t(lang, 'Plain Words', 'Mots simples')}
              </button>
              <button
                type="button"
                onClick={() => setLabelMode('numbers')}
                aria-pressed={labelMode === 'numbers'}
                className={`px-2.5 py-1 text-sm font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                  labelMode === 'numbers'
                    ? 'bg-[#083c6b] text-white'
                    : 'text-[#2d4d65] hover:text-[#173044]'
                }`}
              >
                {t(lang, 'Numbers', 'Chiffres')}
              </button>
            </div>
          )}

          {perspective !== 'departments' && (
            <label className="inline-flex items-center gap-1.5 text-[#2d4d65]">
              <span className="font-semibold">{t(lang, 'Compare:', 'Calcul :')}</span>
              <select
                aria-label={t(lang, 'Comparison calculation style', 'Mode de calcul du lien')}
                value={method}
                onChange={(e) => onChangeMethod(e.target.value as CorrelationMethod)}
                className="h-9 bg-white border border-[#b9cad8] rounded-md px-2.5 text-sm font-semibold text-[#173044] cursor-pointer"
              >
                <option value="pearson">{t(lang, 'Standard link', 'Lien standard')}</option>
                <option value="spearman">{t(lang, 'Rank-order link', 'Lien par rang')}</option>
              </select>
            </label>
          )}

          {perspective === 'groups' && (
            <label className="inline-flex items-center gap-1.5 text-[#2d4d65]">
              <span className="font-semibold">{t(lang, 'Measure:', 'Mesure :')}</span>
              <select
                id="group-matrix-dataset-select"
                value={groupMetricId}
                onChange={(e) => onChangeGroupMetricId(e.target.value)}
                className="h-9 bg-white border border-[#2D6099] rounded-md px-2.5 text-sm font-semibold text-[#173044] cursor-pointer max-w-[260px]"
              >
                {groupMetricOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {lang === 'fr' ? m.shortLabelFr : m.shortLabel}
                  </option>
                ))}
              </select>
            </label>
          )}

          {perspective === 'departments' && (
            <>
              <select
                aria-label={t(lang, 'Sort departments', 'Trier les ministères')}
                value={deptSort}
                onChange={(e) => setDeptSort(e.target.value as DeptProfileSort)}
                className="h-9 bg-white border border-[#b9cad8] rounded-md px-2.5 text-sm font-semibold text-[#173044] cursor-pointer"
              >
                <option value="barrier">{t(lang, 'Steepest barriers', 'Obstacles cumulés')}</option>
                <option value="best">{t(lang, 'Strongest outcomes', 'Meilleurs résultats')}</option>
                <option value="employees">{t(lang, 'Largest workforce', 'Plus grand effectif')}</option>
                <option value="name">{t(lang, 'Alphabetical (A–Z)', 'Alphabétique (A–Z)')}</option>
              </select>

              <select
                aria-label={t(lang, 'Number of departments shown', 'Nombre de ministères affichés')}
                value={deptLimit}
                onChange={(e) => setDeptLimit(Number(e.target.value))}
                className="h-9 bg-white border border-[#b9cad8] rounded-md px-2.5 text-sm font-semibold text-[#173044] cursor-pointer"
              >
                <option value={15}>15 {t(lang, 'rows', 'lignes')}</option>
                <option value={20}>20 {t(lang, 'rows', 'lignes')}</option>
                <option value={35}>35 {t(lang, 'rows', 'lignes')}</option>
                <option value={75}>{t(lang, 'All 75', 'Tous (75)')}</option>
              </select>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowCustomize((v) => !v)}
            aria-expanded={showCustomize}
            className={`inline-flex items-center gap-1.5 h-9 px-3 text-sm font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              showCustomize || activeFamilies.length < ALL_DATASET_FAMILIES.length || thresholdMode !== 'all'
                ? 'bg-[#2D6099] text-white border-[#2D6099]'
                : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
            }`}
          >
            <span>
              {t(lang, 'Datasets', 'Jeux de données')} ({activeFamilies.length}/{ALL_DATASET_FAMILIES.length})
            </span>
            {showCustomize ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            aria-expanded={showGuide}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-sm font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-md cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'How to read', 'Aide')}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadMatrixCsv}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-sm font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'CSV', 'CSV')}</span>
          </button>
        </div>
      </div>

      {/* Expandable Customize Drawer (Dataset Families, Sort, Threshold, Display Style) */}
      {showCustomize && (
        <div className="space-y-3 bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3.5 text-sm">
          {perspective !== 'departments' && (
            <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-[#d3e1ed]">
              {perspective === 'datasets' && (
                <label className="inline-flex items-center gap-1.5 text-[#2d4d65]">
                  <span className="font-medium">{t(lang, 'Order:', 'Tri :')}</span>
                  <select
                    aria-label={t(lang, 'Matrix sort order', 'Ordre de la matrice')}
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as MatrixSortMode)}
                    className="bg-white border border-[#b9cad8] rounded px-2 py-1 text-xs font-semibold text-[#173044] cursor-pointer"
                  >
                    <option value="family">{t(lang, 'Dataset Family', 'Famille de données')}</option>
                    <option value="cluster">{t(lang, 'Cluster Similar', 'Regrouper similaires')}</option>
                    <option value="strength">{t(lang, 'Strongest First', 'Liens les plus forts')}</option>
                  </select>
                </label>
              )}

              <label className="inline-flex items-center gap-1.5 text-[#2d4d65]">
                <span className="font-medium">{t(lang, 'Threshold:', 'Seuil :')}</span>
                <select
                  aria-label={t(lang, 'Correlation filter threshold', 'Filtre de seuil')}
                  value={thresholdMode}
                  onChange={(e) => setThresholdMode(e.target.value as MatrixThresholdMode)}
                  className="bg-white border border-[#b9cad8] rounded px-2 py-1 text-xs font-semibold text-[#173044] cursor-pointer"
                >
                  <option value="all">{t(lang, 'All pairs', 'Toutes les paires')}</option>
                  <option value="moderate">|r| ≥ 0.30</option>
                  <option value="significant">{t(lang, 'Reliable (p < 0.05)', 'Fiable (p < 0,05)')}</option>
                </select>
              </label>

              <div className="inline-flex items-center p-0.5 bg-[#eaf3fb] border border-[#b9cad8] rounded">
                <button
                  type="button"
                  onClick={() => setCellStyle('heatmap')}
                  aria-pressed={cellStyle === 'heatmap'}
                  className={`px-2 py-1 text-[11px] font-medium rounded-xs cursor-pointer whitespace-nowrap ${
                    cellStyle === 'heatmap'
                      ? 'bg-[#2D6099] text-white font-semibold'
                      : 'text-[#2d4d65] hover:text-[#173044]'
                  }`}
                >
                  {t(lang, 'Heatmap', 'Chaleur')}
                </button>
                <button
                  type="button"
                  onClick={() => setCellStyle('bubbles')}
                  aria-pressed={cellStyle === 'bubbles'}
                  className={`px-2 py-1 text-[11px] font-medium rounded-xs cursor-pointer whitespace-nowrap ${
                    cellStyle === 'bubbles'
                      ? 'bg-[#2D6099] text-white font-semibold'
                      : 'text-[#2d4d65] hover:text-[#173044]'
                  }`}
                >
                  {t(lang, 'Bubbles', 'Bulles')}
                </button>
              </div>

              <div className="inline-flex items-center p-0.5 bg-[#eaf3fb] border border-[#b9cad8] rounded">
                <button
                  type="button"
                  onClick={() => setLabelMode('numbers')}
                  aria-pressed={labelMode === 'numbers'}
                  className={`px-2 py-1 text-[11px] font-medium rounded-xs cursor-pointer whitespace-nowrap ${
                    labelMode === 'numbers'
                      ? 'bg-[#2D6099] text-white font-semibold'
                      : 'text-[#2d4d65] hover:text-[#173044]'
                  }`}
                >
                  {t(lang, 'Numbers', 'Chiffres')}
                </button>
                <button
                  type="button"
                  onClick={() => setLabelMode('words')}
                  aria-pressed={labelMode === 'words'}
                  className={`px-2 py-1 text-[11px] font-medium rounded-xs cursor-pointer whitespace-nowrap ${
                    labelMode === 'words'
                      ? 'bg-[#2D6099] text-white font-semibold'
                      : 'text-[#2d4d65] hover:text-[#173044]'
                  }`}
                >
                  {t(lang, 'Plain Words', 'Mots simples')}
                </button>
              </div>
            </div>
          )}

          {perspective !== 'groups' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-[#173044]">
                    {t(lang, 'Dataset presets:', 'Ensembles :')}
                  </span>
                  {DATASET_PRESETS.map((preset) => {
                    const isExact =
                      preset.families.length === activeFamilies.length &&
                      preset.families.every((f) => activeFamilies.includes(f));
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onChangeFamilies([...preset.families])}
                        className={`px-2 py-0.5 text-[11px] font-medium rounded border transition-colors cursor-pointer whitespace-nowrap ${
                          isExact
                            ? 'bg-[#083c6b] text-white border-[#083c6b]'
                            : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099]'
                        }`}
                      >
                        {lang === 'fr' ? preset.fr : preset.en}
                      </button>
                    );
                  })}
                </div>
                <div className="text-[#486174] tabular-nums">
                  {perspective === 'datasets'
                    ? t(
                        lang,
                        `${orderedMetrics.length} metrics · ${summaryCounts.strongPairs} links ≥ 0.30 · ${summaryCounts.sigPairs} reliable`,
                        `${orderedMetrics.length} indicateurs · ${summaryCounts.strongPairs} liens ≥ 0,30 · ${summaryCounts.sigPairs} fiables`
                      )
                    : t(
                        lang,
                        `${deptProfileRows.length} orgs × ${orderedMetrics.length} datasets`,
                        `${deptProfileRows.length} org. × ${orderedMetrics.length} jeux`
                      )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {ALL_DATASET_FAMILIES.map((fam) => {
                  const checked = activeFamilies.includes(fam);
                  const meta = FAMILY_META[fam];
                  const metricCount = allMetrics.filter((m) => m.family === fam).length;
                  return (
                    <button
                      key={fam}
                      type="button"
                      aria-pressed={checked}
                      onClick={() => toggleFamily(fam)}
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border transition-colors cursor-pointer whitespace-nowrap ${
                        checked
                          ? 'bg-white text-[#173044] border-[#2D6099] font-semibold'
                          : 'bg-[#f1f6f9] text-[#7a91a3] border-[#d3e1ed] hover:text-[#2d4d65]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: checked ? meta.color : '#b9cad8' }}
                        aria-hidden="true"
                      />
                      <span>{lang === 'fr' ? meta.fr : meta.en}</span>
                      <span className="text-[10px] text-[#486174] tabular-nums">({metricCount})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Optional 10-Second Helper Disclosure (toggled from inline Help button) */}
      {showGuide && (
        <div className="border border-[#d3e1ed] rounded-lg bg-[#f7fafd] p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs text-[#2d4d65]">
            <div className="bg-white border border-[#d3e1ed] rounded-md p-2.5">
              <div className="font-bold text-[#083c6b] mb-0.5">
                {t(lang, 'Blue squares = rise together', 'Cases bleues = montent ensemble')}
              </div>
              <p className="leading-snug text-[#486174]">
                {t(
                  lang,
                  'When one number is higher in a department, the other is usually higher too. Darker blue means a tighter link.',
                  'Quand un chiffre est élevé dans un ministère, l’autre l’est aussi. Un bleu plus foncé indique un lien plus étroit.'
                )}
              </p>
            </div>
            <div className="bg-white border border-[#d3e1ed] rounded-md p-2.5">
              <div className="font-bold text-[#9c3442] mb-0.5">
                {t(lang, 'Crimson squares = opposite directions', 'Cases rouges = sens opposés')}
              </div>
              <p className="leading-snug text-[#486174]">
                {t(
                  lang,
                  'When one number goes up, the other tends to go down (for example, higher discrimination alongside lower trust in complaints).',
                  'Quand un chiffre monte, l’autre tend à baisser (par exemple, plus de discrimination avec moins de confiance au recours).'
                )}
              </p>
            </div>
            <div className="bg-white border border-[#d3e1ed] rounded-md p-2.5">
              <div className="font-bold text-[#173044] mb-0.5">
                {t(lang, 'Small corner dot = reliable pattern', 'Point en coin = tendance fiable')}
              </div>
              <p className="leading-snug text-[#486174]">
                {t(
                  lang,
                  'A dot in the corner means the pattern is very unlikely to be random chance. Switch to Plain Words in Customize if you prefer words over numbers.',
                  'Un point dans le coin signifie que le lien n’est presque certainement pas dû au hasard. Passez à Mots simples dans Personnaliser au besoin.'
                )}
              </p>
            </div>
            <div className="bg-white border border-[#d3e1ed] rounded-md p-2.5">
              <div className="font-bold text-[#173044] mb-0.5">
                {t(lang, 'Click any square = see every department', 'Cliquez une case = voir les ministères')}
              </div>
              <p className="leading-snug text-[#486174]">
                {t(
                  lang,
                  'Clicking a square opens the scatter chart right below so you can see exactly which departments drive that pattern.',
                  'Cliquer sur une case met à jour le nuage de points juste dessous pour montrer quels ministères expliquent ce lien.'
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Row 3: Interactive D3.js SVG Matrix Canvas + Dynamic Floating Tooltip */}
      <div
        ref={containerRef}
        className="relative overflow-x-auto border border-[#d3e1ed] rounded-lg bg-white p-2 sm:p-3"
      >
        <svg
          ref={svgRef}
          data-testid="d3-correlation-matrix-svg"
          data-perspective={perspective}
          data-method={method}
          data-label-mode={labelMode}
          data-metrics-count={orderedMetrics.length}
          role="region"
          aria-label={t(
            lang,
            'Interactive D3.js GC Equity correlation matrix',
            'Matrice interactive D3.js des corrélations Équité-GC'
          )}
        />

        {tooltip && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute z-20 w-[300px] bg-[#173044] text-white rounded-lg shadow-lg p-3.5 text-sm space-y-1.5 border border-[#2D6099]"
            style={{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }}
          >
            <div className="font-bold text-white leading-snug">{tooltip.title}</div>
            <div className="text-xs text-[#d3e3f2] leading-snug">{tooltip.subtitle}</div>
            <div className="pt-1 border-t border-[#2D6099]/60 flex items-center justify-between gap-2 font-semibold tabular-nums">
              <span>{tooltip.primaryStat}</span>
            </div>
            <div className="text-xs text-[#8db1d6] tabular-nums">{tooltip.secondaryStat}</div>
            <p className="text-xs text-[#eaf3fb] leading-snug pt-0.5">{tooltip.plainNote}</p>
          </div>
        )}
      </div>

      {/* Row 4: Diverging Color Legend & Plain-Language Reading Key */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[#385063]">
        <span>
          {perspective === 'departments'
            ? t(
                lang,
                'Red and blue show less and more favourable results relative to the unweighted average of reporting organizations. Select a department to see its profile.',
                'Le rouge et le bleu indiquent des résultats moins ou plus favorables que la moyenne non pondérée des organismes déclarants. Sélectionnez un ministère pour consulter son profil.'
              )
            : t(
                lang,
                'Blue = rise together (+1.0) · Crimson = move oppositely (−1.0) · Corner dot = p < 0.01 before adjusting for multiple comparisons · Click any cell to plot departments below.',
                'Bleu = évoluent ensemble (+1,0) · Rouge = sens opposé (−1,0) · Point en coin = p < 0,01 avant correction pour comparaisons multiples · Cliquez sur une cellule pour tracer les ministères.'
              )}
        </span>

        <div className="flex items-center gap-2 font-semibold text-[#173044] tabular-nums">
          <span>{perspective === 'departments' ? '−2.5 SD' : '−1.0'}</span>
          <div
            aria-hidden="true"
            className="w-32 h-2.5 rounded-xs border border-[#b9cad8]"
            style={{
              background:
                perspective === 'departments'
                  ? 'linear-gradient(90deg, #083c6b 0%, #2D6099 25%, #f1f6f9 50%, #B23844 75%, #7f232e 100%)'
                  : 'linear-gradient(90deg, #7f232e 0%, #B23844 25%, #f1f6f9 50%, #2D6099 75%, #083c6b 100%)',
            }}
          />
          <span>{perspective === 'departments' ? '+2.5 SD' : '+1.0'}</span>
        </div>
      </div>
    </div>
  );
}
