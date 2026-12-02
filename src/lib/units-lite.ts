import type { UnitLite } from '../components/BuildingIndex';
import { availability, bathsLabel, bedsLabel, floorCode, floorLabel, hasFeature, rentLabel, sqftLabel, typeBySlug, units } from './data';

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
      floorLabel: floorLabel(u.floor),
      floorCode: floorCode(u.floor),
      beds: u.beds,
      bedsLabel: bedsLabel(u.beds),
      baths: bathsLabel(u.baths),
      sqft: u.sqft,
      sqftLabel: sqftLabel(u.sqft),
      rent: u.rent,
      rentLabel: rentLabel(u.rent),
      status: u.status,
      availKind: a.kind,
      availLabel: a.label,
      availableDate: u.availableDate,
      planId: u.planId,
      balcony: hasFeature(u, 'balcony'),
      terrace: hasFeature(u, 'terrace'),
      accessible: u.accessible,
      href: `/residences/${u.type}?unit=${u.unit}`,
      tourHref: `/tour?type=${u.type}&unit=${u.unit}`,
      penthouse: t.penthouse,
    };
  });
}
