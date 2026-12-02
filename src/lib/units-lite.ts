import type { UnitLite } from '../components/BuildingIndex';
import { availability, bathsLabel, formatRent, isPlaceholder, sqftLabel, typeBySlug, units } from './data';

/** Serializable unit data for the Preact islands. */
export function unitsLite(): UnitLite[] {
  return units.map((u) => {
    const t = typeBySlug(u.type)!;
    const a = availability(u);
    return {
      unit: u.unit,
      type: u.type,
      typeName: t.name,
      shortName: t.shortName,
      floor: u.floor,
      beds: u.beds,
      bedsLabel: t.bedsLabel,
      baths: bathsLabel(u.baths),
      sqft: sqftLabel(u, t),
      sqftPlaceholder: u.sqft === null && isPlaceholder(t.sqftRange),
      rent: u.rent,
      rentLabel: formatRent(u.rent),
      status: u.status,
      availKind: a.kind,
      availLabel: a.label,
      availableDate: u.availableDate,
      exposure: u.exposure,
      href: `/residences/${u.type}?unit=${u.unit}`,
      tourHref: `/tour?type=${u.type}&unit=${u.unit}`,
      penthouse: t.penthouse,
    };
  });
}
