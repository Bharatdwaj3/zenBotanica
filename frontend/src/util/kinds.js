// What counts as a plant. Explore lists only these; every other specimen is shown as a Curio on the Shop page.
export const PLANT_KINDS = ['FLORA', 'HERB', 'SEED'];

export const isPlant = (specimen) => (specimen?.kind || []).some((k) => PLANT_KINDS.includes(k));
