import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countActiveSecondaryFilters,
  getSectionForView,
  getThemeSections,
  hasAnyActiveFilter,
  isSubTabActive,
  NAV_SECTIONS,
  shouldShowGlobalFilterBar,
  shouldShowMatrixKpiSummary,
} from './navigation';
import { DashboardFilters, ViewTab } from '../types/equity';
import { EvidenceTabId } from './userFriendlyTools';

const ALL_VIEW_TABS: ViewTab[] = [
  'home',
  'overview',
  'stories',
  'datasets',
  'builder',
  'investigate',
  'conclusions',
  'bias',
  'spatial',
  'predictive',
  'matrix',
  'salary-di',
  'barriers',
  'timelines',
  'branches',
];

const ALL_EVIDENCE_TABS: EvidenceTabId[] = [
  'canada',
  'austerity',
  'employers',
  'staffing',
  'surveys',
  'justice',
  'additional',
];

const DEFAULT_FILTERS: DashboardFilters = {
  identityGroup: 'all',
  sector: 'All',
  sizeBand: 'All',
  year: 2025,
  search: '',
};

test('every valid ViewTab belongs to exactly one section and there are 5 thematic pillars plus Overview', () => {
  assert.equal(NAV_SECTIONS.length, 6);
  assert.equal(getThemeSections().length, 5);
  for (const view of ALL_VIEW_TABS) {
    const owners = NAV_SECTIONS.filter((s) => s.views.includes(view));
    assert.equal(
      owners.length,
      1,
      `Expected view "${view}" to belong to exactly 1 section, found ${owners.length}`
    );
  }
});

test('every EvidenceTabId is routed to exactly one natural theme without burying datasets', () => {
  for (const evTab of ALL_EVIDENCE_TABS) {
    const owners = NAV_SECTIONS.filter((s) => s.evidenceTabs?.includes(evTab));
    assert.equal(
      owners.length,
      1,
      `Expected evidenceTab "${evTab}" to belong to exactly 1 theme, found ${owners.length}`
    );
  }

  assert.equal(getSectionForView('matrix').id, 'connect');
  assert.equal(getSectionForView('investigate').id, 'connect');
  assert.equal(getSectionForView('stories').id, 'connect');
  assert.equal(getSectionForView('builder').id, 'connect');

  assert.equal(getSectionForView('salary-di').id, 'pay-hiring');
  assert.equal(getSectionForView('datasets', 'staffing').id, 'pay-hiring');
  assert.equal(getSectionForView('datasets', 'austerity').id, 'pay-hiring');

  assert.equal(getSectionForView('overview').id, 'organizations');
  assert.equal(getSectionForView('branches').id, 'organizations');
  assert.equal(getSectionForView('datasets', 'employers').id, 'organizations');

  assert.equal(getSectionForView('barriers').id, 'groups');
  assert.equal(getSectionForView('timelines').id, 'groups');
  assert.equal(getSectionForView('datasets', 'canada').id, 'groups');

  assert.equal(getSectionForView('datasets', 'justice').id, 'rights-data');
  assert.equal(getSectionForView('datasets', 'surveys').id, 'rights-data');
  assert.equal(getSectionForView('datasets', 'additional').id, 'rights-data');
});

test('Barriers & Links is the first theme and Dataset directory is strictly last', () => {
  const themes = getThemeSections();
  assert.equal(themes[0]?.id, 'connect');
  const lastTheme = themes[themes.length - 1];
  assert.equal(lastTheme?.id, 'rights-data');
  const lastSubTab = lastTheme?.subTabs[lastTheme.subTabs.length - 1];
  assert.equal(lastSubTab?.id, 'additional');
  assert.equal(lastSubTab?.view, 'datasets');
  assert.equal(lastSubTab?.evidenceTab, 'additional');
  assert.equal(lastSubTab?.en, 'Dataset directory');
  assert.equal(lastSubTab?.fr, 'Répertoire des jeux de données');
});

test('isSubTabActive distinguishes dataset sub-tabs cleanly', () => {
  const paySection = NAV_SECTIONS.find((s) => s.id === 'pay-hiring')!;
  const staffingSub = paySection.subTabs.find((t) => t.id === 'staffing')!;
  const austeritySub = paySection.subTabs.find((t) => t.id === 'austerity')!;
  assert.equal(isSubTabActive(staffingSub, 'datasets', 'staffing'), true);
  assert.equal(isSubTabActive(staffingSub, 'datasets', 'austerity'), false);
  assert.equal(isSubTabActive(austeritySub, 'datasets', 'austerity'), true);
});

test('filter bar and KPI summary visibility follow focused workspace discipline', () => {
  assert.equal(shouldShowGlobalFilterBar('home'), false);
  assert.equal(shouldShowGlobalFilterBar('salary-di'), false);
  assert.equal(shouldShowGlobalFilterBar('datasets'), false);
  assert.equal(shouldShowGlobalFilterBar('matrix'), true);
  assert.equal(shouldShowGlobalFilterBar('investigate'), true);
  assert.equal(shouldShowGlobalFilterBar('barriers'), true);

  assert.equal(shouldShowMatrixKpiSummary('matrix'), true);
  assert.equal(shouldShowMatrixKpiSummary('investigate'), false);
  assert.equal(shouldShowMatrixKpiSummary('barriers'), false);
  assert.equal(shouldShowMatrixKpiSummary('builder'), false);
});

test('active filter counters accurately reflect default vs customized filters', () => {
  assert.equal(countActiveSecondaryFilters(DEFAULT_FILTERS), 0);
  assert.equal(hasAnyActiveFilter(DEFAULT_FILTERS), false);

  assert.equal(
    countActiveSecondaryFilters({ ...DEFAULT_FILTERS, sector: 'Health & Public Safety', search: 'CBSA' }),
    2
  );
  assert.equal(hasAnyActiveFilter({ ...DEFAULT_FILTERS, identityGroup: 'black' }), true);
  assert.equal(hasAnyActiveFilter({ ...DEFAULT_FILTERS, year: 2021 }), true);
});
