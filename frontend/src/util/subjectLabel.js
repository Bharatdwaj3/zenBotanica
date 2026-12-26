// The profile was a study-app template (school subjects). These labels turn the stored values into botany field-research areas.
// Only the DISPLAY changes: the values saved in the database stay exactly as they were.
const LABELS = {
  Botany: 'Botany',
  Ecology: 'Ecology',
  Horticulture: 'Horticulture',
  Mycology: 'Mycology',
  Geology: 'Soil science',
  Geography: 'Field surveys',
  Social_Studies: 'Ethnobotany',
  Computer_Science: 'Plant taxonomy',
  Literature: 'Conservation',
  History: 'Plant pathology',
};

export const SUBJECT_VALUES = Object.keys(LABELS);

export const subjectLabel = (value) => (value ? LABELS[value] || String(value).replace(/_/g, ' ') : value);
