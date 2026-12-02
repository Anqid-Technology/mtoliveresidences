import type { ImageMetadata } from 'astro';

const modules = import.meta.glob<{ default: ImageMetadata }>('/src/assets/photos/*.png', { eager: true });

export const photos: Record<string, ImageMetadata> = Object.fromEntries(
  Object.entries(modules).map(([path, mod]) => [path.split('/').pop()!.replace(/\.png$/, ''), mod.default]),
);

export type PhotoCategory = 'exterior' | 'interiors' | 'views' | 'details';

export interface PhotoMeta {
  alt: string;
  category: PhotoCategory;
  /** Shown as a caption. Virtually staged interiors must say so. */
  caption?: string;
  staged?: boolean;
  /** Keep out of the gallery (duplicate or unfinished angle). */
  hidden?: boolean;
}

export const STAGED = 'Virtually staged';

export const photoMeta: Record<string, PhotoMeta> = {
  'exterior-hero': {
    alt: 'Mt Olive Residences seen from the corner: charcoal brick and light gray panels with orange-framed windows under a clear sky',
    category: 'exterior',
    caption: 'The corner at 17th St NE',
  },
  'exterior-street': {
    alt: 'Street view of the building with three stacked balconies, wood soffits and orange window surrounds',
    category: 'exterior',
    caption: 'Balconies along 17th St NE',
  },
  'exterior-elevation': {
    alt: 'Straight-on view of the brick facade with four rows of orange-framed windows',
    category: 'exterior',
    hidden: true,
  },
  'interior-living': {
    alt: 'Open living room with a cream sofa, a rust armchair and a white kitchen island beyond, lit by a tall black-framed window',
    category: 'interiors',
    caption: STAGED,
    staged: true,
  },
  'interior-kitchen': {
    alt: 'Kitchen with white cabinetry, a quartz-style island with three stools and stainless appliances beside a wide window',
    category: 'interiors',
    caption: STAGED,
    staged: true,
  },
  'interior-kitchen-stools': {
    alt: 'Three oak stools at a white kitchen island with a stainless refrigerator and white subway tile behind',
    category: 'interiors',
    caption: STAGED,
    staged: true,
  },
  'interior-dining': {
    alt: 'Round oak dining table for four set in a corner of floor-to-ceiling black-framed windows overlooking the street',
    category: 'views',
    caption: STAGED,
    staged: true,
  },
  'interior-bedroom': {
    alt: 'Bedroom with a queen bed, oak nightstand and a large black-framed window',
    category: 'interiors',
    caption: STAGED,
    staged: true,
  },
  'interior-bedroom-compact': {
    alt: 'Bedroom with two tall windows, two framed landscape prints above the bed and an oak dresser',
    category: 'interiors',
    caption: STAGED,
    staged: true,
  },
  'interior-bath-shower': {
    alt: 'Bathroom with a tiled walk-in shower, a teak bench and a white vanity with a matte black faucet',
    category: 'interiors',
    caption: STAGED,
    staged: true,
  },
  'interior-bath-tub': {
    alt: 'Bathroom with a tiled tub and shower, white vanity and matte black fixtures, seen through the doorway',
    category: 'interiors',
    caption: STAGED,
    staged: true,
  },
};

export const photo = (id: string) => {
  const img = photos[id];
  if (!img) throw new Error(`Unknown photo id: ${id}`);
  return { src: img, ...(photoMeta[id] ?? { alt: '', category: 'interiors' as PhotoCategory }) };
};

export const galleryPhotos = Object.keys(photoMeta)
  .filter((id) => !photoMeta[id].hidden && photos[id])
  .map((id) => ({ id, ...photo(id) }));
