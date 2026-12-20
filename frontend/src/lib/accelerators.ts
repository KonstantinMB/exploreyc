/**
 * Date-aware accelerator application promotions (Y Combinator, 20VC, a16z Speedrun, Techstars).
 * Automatically advances past expired batch deadlines and rolls into the next upcoming cycle
 * so application banners never show stale years or closed batches.
 */

export interface AcceleratorProgram {
  id: 'yc' | '20vc' | 'a16z-speedrun' | 'techstars';
  name: string;
  shortTag: string;
  headline: string;
  summary: string;
  terms: string;
  statusLabel: string;
  ctaLabel: string;
  url: string;
  badgeText: string;
  logoSrc?: string;
}

interface DatedCycle {
  batch: string;
  /** End of on-time application day (inclusive, UTC midnight + 1 day buffer) */
  deadlineIso: string;
  displayDeadline: string;
}

// Official published YC 2027/2028 on-time application schedule (ycombinator.com/apply).
const YC_PUBLISHED_CYCLES: DatedCycle[] = [
  { batch: 'Spring 2027', deadlineIso: '2027-02-16T07:59:59Z', displayDeadline: 'Feb 15, 2027' },
  { batch: 'Summer 2027', deadlineIso: '2027-04-27T07:59:59Z', displayDeadline: 'Apr 26, 2027' },
  { batch: 'Fall 2027', deadlineIso: '2027-07-27T07:59:59Z', displayDeadline: 'Jul 26, 2027' },
  { batch: 'Winter 2028', deadlineIso: '2027-11-09T07:59:59Z', displayDeadline: 'Nov 8, 2027' },
];

export function getActiveYcCycle(now: Date = new Date()): {
  batch: string;
  displayDeadline: string;
  daysLeft: number | null;
} {
  const ts = now.getTime();
  for (const cycle of YC_PUBLISHED_CYCLES) {
    const end = Date.parse(cycle.deadlineIso);
    if (ts <= end) {
      const daysLeft = Math.max(0, Math.ceil((end - ts) / 86_400_000));
      return { batch: cycle.batch, displayDeadline: cycle.displayDeadline, daysLeft };
    }
  }

  // Automatic seasonal rollover beyond published table so copy never goes stale.
  const month = now.getUTCMonth(); // 0-11
  const year = now.getUTCFullYear();
  if (month < 2) return { batch: `Spring ${year}`, displayDeadline: 'Rolling · Late Q1', daysLeft: null };
  if (month < 4) return { batch: `Summer ${year}`, displayDeadline: 'Rolling · Late Q2', daysLeft: null };
  if (month < 7) return { batch: `Fall ${year}`, displayDeadline: 'Rolling · Q3', daysLeft: null };
  if (month < 11) return { batch: `Winter ${year + 1}`, displayDeadline: 'Rolling · Q4', daysLeft: null };
  return { batch: `Spring ${year + 1}`, displayDeadline: 'Rolling · Q1', daysLeft: null };
}

export function getActiveAcceleratorPromos(now: Date = new Date()): AcceleratorProgram[] {
  const yc = getActiveYcCycle(now);

  return [
    {
      id: 'yc',
      name: 'Y Combinator',
      shortTag: `YC ${yc.batch}`,
      headline: `Apply to YC ${yc.batch}`,
      summary: 'Standard deal + Demo Day access across 4 annual batches.',
      terms: '$500K standard deal',
      statusLabel:
        yc.daysLeft !== null && yc.daysLeft <= 45
          ? `Due ${yc.displayDeadline} (${yc.daysLeft}d left)`
          : `Deadline ${yc.displayDeadline}`,
      ctaLabel: `Apply — ${yc.batch}`,
      url: 'https://www.ycombinator.com/apply',
      badgeText: 'YC',
      logoSrc: '/yc-logo.png',
    },
    {
      id: '20vc',
      name: '20VC × Project Europe',
      shortTag: '20VC · PROJECT EUROPE',
      headline: 'Apply to 20VC × Project Europe',
      summary: 'Backed by 20VC, Point Nine & Adjacent for European founders 25 & under.',
      terms: '€200K · 6.66% equity',
      statusLabel: 'Rolling cohorts · Open',
      ctaLabel: 'Apply — 20VC',
      url: 'https://projecteurope.co',
      badgeText: '20VC',
    },
    {
      id: 'a16z-speedrun',
      name: 'a16z Speedrun',
      shortTag: 'A16Z SPEEDRUN',
      headline: 'Apply to a16z Speedrun',
      summary: 'Andreessen Horowitz early-stage San Francisco accelerator & residency.',
      terms: 'Up to $1M ($500K SAFE + $500K)',
      statusLabel: 'Rolling · Open',
      ctaLabel: 'Apply — Speedrun',
      url: 'https://speedrun.a16z.com/apply',
      badgeText: 'a16z',
    },
    {
      id: 'techstars',
      name: 'Techstars',
      shortTag: 'TECHSTARS',
      headline: 'Apply to Techstars Accelerators',
      summary: 'Global city & sector mentorship cohorts across North America, Europe & Asia.',
      terms: '$220K investment',
      statusLabel: 'Active cohort windows',
      ctaLabel: 'Apply — Techstars',
      url: 'https://www.techstars.com/accelerators',
      badgeText: 'TS',
    },
  ];
}
