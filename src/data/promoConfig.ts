export type StudioFormat = '9:16' | '16:9';
export type StudioPreset = '35s' | '55s';
export type VerticalPackId = 'gaming' | 'turf' | 'salon';

export interface PlanPricing {
  key: 'arcade' | 'vr' | 'other_games' | 'others';
  name: string;
  unitLabel: string;
  monthlyPrice: number;
  oneTimePrice: number;
  counterAddonMonthly: number;
  counterAddonOneTime: number;
}

/** Exact plan pricing sourced verbatim from the repository's original index.html CONFIG block */
export const NOVABOOK_PLANS: PlanPricing[] = [
  {
    key: 'arcade',
    name: 'Game Arcade',
    unitLabel: 'Stations / Consoles',
    monthlyPrice: 499,
    oneTimePrice: 2000,
    counterAddonMonthly: 299,
    counterAddonOneTime: 1500,
  },
  {
    key: 'vr',
    name: 'VR Games',
    unitLabel: 'VR Pods / Arenas',
    monthlyPrice: 599,
    oneTimePrice: 2500,
    counterAddonMonthly: 299,
    counterAddonOneTime: 1500,
  },
  {
    key: 'other_games',
    name: 'Other Games',
    unitLabel: 'Courts / Tables',
    monthlyPrice: 499,
    oneTimePrice: 2000,
    counterAddonMonthly: 299,
    counterAddonOneTime: 1500,
  },
  {
    key: 'others',
    name: 'Others',
    unitLabel: 'Services / Rooms',
    monthlyPrice: 399,
    oneTimePrice: 1800,
    counterAddonMonthly: 299,
    counterAddonOneTime: 1500,
  },
];

export const STANDALONE_COUNTER_MONTHLY = 499;

export interface VerticalPack {
  id: VerticalPackId;
  label: string;
  shortLabel: string;
  brandName: string;
  cityTag: string;
  primaryPlanKey: PlanPricing['key'];
  unitTypePlural: string;
  units: Array<{ code: string; name: string; hourlyRate: number; state: 'free' | 'busy' | 'selected' }>;
  selectedUnitCode: string;
  selectedUnitName: string;
  slotLabel: string;
  durationHours: number;
  playerCountLabel: string;
  baseRatePerHour: number; // total for selected slot configuration
  bookingTotal: number; // baseRatePerHour * durationHours
  passCode: string;
  customerName: string;
  walkInName: string;
  walkInSecondary: string;
  addons: Array<{ label: string; price: number }>;
  activeAddonIndex: number;
  timerStartSeconds: number; // e.g. 00:42:18 = 2538
  pushTitle: string;
  pushBody: string;
  pushTime: string;
  scene1Hook: { prefix: string; strike: string; suffix: string };
  scene2Headline: { line1: string; accent: string };
  scene3Headline: { line1: string; accent: string };
  scene4Headline: { line1: string; accent: string };
  planToggleHeadline: { line1: string; accent: string };
  passSyncHeadline: { line1: string; accent: string };
  eclipseHeadline: { line1: string; accent: string };
  endCardTag: string;
}

export const VERTICAL_PACKS: Record<VerticalPackId, VerticalPack> = {
  gaming: {
    id: 'gaming',
    label: 'Gaming Lounge / PS5',
    shortLabel: 'Gaming / PS5',
    brandName: 'Respawn Arena',
    cityTag: 'Bengaluru · 4K QLED Bays',
    primaryPlanKey: 'arcade',
    unitTypePlural: 'Consoles',
    units: [
      { code: 'S1', name: 'PS5 Bay 01', hourlyRate: 140, state: 'selected' },
      { code: 'S2', name: 'PS5 Bay 02', hourlyRate: 140, state: 'busy' },
      { code: 'S3', name: 'PS5 Bay 03', hourlyRate: 140, state: 'free' },
      { code: 'S4', name: 'Sim Rig 04', hourlyRate: 180, state: 'free' },
    ],
    selectedUnitCode: 'S1',
    selectedUnitName: 'PS5 Bay 01',
    slotLabel: '6:00 PM',
    durationHours: 2,
    playerCountLabel: '2p',
    baseRatePerHour: 140,
    bookingTotal: 280,
    passCode: 'NB-K4M92P',
    customerName: 'Arjun',
    walkInName: 'Rohan',
    walkInSecondary: 'Kabir',
    addons: [
      { label: 'Cold Drink', price: 40 },
      { label: 'Snack Pack', price: 50 },
      { label: 'Extra Pad', price: 60 },
    ],
    activeAddonIndex: 1,
    timerStartSeconds: 42 * 60 + 18,
    pushTitle: 'New Booking · PS5 Bay 02',
    pushBody: '₹280 — 6:00 PM · Arjun (2p · 2 hr)',
    pushTime: 'now',
    scene1Hook: {
      prefix: 'Still tracking slots on',
      strike: 'calls & notebooks?',
      suffix: '',
    },
    scene2Headline: {
      line1: 'Customers book.',
      accent: 'Slots lock live.',
    },
    scene3Headline: {
      line1: 'Live timers. Add-ons.',
      accent: 'Instant UPI QR.',
    },
    scene4Headline: {
      line1: 'Know every booking.',
      accent: 'Instantly.',
    },
    planToggleHeadline: {
      line1: 'Rent monthly.',
      accent: 'Or own it once.',
    },
    passSyncHeadline: {
      line1: 'Instant sync.',
      accent: 'Zero confusion.',
    },
    eclipseHeadline: {
      line1: 'Porcelain light.',
      accent: 'Obsidian dark.',
    },
    endCardTag: 'PS5 Lounges · Arcades · VR Pods',
  },
  turf: {
    id: 'turf',
    label: 'Turf / Sports',
    shortLabel: 'Turf / Sports',
    brandName: 'Crestline Turf',
    cityTag: 'Pune · Floodlit 7-a-side',
    primaryPlanKey: 'other_games',
    unitTypePlural: 'Courts',
    units: [
      { code: 'T1', name: 'Turf Court A', hourlyRate: 900, state: 'selected' },
      { code: 'T2', name: 'Turf Court B', hourlyRate: 900, state: 'busy' },
      { code: 'C1', name: 'Box Cricket 01', hourlyRate: 750, state: 'free' },
      { code: 'P1', name: 'Pickleball 01', hourlyRate: 450, state: 'free' },
    ],
    selectedUnitCode: 'T1',
    selectedUnitName: 'Turf Court A',
    slotLabel: '7:00 PM',
    durationHours: 1,
    playerCountLabel: '14p',
    baseRatePerHour: 900,
    bookingTotal: 900,
    passCode: 'NB-T7R41K',
    customerName: 'Kabir',
    walkInName: 'Arjun',
    walkInSecondary: 'Sneha',
    addons: [
      { label: 'Water Crate', price: 120 },
      { label: 'Bibs Set', price: 100 },
      { label: 'Match Ball', price: 150 },
    ],
    activeAddonIndex: 0,
    timerStartSeconds: 38 * 60 + 44,
    pushTitle: 'New Booking · Turf Court B',
    pushBody: '₹900 — 7:00 PM · Kabir (14p · 1 hr)',
    pushTime: 'now',
    scene1Hook: {
      prefix: 'Still managing turf on',
      strike: 'calls & notebooks?',
      suffix: '',
    },
    scene2Headline: {
      line1: 'Teams pick slots.',
      accent: 'Courts lock live.',
    },
    scene3Headline: {
      line1: 'Match timers. Gear.',
      accent: 'Instant UPI QR.',
    },
    scene4Headline: {
      line1: 'Know every match.',
      accent: 'Instantly.',
    },
    planToggleHeadline: {
      line1: 'Rent monthly.',
      accent: 'Or own it once.',
    },
    passSyncHeadline: {
      line1: 'Instant sync.',
      accent: 'Zero confusion.',
    },
    eclipseHeadline: {
      line1: 'Porcelain light.',
      accent: 'Obsidian dark.',
    },
    endCardTag: 'Turfs · Badminton · Pickleball',
  },
  salon: {
    id: 'salon',
    label: 'Salon / Studio',
    shortLabel: 'Salon / Studio',
    brandName: 'Kora Studio',
    cityTag: 'Mumbai · Hair & Grooming',
    primaryPlanKey: 'others',
    unitTypePlural: 'Chairs',
    units: [
      { code: 'C1', name: 'Chair 01 · Cut', hourlyRate: 450, state: 'selected' },
      { code: 'C2', name: 'Chair 02 · Style', hourlyRate: 600, state: 'busy' },
      { code: 'R1', name: 'Spa Suite 01', hourlyRate: 1200, state: 'free' },
      { code: 'C3', name: 'Chair 03 · Beard', hourlyRate: 300, state: 'free' },
    ],
    selectedUnitCode: 'C1',
    selectedUnitName: 'Chair 01 · Cut',
    slotLabel: '5:30 PM',
    durationHours: 1,
    playerCountLabel: '1 guest',
    baseRatePerHour: 450,
    bookingTotal: 450,
    passCode: 'NB-S9V28M',
    customerName: 'Sneha',
    walkInName: 'Rohan',
    walkInSecondary: 'Arjun',
    addons: [
      { label: 'Hair Wash', price: 150 },
      { label: 'Head Massage', price: 200 },
      { label: 'Serum Finish', price: 120 },
    ],
    activeAddonIndex: 1,
    timerStartSeconds: 26 * 60 + 12,
    pushTitle: 'New Booking · Chair 02 · Style',
    pushBody: '₹450 — 5:30 PM · Sneha (1 hr)',
    pushTime: 'now',
    scene1Hook: {
      prefix: 'Still booking chairs on',
      strike: 'calls & notebooks?',
      suffix: '',
    },
    scene2Headline: {
      line1: 'Clients book fast.',
      accent: 'Chairs lock live.',
    },
    scene3Headline: {
      line1: 'Service timer. Care.',
      accent: 'Instant UPI QR.',
    },
    scene4Headline: {
      line1: 'Know every visit.',
      accent: 'Instantly.',
    },
    planToggleHeadline: {
      line1: 'Rent monthly.',
      accent: 'Or own it once.',
    },
    passSyncHeadline: {
      line1: 'Instant sync.',
      accent: 'Zero confusion.',
    },
    eclipseHeadline: {
      line1: 'Porcelain light.',
      accent: 'Obsidian dark.',
    },
    endCardTag: 'Salons · Studios · Wellness',
  },
};

export interface TimelineBeat {
  id:
    | 'hook'
    | 'booking'
    | 'pos'
    | 'push'
    | 'plans'
    | 'passSync'
    | 'eclipse'
    | 'endCard';
  label: string;
  startMs: number;
  endMs: number;
}

export const TIMELINE_35S: TimelineBeat[] = [
  { id: 'hook', label: 'Hook', startMs: 0, endMs: 3500 },
  { id: 'booking', label: 'Booking', startMs: 3500, endMs: 10000 },
  { id: 'pos', label: 'Counter POS', startMs: 10000, endMs: 17500 },
  { id: 'push', label: 'Push Alert', startMs: 17500, endMs: 22000 },
  { id: 'eclipse', label: 'Glass Eclipse', startMs: 22000, endMs: 28500 },
  { id: 'endCard', label: 'End Card', startMs: 28500, endMs: 35000 },
];

export const TIMELINE_55S: TimelineBeat[] = [
  { id: 'hook', label: 'Hook', startMs: 0, endMs: 3500 },
  { id: 'booking', label: 'Booking', startMs: 3500, endMs: 10500 },
  { id: 'pos', label: 'Counter POS', startMs: 10500, endMs: 18500 },
  { id: 'push', label: 'Push Alert', startMs: 18500, endMs: 23500 },
  { id: 'plans', label: 'Plan Toggle', startMs: 23500, endMs: 31500 },
  { id: 'passSync', label: 'Pass Sync', startMs: 31500, endMs: 40000 },
  { id: 'eclipse', label: 'Glass Eclipse', startMs: 40000, endMs: 47500 },
  { id: 'endCard', label: 'End Card', startMs: 47500, endMs: 55000 },
];

export function getTimeline(preset: StudioPreset): TimelineBeat[] {
  return preset === '35s' ? TIMELINE_35S : TIMELINE_55S;
}

export function getTotalDurationMs(preset: StudioPreset): number {
  return preset === '35s' ? 35000 : 55000;
}

export function getActiveBeat(preset: StudioPreset, elapsedMs: number): TimelineBeat {
  const beats = getTimeline(preset);
  for (let i = beats.length - 1; i >= 0; i--) {
    if (elapsedMs >= beats[i].startMs) return beats[i];
  }
  return beats[0];
}

/* Deterministic math & easing utilities for 60fps master-clock animation */
export function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

export function segProgress(elapsed: number, start: number, end: number): number {
  if (end <= start) return elapsed >= end ? 1 : 0;
  return clamp01((elapsed - start) / (end - start));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeOutQuart(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 4);
}

export function easeOutQuint(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 5);
}

export function easeInOutQuart(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Gentle critically-damped slight-overshoot spring curve for taps & pop-out cards */
export function springOut(t: number, overshoot = 1.25): number {
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  const c1 = overshoot;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function formatINR(amount: number): string {
  return '₹' + Math.round(amount).toLocaleString('en-IN');
}

export function formatTimeMMSS(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

export function formatScrubTime(ms: number): string {
  const totalSec = ms / 1000;
  return `${totalSec.toFixed(1)}s`;
}

/** Deterministic hex color lerp for smooth Porcelain <-> Obsidian studio cross-fade */
export function lerpHex(hexA: string, hexB: string, t: number): string {
  const x = clamp01(t);
  const a = hexA.replace('#', '');
  const b = hexB.replace('#', '');
  const ar = parseInt(a.slice(0, 2), 16);
  const ag = parseInt(a.slice(2, 4), 16);
  const ab = parseInt(a.slice(4, 6), 16);
  const br = parseInt(b.slice(0, 2), 16);
  const bg = parseInt(b.slice(2, 4), 16);
  const bb = parseInt(b.slice(4, 6), 16);
  const rr = Math.round(lerp(ar, br, x));
  const rg = Math.round(lerp(ag, bg, x));
  const rb = Math.round(lerp(ab, bb, x));
  return `rgb(${rr}, ${rg}, ${rb})`;
}
