import { useId, useState } from 'preact/hooks';
import type { JSX } from 'preact';

export interface UnitLite {
  unit: string;
  type: string;
  typeName: string;
  shortName: string;
  floor: number;
  floorLabel: string;
  floorCode: string;
  beds: number;
  bedsLabel: string;
  baths: string;
  sqft: number;
  sqftLabel: string;
  rent: number | null;
  rentLabel: string;
  status: 'available' | 'coming-soon' | 'leased';
  availKind: 'available' | 'soon' | 'leased';
  availLabel: string;
  availableDate: string | null;
  planId: string;
  balcony: boolean;
  terrace: boolean;
  accessible: boolean;
  href: string;
  tourHref: string;
  penthouse: boolean;
}

export interface BuildingIndexProps {
  units: UnitLite[];
  /** Top-down, e.g. [5, 4, 3, 2, 1, 0]. */
  floors: number[];
  floorLabels: Record<string, string>;
  floorShort: Record<string, string>;
  penthouseFloor: number;
  gardenFloor: number;
  activeFloor?: number | null;
  onFloor?: (floor: number | null) => void;
  showList?: boolean;
  seeAllHref?: string;
}

const W = 640;
const H = 620;
const GROUND = 468;
const FLOOR_H = 84;
const GARDEN_H = 66;
const BODY = { x: 40, w: 560 };
const BRICK = { x: 190, w: 260 };
const PH = { x: 150, w: 340, h: 76 };

export function AvailabilityTag({ kind, label }: { kind: UnitLite['availKind']; label: string }) {
  return (
    <span class={`tag tag--${kind}`}>
      <span class="tag__dot" aria-hidden="true" />
      {label}
    </span>
  );
}

export default function BuildingIndex(props: BuildingIndexProps) {
  const { units, floors, floorLabels, floorShort, penthouseFloor, gardenFloor, showList = true, seeAllHref = '/residences' } = props;
  const controlled = typeof props.onFloor === 'function';
  const [internal, setInternal] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const active = controlled ? (props.activeFloor ?? null) : internal;
  const setActive = (f: number | null) => (controlled ? props.onFloor!(f) : setInternal(f));
  const id = useId();
  const label = (f: number) => floorLabels[String(f)] ?? `Floor ${f}`;
  const code = (f: number) => floorShort[String(f)] ?? String(f);

  const byFloor = new Map<number, UnitLite[]>();
  for (const f of floors) byFloor.set(f, units.filter((u) => u.floor === f));
  const regular = floors.filter((f) => f !== penthouseFloor && f !== gardenFloor).sort((a, b) => a - b);
  const hasPH = floors.includes(penthouseFloor);
  const hasGarden = floors.includes(gardenFloor);
  const bodyTop = GROUND - regular.length * FLOOR_H;

  const geom = (floor: number) => {
    if (floor === penthouseFloor) return { x: PH.x, w: PH.w, y: bodyTop - PH.h, h: PH.h, kind: 'ph' as const };
    if (floor === gardenFloor) return { x: BODY.x, w: BODY.w, y: GROUND, h: GARDEN_H, kind: 'garden' as const };
    const i = regular.indexOf(floor);
    return { x: BODY.x, w: BODY.w, y: GROUND - (i + 1) * FLOOR_H, h: FLOOR_H, kind: 'floor' as const };
  };

  const lit = hover ?? active;
  const listUnits = active !== null ? byFloor.get(active) ?? [] : [];

  const onKey = (e: JSX.TargetedKeyboardEvent<HTMLButtonElement>, floor: number) => {
    const i = floors.indexOf(floor);
    let next: number | undefined;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = floors[(i + 1) % floors.length];
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = floors[(i - 1 + floors.length) % floors.length];
    if (next !== undefined) {
      e.preventDefault();
      (e.currentTarget.parentElement?.querySelector(`[data-floor="${next}"]`) as HTMLButtonElement | null)?.focus();
    }
  };

  return (
    <div class="bindex">
      <div class="bindex__drawing">
        <svg viewBox={`0 0 ${W} ${H}`} class="bindex__svg" aria-hidden="true" focusable="false">
          {/* Below grade */}
          <rect x="0" y={GROUND} width={W} height={H - GROUND} class="bindex__soil" />
          {/* Panel body and brick centre */}
          <rect x={BODY.x} y={bodyTop} width={BODY.w} height={GROUND - bodyTop} class="bindex__panel" />
          <rect x={BRICK.x} y={bodyTop} width={BRICK.w} height={GROUND - bodyTop} class="bindex__brick" />
          {hasPH && (() => { const g = geom(penthouseFloor); return <rect x={g.x} y={g.y} width={g.w} height={g.h} class="bindex__panel" />; })()}
          {hasGarden && (() => { const g = geom(gardenFloor); return <rect x={g.x} y={g.y} width={g.w} height={g.h} class="bindex__garden" />; })()}

          {[...floors].sort((a, b) => a - b).map((floor) => {
            const g = geom(floor);
            const fUnits = byFloor.get(floor) ?? [];
            const n = Math.max(fUnits.length, 1);
            const winW = g.kind === 'ph' ? 44 : g.kind === 'garden' ? 46 : 52;
            const winH = g.kind === 'ph' ? 44 : g.kind === 'garden' ? 30 : 56;
            const inner = g.w - 24;
            const gap = (inner - n * winW) / (n + 1);
            const isLit = lit === floor;
            return (
              <g key={floor} class={`bindex__floor ${isLit ? 'is-lit' : ''}`}>
                <rect x={g.x} y={g.y} width={g.w} height={g.h} class="bindex__band" />
                {fUnits.map((u, i) => {
                  const x = g.x + 12 + gap + i * (winW + gap);
                  const y = g.kind === 'garden' ? g.y + 10 : g.y + (g.h - winH) / 2 + 2;
                  const onBrick = g.kind === 'floor' && x + winW / 2 > BRICK.x && x + winW / 2 < BRICK.x + BRICK.w;
                  const unitLit = isLit && u.status !== 'leased';
                  return (
                    <g key={u.unit} class={`bindex__unit ${unitLit ? 'is-lit' : ''} ${u.status === 'leased' ? 'is-leased' : ''}`}>
                      {g.kind === 'garden' ? (
                        <rect x={x - 6} y={GROUND - 4} width={winW + 12} height="4" class="bindex__well" />
                      ) : onBrick ? (
                        <path d={`M${x - 5} ${y - 2} v${winH + 8} h${winW + 10}`} class="bindex__surround" />
                      ) : (
                        <rect x={x - 6} y={y + winH + 2} width={winW + 12} height="6" class="bindex__surround-bar" />
                      )}
                      <rect x={x} y={y} width={winW} height={winH} class="bindex__glass" />
                      <line x1={x + winW / 2} y1={y} x2={x + winW / 2} y2={y + winH} class="bindex__mullion" />
                      {g.kind !== 'garden' && <line x1={x} y1={y + winH / 3} x2={x + winW} y2={y + winH / 3} class="bindex__mullion" />}
                    </g>
                  );
                })}
                <rect x={g.x} y={g.y} width={g.w} height={g.h} class="bindex__hit" onMouseEnter={() => setHover(floor)} onMouseLeave={() => setHover(null)} onClick={() => setActive(active === floor ? null : floor)} />
                <text x={BODY.x + BODY.w + 14} y={g.y + g.h / 2 + 4} class="bindex__floor-num">{code(floor)}</text>
              </g>
            );
          })}
          {/* Ground line and entry */}
          <rect x={BRICK.x + BRICK.w / 2 - 20} y={GROUND - 50} width="40" height="50" class="bindex__door" />
          <rect x="0" y={GROUND - 1.5} width={W} height="3" class="bindex__ground" />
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
                <span class="bindex__floor-btn-num">{code(floor)}</span>
                <span class="bindex__floor-btn-name">{label(floor)}</span>
                <span class="bindex__floor-btn-count">{open} of {fUnits.length} available</span>
              </button>
            );
          })}
        </div>

        {showList && (
          <div class="bindex__list" aria-live="polite">
            {active === null ? (
              <p class="muted bindex__hint">Select a floor to see its residences.</p>
            ) : (
              <>
                <p class="eyebrow eyebrow--rule">{label(active)} · {listUnits.length} residences</p>
                <ul class="bindex__units">
                  {listUnits.map((u, i) => (
                    <li key={u.unit} style={`--i:${i}`}>
                      <a href={u.href} class="bindex__unit-row">
                        <span class="bindex__unit-num">{u.unit}</span>
                        <span class="bindex__unit-type">{u.typeName} <span class="bindex__unit-meta">{u.planId} · {u.sqftLabel}</span></span>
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
