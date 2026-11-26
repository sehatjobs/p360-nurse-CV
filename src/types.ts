// The candidate's details, matching the P360 nurse CV template (public/P360_Nurse_CV_Template.docx).
// Dates are "YYYY-MM-DD", or "YYYY-MM" / "YYYY" when the CV only gives part of the date (never guessed).
// Empty string = not given yet.

export interface Personal {
  /** "Name (as per passport)" */
  fullName: string
  /** One or two numbers, comma-separated. */
  phone: string
  email: string
  dob: string
  nationality: string
  gender: string
  maritalStatus: string
  /** "No. & Age of Children (if any)", e.g. "2 (5 and 3 years)" or "None". */
  children: string
  religion: string
  /** Number in cm, e.g. "158". */
  height: string
  /** Number in kg, e.g. "55". */
  weight: string
  /** "Permanent Address" */
  address: string
  /** "Languages Known" */
  languages: string[]
}

export interface Passport {
  number: string
  placeOfIssue: string
  dateOfIssue: string
  dateOfExpiry: string
}

export interface Education {
  id: string
  institution: string
  qualification: string
  from: string
  to: string
}

export interface Registration {
  /** "Registration Authority", e.g. "Malaysian Nursing Board". */
  authority: string
  regNo: string
  regDate: string
  /** "Validity Period", e.g. "Lifetime". */
  validity: string
  /** "APC Registration No" */
  apcNo: string
  /** "Status", e.g. "Can receive on last working day". */
  status: string
}

export interface Job {
  id: string
  /** "Name of recent Employer" */
  employer: string
  /** "Bed Capacity" */
  beds: string
  /** "Type", e.g. "Government", "Private". */
  type: string
  /** "Area of Exposure", e.g. "Intensive Care Unit (ICU)". */
  area: string
  position: string
  from: string
  to: string
  present: boolean
  /** "Country of Employer" */
  country: string
  /** "Reason for Leaving" (printed for every job except the most recent one). */
  reasonForLeaving: string
  duties: string[]
}

export interface Others {
  /** "Yes", "No" or "" */
  tattoo: string
  /** "Location & Size (If yes)" */
  tattooDetails: string
  medicalIssue: string
  underMedication: string
  lastAttack: string
  /** "Degree (Scoliosis)" */
  scoliosis: string
  medicalOthers: string
  workedInSingapore: string
  finNo: string
  sgEmployer: string
  sgPeriod: string
  /** "Were you terminated/ asked to resign by your employer" */
  sgTerminated: string
  /** "Do you have any legal proceedings in Singapore" */
  sgLegal: string
}

export interface Dose {
  vaccine: string
  date: string
}

export interface Reference {
  id: string
  name: string
  designation: string
  employer: string
}

export interface FormData {
  personal: Personal
  passport: Passport
  education: Education[]
  registration: Registration
  /** "Notice Period" (printed under the most recent employer). */
  noticePeriod: string
  jobs: Job[]
  others: Others
  /** 1st, 2nd and 3rd dose. */
  covid: [Dose, Dose, Dose]
  references: Reference[]
  /** The candidate's explanation for each employment gap, by the gap's start month ("2019-01"). Not printed on the CV. */
  gapNotes: Record<string, string>
  /** The recruiter's own notes from the call. Not printed on the CV. */
  recruiterNotes: string
  /** CV lines and sections the recruiter chose not to show on the CV, e.g. "head|Phone", "section|covid" (see lib/hide.ts). */
  hidden: string[]
}
