/**
 * Presentation copy for legal landscape web components.
 */
export const LEGAL_DISCLAIMER_BODY =
  'BlackStory explains public laws and court decisions in plain language. This is general information, not legal advice. ' +
  'For advice about your specific situation, consult a licensed attorney or a qualified legal aid organization.';

export const LEGAL_SECTION_LABELS = {
  whatItSays: 'What the law says',
  whatItMeans: 'What it means',
  whyItMatters: 'Why it matters for Black Americans',
  today: 'Where it stands today',
  outcome: 'How it ended',
  rightsToday: 'Your rights today',
  primarySources: 'Primary sources',
} as const;

export const LEGAL_KIND_LABELS: Readonly<Record<string, string>> = {
  'federal-statute': 'Federal statute',
  'federal-regulation': 'Federal regulation',
  'constitutional-amendment': 'Constitutional amendment',
  'landmark-case': 'Landmark case',
  'state-statute': 'State law',
  'executive-order': 'Executive order',
  'state-constitution': 'State constitution',
  'territorial-law': 'Territorial law',
  'historical-proceeding': 'Historical proceeding',
  // Published records say only that they are a law or a case, not which sort.
  'law-record': 'Law',
  'case-record': 'Court case',
};

export const LEGAL_TOPIC_LABELS: Readonly<Record<string, string>> = {
  voting: 'Voting',
  housing: 'Housing',
  employment: 'Employment',
  education: 'Education',
  policing: 'Policing',
  constitutional: 'Constitutional',
  'criminal-justice': 'Criminal justice',
};
