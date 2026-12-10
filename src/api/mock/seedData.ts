export const FIRST_NAMES = [
  'Aarav', 'Priya', 'Rohan', 'Ananya', 'Vikram', 'Neha', 'Arjun', 'Kavya',
  'Liam', 'Emma', 'Noah', 'Olivia', 'Ethan', 'Sophia', 'Lucas', 'Ava',
  'Mei', 'Hiro', 'Yuki', 'Wei', 'Jin', 'Sakura', 'Min-jun', 'Ji-woo',
  'Carlos', 'Sofia', 'Mateo', 'Valentina', 'Diego', 'Camila',
  'Amara', 'Kwame', 'Zainab', 'Omar', 'Layla', 'Yusuf',
  'Hannah', 'Felix', 'Lena', 'Jonas', 'Marco', 'Giulia', 'Pierre', 'Chloé',
]

export const LAST_NAMES = [
  'Sharma', 'Patel', 'Singh', 'Gupta', 'Iyer', 'Reddy', 'Nair', 'Mehta',
  'Smith', 'Johnson', 'Williams', 'Brown', 'Taylor', 'Anderson', 'Clark',
  'Chen', 'Wang', 'Tanaka', 'Suzuki', 'Kim', 'Park', 'Nguyen',
  'Garcia', 'Martinez', 'Lopez', 'Fernandez', 'Silva', 'Costa',
  'Okafor', 'Mensah', 'Hassan', 'Rahman', 'Haddad', 'Khalil',
  'Müller', 'Schneider', 'Fischer', 'Rossi', 'Bianchi', 'Dubois', 'Laurent',
  'Kowalski', 'Novak', 'Johansson',
]

export const COMPANY_PREFIXES = [
  'Northwind', 'Bluepeak', 'Redwood', 'Silverline', 'Ironbridge', 'Clearwater',
  'Brightpath', 'Summit', 'Harborview', 'Pinecrest', 'Stonegate', 'Evergreen',
  'Lakeshore', 'Crestline', 'Meridian', 'Vanguard', 'Horizon', 'Cobalt',
  'Orchid', 'Falcon', 'Atlas', 'Beacon', 'Cascade', 'Dynamo', 'Ember',
  'Fulcrum', 'Granite', 'Helix', 'Indigo', 'Juniper', 'Keystone', 'Lumen',
  'Monarch', 'Nimbus', 'Onyx', 'Paragon', 'Quasar', 'Radiant', 'Sterling',
  'Tidal', 'Umbra', 'Verdant', 'Willow', 'Xenon', 'Yonder', 'Zenith',
  'Apex', 'Bramble', 'Citadel', 'Driftwood', 'Elmstead', 'Foxglove',
  'Goldfinch', 'Highland', 'Ivory', 'Jasper', 'Kestrel', 'Lighthouse',
]

export const INDUSTRY_WORDS = [
  'Logistics', 'Software', 'Systems', 'Health', 'Foods', 'Energy', 'Labs',
  'Analytics', 'Robotics', 'Capital', 'Media', 'Networks', 'Pharma',
  'Retail', 'Aerospace', 'Education', 'Mobility', 'Materials', 'Insurance',
  'Telecom', 'Hospitality', 'Biotech', 'Manufacturing', 'Security',
  'Consulting', 'Payments', 'Cloud', 'Industries', 'Solutions', 'Digital',
]

export const LEGAL_SUFFIXES = ['Inc.', 'LLC', 'Ltd', 'Corp.', 'GmbH', 'Group', 'Co.', 'Pvt Ltd']

export type CompanyTier = 'smb' | 'midMarket' | 'enterprise'

export const TIER_VALUE_MULTIPLIER: Readonly<Record<CompanyTier, number>> = {
  smb: 0.35,
  midMarket: 1,
  enterprise: 3.5,
}

export interface DealTypeTemplate {
  readonly label: string
  /** Median deal size for a mid-market account. */
  readonly medianValue: number
  /** Spread of the log-normal distribution. */
  readonly sigma: number
  readonly weight: number
}

export const DEAL_TYPES: readonly DealTypeTemplate[] = [
  { label: 'New Business – Platform License', medianValue: 48_000, sigma: 0.8, weight: 24 },
  { label: 'Annual Renewal', medianValue: 36_000, sigma: 0.6, weight: 26 },
  { label: 'Seat Expansion', medianValue: 18_000, sigma: 0.7, weight: 18 },
  { label: 'Professional Services', medianValue: 22_000, sigma: 0.7, weight: 10 },
  { label: 'Pilot Program', medianValue: 8_500, sigma: 0.5, weight: 9 },
  { label: 'Enterprise Agreement', medianValue: 160_000, sigma: 0.7, weight: 8 },
  { label: 'Premium Support Upgrade', medianValue: 12_000, sigma: 0.5, weight: 5 },
]
