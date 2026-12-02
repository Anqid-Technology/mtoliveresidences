/** Click events for Plausible (no-op when analytics is not configured). */
declare global {
  interface Window { plausible?: (event: string, opts?: { props?: Record<string, string> }) => void }
}

const EVENT_MAP: Record<string, string> = {
  tour_cta: 'tour_cta',
  tour_cta_header: 'tour_cta',
  tour_cta_pill: 'tour_cta',
  phone_click: 'phone_click',
  email_click: 'email_click',
  floorplan_download: 'floorplan_download',
  apply_click: 'apply_click',
};

function track(event: string, props?: Record<string, string>) {
  if (typeof window.plausible === 'function') window.plausible(event, props ? { props } : undefined);
}

document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-event]');
  if (!el) return;
  const name = EVENT_MAP[el.dataset.event ?? ''] ?? el.dataset.event ?? '';
  if (name) track(name, { page: location.pathname });
});

document.addEventListener('astro:page-load', () => {
  // Hidden tracking fields on forms: source page and UTM parameters.
  const params = new URLSearchParams(location.search);
  document.querySelectorAll<HTMLFormElement>('form[data-lead]').forEach((form) => {
    const set = (name: string, value: string) => {
      const input = form.querySelector<HTMLInputElement>(`input[name="${name}"]`);
      if (input && value) input.value = value;
    };
    set('source_page', document.referrer || location.pathname);
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']) set(key, params.get(key) ?? '');
  });
});

export { track };
