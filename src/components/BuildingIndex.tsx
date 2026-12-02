import { useId, useState } from 'preact/hooks';
import type { JSX } from 'preact';

export interface UnitLite {
  unit: string;
  type: string;
  typeName: string;
  shortName: string;
  floor: number;
  beds: number;
  bedsLabel: string;
  baths: string;
  sqft: string;
  sqftPlaceholder: boolean;
  rent: number | null;
  rentLabel: string;
  status: 'available' | 'coming-soon' | 'leased';
  availKind: 'available' | 'soon' | 'leased';
  availLabel: string;
  availableDate: string | null;
  exposure: string;
  href: string;
  tourHref: string;
  penthouse: boolean;
}

export interface BuildingIndexProps {
  units: UnitLite[];
  floors: number[];
  penthouseFloor: number;
  /** Controlled mode (unit finder): active floor and change handler. */
  activeFloor?: number | null;
  onFloor?: (floor: number | null) => void;
  /** Standalone mode (home): show the floor's units beside the drawing. */
  showList?: boolean;
  seeAllHref?: string;
}

const W = 640;
const H = 560;
const GROUND = 522;
const FLOOR_H = 100;
const BODY = { x: 40, w: 560 };
const BRICK = { x: 190, w: 260 };
const PH = { x: 150, w: 340, h: 82 };

export function AvailabilityTag({ kind, label }: { kind: UnitLite['availKind']; label: string }) {
  return (
    <span class={`tag tag--${kind}`}>
      <span class="tag__dot" aria-hidden="true" />
      {label}
    </span>
  );
}

export default function BuildingIndex(props: BuildingIndexProps) {
  const { units, floors, penthouseFloor, showList = true, seeAllHref = '/residences' } = props;
  const controlled = typeof props.onFloor === 'function';
  const [internal, setInternal] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const active = controlled ? (props.activeFloor ?? null) : internal;
  const setActive = (f: number | null) => (controlled ? props.onFloor!(f) : setInternal(f));
  const id = useId();

  const byFloor = new Map<number, UnitLite[]>();
  for (const f of floors) byFloor.set(f, units.filter((u) => u.floor === f));
  const ordered = [...floors].sort((a, b) => a - b); // bottom to top for geometry

  const floorGeom = (floor: number) => {
    const i = ordered.indexOf(floor);
    const isPH = floor === penthouseFloor;
    const regular = ordered.filter((f) => f !== penthouseFloor);
    const idx = regular.indexOf(floor);
    if (isPH) {
      const y = GROUND - regular.length * FLOOR_H - PH.h;
      return { x: PH.x, w: PH.w, y, h: PH.h, isPH };
    }
    return { x: BODY.x, w: BODY.w, y: GROUND - (idx + 1) * FLOOR_H, h: FLOOR_H, isPH: false, i };
  };

  const litFloor = hover ?? active;
  const listUnits = active ? byFloor.get(active) ?? [] : [];

  const onKey = (e: JSX.TargetedKeyboardEvent<HTMLButtonElement>, floor: number) => {
    const list = [...floors];
    const i = list.indexOf(floor);
    let next: number | undefined;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = list[(i + 1) % list.length];
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = list[(i - 1 + list.length) % list.length];
    if (next !== undefined) {
      e.preventDefault();
      (e.currentTarget.parentElement?.parentElement?.querySelector(`[data-floor="${next}"]`) as HTMLButtonElement | null)?.focus();
    }
  };

  return (
    <div class="bindex">
      <div class="bindex__drawing">
        <svg viewBox={`0 0 ${W} ${H}`} class="bindex__svg" aria-hidden="true" focusable="false">
          {/* Ground */}
          <rect x="0" y={GROUND} width={W} height="3" fill="currentColor" />
          {/* Panel bays and brick body */}
          <rect x={BODY.x} y={GROUND - (floors.length - 1) * FLOOR_H} width={BODY.w} height={(floors.length - 1) * FLOOR_H} class="bindex__panel" />
          <rect x={BRICK.x} y={GROUND - (floors.length - 1) * FLOOR_H} width={BRICK.w} height={(floors.length - 1) * FLOOR_H} class="bindex__brick" />
          {/* Penthouse box */}
          {floors.includes(penthouseFloor) && (() => {
            const g = floorGeom(penthouseFloor);
            return <rect x={g.x} y={g.y} width={g.w} height={g.h} class="bindex__panel" />;
          })()}
          {/* Floors: highlight bands, windows per unit */}
          {ordered.map((floor) => {
            const g = floorGeom(floor);
            const fUnits = byFloor.get(floor) ?? [];
            const n = Math.max(fUnits.length, 1);
            const winW = g.isPH ? 44 : 52;
            const winH = g.isPH ? 46 : 58;
            const inner = g.w - 24;
            const gap = (inner - n * winW) / (n + 1);
            const isLit = litFloor === floor;
            return (
              <g key={floor} class={`bindex__floor ${isLit ? 'is-lit' : ''}`} data-floor-band={floor}>
                <rect x={g.x} y={g.y} width={g.w} height={g.h} class="bindex__band" />
                {fUnits.map((u, i) => {
                  const x = g.x + 12 + gap + i * (winW + gap);
                  const y = g.y + (g.h - winH) / 2 + 2;
                  const onBrick = x + winW / 2 > BRICK.x && x + winW / 2 < BRICK.x + BRICK.w && !g.isPH;
                  const lit = isLit && u.status !== 'leased';
                  return (
                    <g key={u.unit} class={`bindex__unit ${lit ? 'is-lit' : ''} ${u.status === 'leased' ? 'is-leased' : ''}`}>
                      {onBrick ? (
                        <path d={`M${x - 5} ${y - 2} v${winH + 8} h${winW + 10}`} class="bindex__surround" />
                      ) : (
                        <rect x={x - 6} y={y + winH + 2} width={winW + 12} height="7" class="bindex__surround-bar" />
                      )}
                      <rect x={x} y={y} width={winW} height={winH} class="bindex__glass" />
                      <line x1={x + winW / 2} y1={y} x2={x + winW / 2} y2={y + winH} class="bindex__mullion" />
                      <line x1={x} y1={y + winH / 3} x2={x + winW} y2={y + winH / 3} class="bindex__mullion" />
                    </g>
                  );
                })}
                <rect
                  x={g.x}
                  y={g.y}
                  width={g.w}
                  height={g.h}
                  class="bindex__hit"
                  onMouseEnter={() => setHover(floor)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => setActive(active === floor ? null : floor)}
                />
                <text x={g.x + g.w + 8} y={g.y + g.h / 2 + 5} class="bindex__floor-num">
                  {floor === penthouseFloor ? 'PH' : String(floor).padStart(2, '0')}
                </text>
              </g>
            );
          })}
          {/* Entry */}
          <rect x={BRICK.x + BRICK.w / 2 - 22} y={GROUND - 54} width="44" height="54" class="bindex__door" />
        </svg>
      </div>

      <div class="bindex__controls">
        <p class="eyebrow" id={`${id}-label`}>Choose a floor</p>
        <div class="bindex__floors" role="group" aria-labelledby={`${id}-label`}>
          {floors.map((floor) => {
            const fUnits = byFloor.get(floor) ?? [];
            const open = fUnits.filter((u) => u.status !== 'leased').length;
            return (
              <button
                key={floor}
                type="button"
                class={`bindex__floor-btn ${active === floor ? 'is-active' : ''}`}
                aria-pressed={active === floor}
                data-floor={floor}
                onClick={() => setActive(active === floor ? null : floor)}
                onFocus={() => setHover(floor)}
                onBlur={() => setHover(null)}
                onMouseEnter={() => setHover(floor)}
                onMouseLeave={() => setHover(null)}
                onKeyDown={(e) => onKey(e, floor)}
              >
                <span class="mono bindex__floor-btn-num">{floor === penthouseFloor ? 'PH' : `0${floor}`}</span>
                <span class="bindex__floor-btn-name">{floor === penthouseFloor ? 'Penthouse' : `Floor ${floor}`}</span>
                <span class="mono bindex__floor-btn-count">{open} of {fUnits.length} available</span>
              </button>
            );
          })}
        </div>

        {showList && (
          <div class="bindex__list" aria-live="polite">
            {active === null ? (
              <p class="muted bindex__hint">Tap a floor to see its residences.</p>
            ) : (
              <>
                <p class="eyebrow eyebrow--rule">
                  {active === penthouseFloor ? 'Penthouse floor' : `Floor ${active}`} · {listUnits.length} residences
                </p>
                <ul class="bindex__units">
                  {listUnits.map((u, i) => (
                    <li key={u.unit} style={`--i:${i}`}>
                      <a href={u.href} class="bindex__unit-row">
                        <span class="mono bindex__unit-num">{u.unit}</span>
                        <span class="bindex__unit-type">{u.typeName}</span>
                        <AvailabilityTag kind={u.availKind} label={u.availLabel} />
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <a href={seeAllHref} class="btn btn--secondary btn--sm bindex__all">
              See all residences
              <svg class="btn__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M12 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="square" /></svg>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
