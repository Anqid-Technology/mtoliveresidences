/**
 * Neighborhood map: MapLibre GL with OpenFreeMap vector tiles, recolored to the brand's charcoal and orange.
 * Loaded only when the map container scrolls into view. Without the network or WebGL, the static fallback stays.
 */
interface Place { name: string; category: string; address: string; lat: number; lng: number }

const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

const COLORS = {
  bg: '#2B2624',
  land: '#2F2A27',
  water: '#1C1917',
  park: '#34302A',
  building: '#3A3431',
  roadMinor: '#45403C',
  roadMajor: '#59524D',
  roadCasing: '#2B2624',
  rail: '#4A443F',
  text: '#D8D3CD',
  halo: '#2B2624',
  boundary: '#5A524D',
};

function recolor(style: any) {
  for (const layer of style.layers ?? []) {
    const id: string = layer.id ?? '';
    const paint = (layer.paint ??= {});
    const srcLayer: string = layer['source-layer'] ?? '';
    if (layer.type === 'background') paint['background-color'] = COLORS.bg;
    if (layer.type === 'fill') {
      if (srcLayer === 'water' || /water/.test(id)) paint['fill-color'] = COLORS.water;
      else if (/park|wood|grass|green|landcover/.test(id) || srcLayer === 'park') paint['fill-color'] = COLORS.park;
      else if (/building/.test(id)) { paint['fill-color'] = COLORS.building; delete paint['fill-outline-color']; }
      else paint['fill-color'] = COLORS.land;
      delete paint['fill-pattern'];
      paint['fill-opacity'] = 1;
    }
    if (layer.type === 'fill-extrusion') { paint['fill-extrusion-color'] = COLORS.building; }
    if (layer.type === 'line') {
      if (/rail|transit/.test(id)) paint['line-color'] = COLORS.rail;
      else if (/motorway|trunk|primary|secondary/.test(id) && !/casing/.test(id)) paint['line-color'] = COLORS.roadMajor;
      else if (/casing/.test(id)) paint['line-color'] = COLORS.roadCasing;
      else if (/boundary|admin/.test(id)) paint['line-color'] = COLORS.boundary;
      else if (/water/.test(id)) paint['line-color'] = COLORS.water;
      else paint['line-color'] = COLORS.roadMinor;
    }
    if (layer.type === 'symbol') {
      paint['text-color'] = COLORS.text;
      paint['text-halo-color'] = COLORS.halo;
      paint['text-halo-width'] = 1.2;
      if (paint['icon-color']) paint['icon-color'] = COLORS.text;
    }
  }
  return style;
}

function marker(cls: string, label: string) {
  const el = document.createElement('div');
  el.className = cls;
  el.setAttribute('aria-label', label);
  el.setAttribute('role', 'img');
  return el;
}

async function boot(container: HTMLElement) {
  const lat = Number(container.dataset.lat);
  const lng = Number(container.dataset.lng);
  const places: Place[] = JSON.parse(container.dataset.places ?? '[]');
  try {
    const [{ default: maplibregl }, styleRes] = await Promise.all([
      import('maplibre-gl'),
      fetch(STYLE_URL).then((r) => { if (!r.ok) throw new Error(`style ${r.status}`); return r.json(); }),
      import('maplibre-gl/dist/maplibre-gl.css'),
    ]);
    const style = recolor(styleRes);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const map = new maplibregl.Map({
      container,
      style,
      center: [lng, lat],
      zoom: 14.2,
      attributionControl: { compact: true },
      cooperativeGestures: true,
      fadeDuration: reduced ? 0 : 300,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => {
      container.classList.add('is-live');
      const home = marker('nmap__home', 'Mt Olive Residences');
      new maplibregl.Marker({ element: home, anchor: 'center' })
        .setLngLat([lng, lat])
        .setPopup(new maplibregl.Popup({ offset: 18, closeButton: false }).setHTML('<strong>Mt Olive Residences</strong><br>1001 17th St NE'))
        .addTo(map);
      const markers = places.map((p) => {
        const el = marker('nmap__pin', p.name);
        el.dataset.category = p.category;
        const m = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([p.lng, p.lat])
          .setPopup(new maplibregl.Popup({ offset: 14, closeButton: false }).setHTML(`<strong>${p.name}</strong><br>${p.address}`))
          .addTo(map);
        return { m, el, category: p.category };
      });
      document.addEventListener('nmap:filter', (e) => {
        const cat = (e as CustomEvent<string>).detail;
        markers.forEach(({ el, category }) => { el.hidden = !(cat === 'all' || category === cat); });
      });
    });
    map.on('error', () => container.classList.add('is-failed'));
  } catch {
    container.classList.add('is-failed');
  }
}

document.addEventListener('astro:page-load', () => {
  const container = document.querySelector<HTMLElement>('[data-map]');
  if (!container) return;
  let started = false;
  const start = () => { if (started) return; started = true; boot(container); };
  // Explicit load on every device (keeps ~250 KB of map code off phones until asked for).
  container.querySelector<HTMLButtonElement>('[data-map-load]')?.addEventListener('click', start);
  // Desktop: load automatically once the page has finished loading and the map scrolls near.
  if (window.matchMedia('(min-width: 960px)').matches) {
    const arm = () => {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { io.disconnect(); start(); }
      }, { rootMargin: '120px' });
      io.observe(container);
    };
    if (document.readyState === 'complete') arm();
    else window.addEventListener('load', () => ('requestIdleCallback' in window ? requestIdleCallback(arm) : setTimeout(arm, 400)), { once: true });
  }
});
