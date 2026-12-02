import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import BuildingIndex, { AvailabilityTag, type UnitLite } from './BuildingIndex';

export interface TypeOption { slug: string; name: string; shortName: string; beds: number; penthouse: boolean }
export interface PlanThumb { src: string; alt: string }

interface Props {
  units: UnitLite[];
  floors: number[];
  floorLabels: Record<string, string>;
  floorShort: Record<string, string>;
  penthouseFloor: number;
  gardenFloor: number;
  types: TypeOption[];
  /** Plan drawing per layout code (A1, B2 ...), when available. */
  plans: Record<string, PlanThumb>;
  anyRents: boolean;
  months: { value: string; label: string }[];
  disclaimer: string;
}

interface Filters { type: string; beds: string; floor: number | null; maxPrice: string; by: string; features: string[]; sort: 'floor' | 'price' | 'size' }

const DEFAULTS: Filters = { type: '', beds: '', floor: null, maxPrice: '', by: '', features: [], sort: 'floor' };

function readUrl(): Filters {
  if (typeof location === 'undefined') return DEFAULTS;
  const p = new URLSearchParams(location.search);
  const floor = p.get('floor');
  const sort = p.get('sort');
  return {
    type: p.get('type') ?? '',
    beds: p.get('beds') ?? '',
    floor: floor !== null && floor !== '' ? Number(floor) : null,
    maxPrice: p.get('maxPrice') ?? '',
    by: p.get('by') ?? '',
    features: (p.get('features') ?? '').split(',').filter(Boolean),
    sort: sort === 'price' || sort === 'size' ? sort : 'floor',
  };
}

function writeUrl(f: Filters) {
  const p = new URLSearchParams();
  if (f.type) p.set('type', f.type);
  if (f.beds !== '') p.set('beds', f.beds);
  if (f.floor !== null) p.set('floor', String(f.floor));
  if (f.maxPrice) p.set('maxPrice', f.maxPrice);
  if (f.by) p.set('by', f.by);
  if (f.features.length) p.set('features', f.features.join(','));
  if (f.sort !== 'floor') p.set('sort', f.sort);
  const qs = p.toString();
  history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}`);
}

export default function UnitFinder(props: Props) {
  const { units, floors, floorLabels, floorShort, penthouseFloor, gardenFloor, types, plans, anyRents, months, disclaimer } = props;
  const [filters, setFilters] = useState<Filters>(DEFAULTS);
  const [sheet, setSheet] = useState(false);
  const [waitlist, setWaitlist] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const liveRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => { setFilters(readUrl()); }, []);
  useEffect(() => { writeUrl(filters); }, [filters]);

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));
  const reset = () => setFilters({ ...DEFAULTS, sort: filters.sort });
  const toggleFeature = (f: string) => set({ features: filters.features.includes(f) ? filters.features.filter((x) => x !== f) : [...filters.features, f] });

  const results = useMemo(() => {
    const byDate = filters.by ? new Date(`${filters.by}-28`) : null;
    const max = filters.maxPrice ? Number(filters.maxPrice) : null;
    const list = units.filter((u) => {
      if (u.status === 'leased') return false;
      if (filters.type && u.type !== filters.type) return false;
      if (filters.beds !== '' && u.beds !== Number(filters.beds)) return false;
      if (filters.floor !== null && u.floor !== filters.floor) return false;
      if (max !== null && typeof u.rent === 'number' && u.rent > max) return false;
      if (byDate && u.availableDate && new Date(u.availableDate) > byDate) return false;
      if (filters.features.includes('balcony') && !(u.balcony || u.terrace)) return false;
      if (filters.features.includes('accessible') && !u.accessible) return false;
      return true;
    });
    const cmp: Record<Filters['sort'], (a: UnitLite, b: UnitLite) => number> = {
      floor: (a, b) => b.floor - a.floor || a.unit.localeCompare(b.unit),
      price: (a, b) => (a.rent ?? Infinity) - (b.rent ?? Infinity) || b.floor - a.floor,
      size: (a, b) => b.sqft - a.sqft || b.floor - a.floor,
    };
    return list.sort(cmp[filters.sort]);
  }, [units, filters]);

  const activeCount = [filters.type, filters.beds, filters.floor !== null ? 'f' : '', filters.maxPrice, filters.by, ...filters.features].filter(Boolean).length;

  useEffect(() => {
    if (liveRef.current) liveRef.current.textContent = `${results.length} ${results.length === 1 ? 'residence matches' : 'residences match'}.`;
  }, [results.length]);

  const submitWaitlist = async (e: Event) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    setWaitlist('sending');
    try {
      const res = await fetch('/__forms.html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form) as unknown as Record<string, string>).toString(),
      });
      setWaitlist(res.ok ? 'sent' : 'error');
    } catch {
      setWaitlist('error');
    }
  };

  const filterPanel = (
    <div class="finder__filters" id="finder-filters">
      <div class="field">
        <label class="field__label" for="f-type">Residence type</label>
        <select id="f-type" class="select" value={filters.type} onChange={(e) => set({ type: (e.currentTarget as HTMLSelectElement).value })}>
          <option value="">All types</option>
          {types.map((t) => <option value={t.slug}>{t.name}</option>)}
        </select>
      </div>
      <div class="field">
        <label class="field__label" for="f-beds">Bedrooms</label>
        <select id="f-beds" class="select" value={filters.beds} onChange={(e) => set({ beds: (e.currentTarget as HTMLSelectElement).value })}>
          <option value="">Any</option>
          <option value="0">Studio</option>
          <option value="1">1 bedroom</option>
          <option value="2">2 bedrooms</option>
        </select>
      </div>
      <div class="field">
        <label class="field__label" for="f-floor">Floor</label>
        <select id="f-floor" class="select" value={filters.floor ?? ''} onChange={(e) => { const v = (e.currentTarget as HTMLSelectElement).value; set({ floor: v === '' ? null : Number(v) }); }}>
          <option value="">Any floor</option>
          {floors.map((f) => <option value={f}>{floorLabels[String(f)] ?? `Floor ${f}`}</option>)}
        </select>
      </div>
      <div class="field">
        <label class="field__label" for="f-price">Max monthly rent</label>
        <select id="f-price" class="select" value={filters.maxPrice} disabled={!anyRents} onChange={(e) => set({ maxPrice: (e.currentTarget as HTMLSelectElement).value })}>
          <option value="">Any price</option>
          {[1800, 2000, 2200, 2400, 2600, 2800, 3000, 3500, 4000, 5000].map((p) => <option value={p}>Up to ${p.toLocaleString('en-US')}</option>)}
        </select>
        {!anyRents && <p class="field__hint">Pricing is being finalized and will appear here first.</p>}
      </div>
      <div class="field">
        <label class="field__label" for="f-by">Available by</label>
        <select id="f-by" class="select" value={filters.by} onChange={(e) => set({ by: (e.currentTarget as HTMLSelectElement).value })}>
          <option value="">Any date</option>
          {months.map((m) => <option value={m.value}>{m.label}</option>)}
        </select>
      </div>
      <div class="field">
        <label class="field__label" for="f-sort">Sort by</label>
        <select id="f-sort" class="select" value={filters.sort} onChange={(e) => set({ sort: (e.currentTarget as HTMLSelectElement).value as Filters['sort'] })}>
          <option value="floor">Floor, top down</option>
          <option value="size">Size, largest first</option>
          <option value="price">Price</option>
        </select>
      </div>
      <fieldset class="field finder__features">
        <legend class="field__label">Must have</legend>
        <div class="finder__chips">
          <button type="button" class="chip" aria-pressed={filters.features.includes('balcony')} onClick={() => toggleFeature('balcony')}>Balcony or terrace</button>
          <button type="button" class="chip" aria-pressed={filters.features.includes('accessible')} onClick={() => toggleFeature('accessible')}>Accessible (Type A)</button>
        </div>
      </fieldset>
      <div class="finder__filter-actions">
        <button type="button" class="btn btn--ghost btn--sm" onClick={reset} disabled={activeCount === 0}>Clear filters</button>
        <button type="button" class="btn btn--primary btn--sm finder__done" onClick={() => setSheet(false)}>Show {results.length} residences</button>
      </div>
    </div>
  );

  return (
    <div class="finder">
      <aside class="finder__index">
        <BuildingIndex units={units} floors={floors} floorLabels={floorLabels} floorShort={floorShort} penthouseFloor={penthouseFloor} gardenFloor={gardenFloor} activeFloor={filters.floor} onFloor={(f) => set({ floor: f })} showList={false} />
      </aside>

      <div class="finder__main">
        <div class="finder__bar">
          <p class="finder__count" aria-hidden="true">{results.length} of {units.length} residences</p>
          <p class="visually-hidden" aria-live="polite" ref={liveRef}></p>
          <button type="button" class="btn btn--secondary btn--sm finder__toggle" aria-expanded={sheet} aria-controls="finder-filters" onClick={() => setSheet(!sheet)}>
            Filters{activeCount ? ` (${activeCount})` : ''}
          </button>
        </div>

        <div class={`finder__sheet ${sheet ? 'is-open' : ''}`}>{filterPanel}</div>
        {sheet && <button type="button" class="finder__scrim" aria-label="Close filters" onClick={() => setSheet(false)} />}

        <h2 class="visually-hidden">Matching residences</h2>
        {results.length ? (
          <ul class="finder__results">
            {results.map((u, i) => {
              const plan = plans[u.planId];
              return (
                <li class="ucard" key={u.unit} style={`--i:${Math.min(i, 8)}`}>
                  <a href={u.href} class="ucard__plan" tabIndex={-1} aria-hidden="true">
                    {plan ? <img src={plan.src} alt="" loading="lazy" decoding="async" width="300" height="300" /> : <span class="ucard__plan-code">{u.planId}</span>}
                  </a>
                  <div class="ucard__body">
                    <p class="ucard__top">
                      <span class="ucard__num">{u.unit}</span>
                      <AvailabilityTag kind={u.availKind} label={u.availLabel} />
                    </p>
                    <h3 class="ucard__title"><a href={u.href}>{u.typeName} <span class="ucard__code">{u.planId}</span></a></h3>
                    <p class="specs">
                      <span>{u.bedsLabel}</span>
                      <span>{u.baths}</span>
                      <span>{u.sqftLabel}</span>
                      <span>{u.floorLabel}</span>
                    </p>
                    {(u.balcony || u.terrace || u.accessible) && (
                      <p class="ucard__badges">
                        {u.balcony && <span class="badge">Balcony</span>}
                        {u.terrace && <span class="badge">Terrace</span>}
                        {u.accessible && <span class="badge">Accessible</span>}
                      </p>
                    )}
                    <p class="ucard__price">{u.rentLabel}</p>
                    <div class="ucard__actions">
                      <a href={u.href} class="btn btn--secondary btn--sm">View residence</a>
                      <a href={u.tourHref} class="btn btn--primary btn--sm" data-event="tour_cta">Tour this unit</a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div class="finder__empty">
            <h3 class="h3">Nothing matches yet.</h3>
            <p class="muted">Leave your details and we will tell you first when one opens.</p>
            {waitlist === 'sent' ? (
              <p class="finder__sent" role="status">You are on the list. We will email you when a matching residence opens.</p>
            ) : (
              <form name="waitlist" method="POST" action="/thank-you?type=waitlist" data-netlify="true" netlify-honeypot="bot-field" onSubmit={submitWaitlist} class="finder__waitlist" data-lead>
                <input type="hidden" name="form-name" value="waitlist" />
                <input type="hidden" name="subject" value="Waitlist request from the website" />
                <p class="visually-hidden" aria-hidden="true"><label>Leave this field empty <input name="bot-field" tabIndex={-1} autoComplete="off" /></label></p>
                <input type="hidden" name="source_page" value="/residences" />
                <input type="hidden" name="utm_source" /><input type="hidden" name="utm_medium" /><input type="hidden" name="utm_campaign" /><input type="hidden" name="utm_term" /><input type="hidden" name="utm_content" />
                <div class="field">
                  <label class="field__label" for="w-email">Email</label>
                  <input id="w-email" class="input" type="email" name="email" required autoComplete="email" />
                </div>
                <div class="field">
                  <label class="field__label" for="w-type">Residence type</label>
                  <select id="w-type" class="select" name="unit_type" value={filters.type}>
                    <option value="">Any</option>
                    {types.map((t) => <option value={t.slug}>{t.name}</option>)}
                  </select>
                </div>
                <div class="field">
                  <label class="field__label" for="w-budget">Max monthly budget <span class="muted">(optional)</span></label>
                  <input id="w-budget" class="input" type="text" inputMode="numeric" name="budget" placeholder="$" />
                </div>
                <button type="submit" class="btn btn--primary" disabled={waitlist === 'sending'}>{waitlist === 'sending' ? 'Sending' : 'Join the waitlist'}</button>
                {waitlist === 'error' && <p class="field__error" role="alert">That did not send. Check your connection and try again, or email us.</p>}
                <p class="small muted">We will email you when a matching residence opens.</p>
              </form>
            )}
          </div>
        )}
        <p class="small muted finder__disclaimer">{disclaimer}</p>
      </div>
    </div>
  );
}
