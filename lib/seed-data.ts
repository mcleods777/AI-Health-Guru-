import { HealthRecord } from './types';

// Comprehensive Metabolic Panel + Hemoglobin A1C collected 2025-11-24
// (imported from the MyUnityPoint / Epic MyChart screenshots that inspired this app).
const D = '2025-11-24';
const C = '2025-11-25T10:10:00.000Z';

function lab(
  name: string,
  value: number | null,
  unit: string,
  refLow: number | null,
  refHigh: number | null,
  status: HealthRecord['status'],
  extra?: Partial<HealthRecord>
): HealthRecord {
  return {
    id: `seed-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    recordedAt: D,
    category: 'lab',
    name,
    value,
    unit,
    refLow,
    refHigh,
    status,
    source: 'seed',
    createdAt: C,
    ...extra,
  };
}

export const seedRecords: HealthRecord[] = [
  lab('Sodium', 139, 'mmol/L', 136, 145, 'normal'),
  lab('Potassium', 4.9, 'mmol/L', 3.5, 5.1, 'normal'),
  lab('Chloride', 103, 'mmol/L', 98, 107, 'normal'),
  lab('CO2', 23, 'mmol/L', 22, 29, 'normal'),
  lab('Glucose', 160, 'mg/dL', 70, 99, 'high'),
  lab('BUN', 17, 'mg/dL', 6, 20, 'normal'),
  lab('Creatinine', 0.76, 'mg/dL', 0.8, 1.3, 'low'),
  lab('Calcium', 9.8, 'mg/dL', 8.5, 10.5, 'normal'),
  lab('Total Protein', 7.3, 'g/dL', 6.4, 8.3, 'normal'),
  lab('Albumin', 4.5, 'g/dL', 3.5, 5.2, 'normal'),
  lab('Bilirubin Total', 0.3, 'mg/dL', 0.4, 1.3, 'low'),
  lab('Alkaline Phosphatase', 62, 'U/L', 40, 129, 'normal'),
  lab('AST', 16, 'U/L', 8, 48, 'normal'),
  lab('ALT', 23, 'U/L', null, 41, 'normal', { refText: '<41' }),
  lab('Anion Gap', 13, 'mmol/L', null, null, 'unknown'),
  lab('BUN/Creatinine Ratio', 22.0, '', null, null, 'unknown'),
  lab('Osmolality Calculated', 293, 'mosm/kg', 275, 295, 'normal'),
  lab('Globulin', 2.8, 'g/dL', null, null, 'unknown'),
  lab('A/G Ratio', 1.6, '', null, null, 'unknown'),
  lab('Creatinine Based eGFR', null, 'mL/min/1.73m2', null, null, 'normal', {
    valueText: '>90',
    refText: '>90 normal or elevated',
  }),
  lab('Hemoglobin A1C', 8.2, '%', null, 5.7, 'high', {
    refText: '<5.7 (normal); <7 meets ADA treatment goal',
    notes:
      'Provider note (T Matheny, ARNP): labs show stable electrolytes, kidney, and liver function. A1c remains above goal at 8.2%. Ensure medication consistency and look into pharmacy options to avoid lapses in treatment.',
  }),
];
