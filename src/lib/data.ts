import siteJson from '../content/site.json';
import unitsJson from '../content/units.json';
import typesJson from '../content/unit-types.json';

export type UnitStatus = 'available' | 'coming-soon' | 'leased';

export interface Unit {
  unit: string;
  type: string;
  floor: number;
  beds: number;
  baths: number;
  sqft: number;
  rent: number | null;
  status: UnitStatus;
  availableDate: string | null;
  planId: string;
  features: string[];
  accessible: boolean;
}

export interface Plan { id: string; label: string; sqft: number; units: string[]; rooms: string[] }

export interface UnitType {
  slug: string;
  name: string;
  shortName: string;
  beds: number;
  baths: number;
  bedsLabel: string;
  sqftRange: string;
  sqftMin: number;
  sqftMax: number;
  count: number;
  layouts: number;
  summary: string;
  seo: string;
  hero: string;
  gallery: string[];
  plans: Plan[];
  penthouse: boolean;
}

export const site = siteJson;
export const units = unitsJson.units as Unit[];
export const unitTypes = typesJson.types as UnitType[];
export const features = typesJson.features;

export const typeBySlug = (slug: string) => unitTypes.find((t) => t.slug === slug);
export const unitsOfType = (slug: string) => units.filter((u) => u.type === slug);
export const unitsOnFloor = (floor: number) => units.filter((u) => u.floor === floor);
export const penthouseTypes = unitTypes.filter((t) => t.penthouse);
export const standardTypes = unitTypes.filter((t) => !t.penthouse);
export const allPlans = unitTypes.flatMap((t) => t.plans.map((p) => ({ ...p, type: t })));
export const planById = (id: string) => allPlans.find((p) => p.id === id);

/** Floors top-down: penthouse first, garden level last. */
export const floors = Array.from(new Set(units.map((u) => u.floor))).sort((a, b) => b - a);
export const floorLabels = site.building.floorLabels as Record<string, string>;
export const floorShort = site.building.floorShort as Record<string, string>;
export const floorLabel = (n: number) => floorLabels[String(n)] ?? `Floor ${n}`;
export const floorCode = (n: number) => floorShort[String(n)] ?? String(n).padStart(2, '0');

/** Is this value still a bracketed placeholder or missing? */
export const isPlaceholder = (v: unknown): boolean =>
  v === null || v === undefined || (typeof v === 'string' && /\[[^\]]*\]/.test(v));

export const formatMoney = (n: number) => `$${n.toLocaleString('en-US')}`;
/** "From $2,150/mo" when a rent exists, otherwise a calm "Pricing coming soon". */
export const rentLabel = (rent: number | null | undefined, prefix = 'From ') =>
  typeof rent === 'number' ? `${prefix}${formatMoney(rent)}/mo` : 'Pricing coming soon';

/** Lowest known rent for a type, or null when no unit has a rent yet. */
export function fromRent(slug: string): number | null {
  const rents = unitsOfType(slug).map((u) => u.rent).filter((r): r is number => typeof r === 'number');
  return rents.length ? Math.min(...rents) : null;
}
export const anyRents = units.some((u) => typeof u.rent === 'number');

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function monthLabel(iso: string | null): string | null {
  if (!iso) return null;
  const [y, m] = iso.split('-').map(Number);
  if (!y || !m) return null;
  return `${MONTHS[m - 1]} ${y}`;
}

export function upcomingMonths(count = 12) {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}` };
  });
}

export type AvailabilityKind = 'available' | 'soon' | 'leased';

export function availability(u: Pick<Unit, 'status' | 'availableDate'>): { kind: AvailabilityKind; label: string } {
  if (u.status === 'leased') return { kind: 'leased', label: 'Leased' };
  const month = monthLabel(u.availableDate);
  if (u.status === 'coming-soon') return { kind: 'soon', label: month ? `Available ${month}` : 'Coming soon' };
  if (u.availableDate && new Date(u.availableDate) > new Date()) return { kind: 'soon', label: `Available ${month}` };
  return { kind: 'available', label: 'Available now' };
}

export const availableCount = (slug?: string) =>
  units.filter((u) => (slug ? u.type === slug : true) && u.status !== 'leased').length;

export const sqftLabel = (n: number) => `${n.toLocaleString('en-US')} sq ft`;
export const bedsLabel = (beds: number) => (beds === 0 ? 'Studio' : `${beds} bed`);
export const bathsLabel = (b: number) => `${b} bath`;
export const hasFeature = (u: Unit, f: string) => u.features.includes(f);

export const counts = {
  total: units.length,
  types: unitTypes.length,
  layouts: allPlans.length,
  penthouses: units.filter((u) => u.floor === site.building.penthouseFloor).length,
  available: availableCount(),
  accessible: units.filter((u) => u.accessible).length,
  balconies: units.filter((u) => hasFeature(u, 'balcony')).length,
  floors: floors.length,
};

export const nav = [
  { href: '/residences', label: 'Residences' },
  { href: '/penthouses', label: 'Penthouses' },
  { href: '/building', label: 'Building' },
  { href: '/neighborhood', label: 'Neighborhood' },
  { href: '/gallery', label: 'Gallery' },
];

export const legalNav = [
  { href: '/fair-housing', label: 'Fair housing' },
  { href: '/accessibility', label: 'Accessibility' },
  { href: '/privacy', label: 'Privacy' },
];

export const pageTitle = (page?: string) =>
  page
    ? `${page} | ${site.name} | ${site.neighborhood.name}, Washington, DC`
    : `${site.name}: New Apartments for Rent in ${site.neighborhood.name}, Washington, DC`;
