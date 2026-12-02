import siteJson from '../content/site.json';
import unitsJson from '../content/units.json';
import typesJson from '../content/unit-types.json';

export type UnitStatus = 'available' | 'coming-soon' | 'leased';

export interface Unit {
  unit: string;
  type: string;
  floor: number;
  beds: number;
  baths: number | string;
  sqft: number | null;
  exposure: string;
  rent: number | null;
  status: UnitStatus;
  availableDate: string | null;
  planId: string;
  features: string[];
  accessible: boolean;
}

export interface PlanRoom { name: string; dims: string }

export interface UnitType {
  slug: string;
  name: string;
  shortName: string;
  beds: number;
  baths: number | string;
  bedsLabel: string;
  sqftRange: string;
  count: number;
  layouts: number | string;
  summary: string;
  seo: string;
  hero: string;
  gallery: string[];
  plan: { file: string | null; rooms: PlanRoom[] };
  penthouse: boolean;
}

export const site = siteJson;
export const units = unitsJson.units as Unit[];
export const unitsPlaceholder = Boolean((unitsJson as { _placeholder?: boolean })._placeholder);
export const unitTypes = typesJson.types as UnitType[];
export const features = typesJson.features;

export const typeBySlug = (slug: string) => unitTypes.find((t) => t.slug === slug);
export const unitsOfType = (slug: string) => units.filter((u) => u.type === slug);
export const unitsOnFloor = (floor: number) => units.filter((u) => u.floor === floor);
export const penthouseTypes = unitTypes.filter((t) => t.penthouse);
export const standardTypes = unitTypes.filter((t) => !t.penthouse);

export const floors = Array.from(new Set(units.map((u) => u.floor))).sort((a, b) => b - a);

/** Is this value still a bracketed placeholder or missing? */
export const isPlaceholder = (v: unknown): boolean =>
  v === null || v === undefined || (typeof v === 'string' && /\[[^\]]*\]/.test(v));

export const formatRent = (rent: number | null | undefined) =>
  typeof rent === 'number' ? `$${rent.toLocaleString('en-US')}` : '$[X]';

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

export const sqftLabel = (u: Unit, t?: UnitType) =>
  u.sqft ? `${u.sqft.toLocaleString('en-US')} sq ft` : `${t?.sqftRange ?? '[X]'} sq ft`;

export const bathsLabel = (b: number | string) => (typeof b === 'number' ? `${b} bath` : `${b} bath`);

export const floorLabel = (n: number) => (n === site.building.penthouseFloor ? 'Penthouse floor' : `Floor ${n}`);

export const counts = {
  total: units.length,
  plans: unitTypes.length,
  penthouses: units.filter((u) => u.floor === site.building.penthouseFloor).length,
  available: availableCount(),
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
    ? `${page} | ${site.name} | ${site.neighborhood.name} Apartments, Washington, DC`
    : `${site.name}: New Apartments for Rent in ${site.neighborhood.name}, Washington, DC`;
