import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import rawSnapshot from '../data/gcEquitySnapshot.json';
import rawRecentUpdates from '../data/partitions/recent-updates-2026.json';
import { GcEquitySnapshot } from '../types/equity';
import { RecentUpdates2026Partition } from './partitionLoader';
import {
  buildCafDepartureSeries,
  buildCareerServiceSeriesForOrg,
  buildGuidedStories,
} from './storytelling';

const snapshot = rawSnapshot as unknown as GcEquitySnapshot;
const recentUpdates = rawRecentUpdates as unknown as RecentUpdates2026Partition;

describe('Guided Storytelling Engine & New 2026 GC Equity Datasets', () => {
  const stories = buildGuidedStories(snapshot, recentUpdates);

  it('builds 6 curated stories with at least 18 total chapters including historic climate shifts', () => {
    assert.equal(stories.length, 6);
    const totalChapters = stories.reduce((sum, s) => sum + s.chapters.length, 0);
    assert.ok(totalChapters >= 18, `Expected >=18 chapters, got ${totalChapters}`);
    const historic = stories.find((s) => s.id === 'historic-climate-shifts');
    assert.ok(historic, 'Story 6 historic-climate-shifts should exist');
    assert.equal(historic.chapters.length, 3);
  });

  it('computes real statistically strong correlations on scatter chapters', () => {
    const scatterChapters = stories
      .flatMap((s) => s.chapters)
      .filter((c) => c.visualKind === 'correlation_scatter');
    assert.ok(scatterChapters.length >= 4);

    const safetyVsDisc = scatterChapters.find((c) => c.id === 'safety-vs-disc');
    assert.ok(safetyVsDisc?.scatter);
    assert.ok(safetyVsDisc.scatter.n >= 50, `Expected n>=50, got ${safetyVsDisc.scatter.n}`);
    assert.ok(
      safetyVsDisc.scatter.r !== null && safetyVsDisc.scatter.r < -0.7,
      `Expected strong negative r, got ${safetyVsDisc.scatter.r}`
    );
    assert.ok(safetyVsDisc.scatter.points.length === safetyVsDisc.scatter.n);

    const biasVsDisc = scatterChapters.find((c) => c.id === 'snps-vs-pses');
    assert.ok(biasVsDisc?.scatter);
    assert.ok(biasVsDisc.scatter.n >= 40);
    assert.ok(biasVsDisc.scatter.r !== null && biasVsDisc.scatter.r > 0.25);
  });

  it('integrates the new 2024 Career Support by Years of Service dataset accurately', () => {
    const series = buildCareerServiceSeriesForOrg(recentUpdates, 'Public Service');
    assert.equal(series.length, 2);
    assert.equal(series[0].points.length, 4);
    assert.equal(series[0].points[0].y, 70);
    assert.equal(series[0].points[2].y, 48);
    assert.equal(series[1].points[0].y, 61);
    assert.equal(series[1].points[3].y, 45);
    assert.ok(recentUpdates.careerByService2024.organizations.length >= 70);
  });

  it('integrates the new Work Arrangement & Shift Work discrimination dataset accurately', () => {
    const rows = recentUpdates.workArrangementDiscrimination2024.rows;
    const shift = rows.find((r) => r.categoryEn === 'Shift worker');
    const nonShift = rows.find((r) => r.categoryEn === 'Non-shift worker');
    assert.equal(shift?.discriminationPct, 15);
    assert.equal(nonShift?.discriminationPct, 9);
  });

  it('integrates CAF Military departure rates with strict military regime notices', () => {
    const regular = buildCafDepartureSeries(recentUpdates, 'regular');
    assert.equal(regular.length, 2);
    const women20 = regular[0].points.find((p) => p.xLabelEn === '20y');
    const men20 = regular[1].points.find((p) => p.xLabelEn === '20y');
    assert.equal(women20?.y, 22.5);
    assert.equal(men20?.y, 17.5);

    const reserve = buildCafDepartureSeries(recentUpdates, 'reserve');
    assert.equal(reserve.length, 2);
    assert.ok(reserve[0].points.length >= 10);

    const cafChapters = stories
      .flatMap((s) => s.chapters)
      .filter((c) => c.id.startsWith('caf-'));
    assert.equal(cafChapters.length, 2);
    for (const ch of cafChapters) {
      assert.ok(ch.regimeNoticeEn && ch.regimeNoticeEn.toLowerCase().includes('military'));
      assert.ok(ch.regimeNoticeFr && ch.regimeNoticeFr.toLowerCase().includes('militaire'));
    }
  });

  it('keeps user-facing bilingual copy completely free of technical survey/dataset codes', () => {
    const bannedJargon = /\b(R113|GC-0\d+|STA_14A|Q65|Q42|Q58|Q81|Q85|Q86|Q87|WFA|CPA|FDR)\b/;
    for (const story of stories) {
      assert.ok(story.titleEn.length > 10 && story.titleFr.length > 10);
      for (const ch of story.chapters) {
        const text = [
          ch.kickerEn,
          ch.kickerFr,
          ch.headlineEn,
          ch.headlineFr,
          ...ch.narrativeEn,
          ...ch.narrativeFr,
          ch.takeawayEn,
          ch.takeawayFr,
          ch.visualTitleEn,
          ch.visualTitleFr,
        ].join(' ');
        assert.equal(
          bannedJargon.test(text),
          false,
          `Found technical jargon in chapter ${ch.id}: ${text.match(bannedJargon)?.[0]}`
        );
      }
    }
  });
});
