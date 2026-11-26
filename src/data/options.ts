// Pick-lists and suggestion chips used across the form.

const OTHER_NATIONALITIES = [
  'Afghan', 'Albanian', 'Algerian', 'American', 'Andorran', 'Angolan', 'Argentine', 'Armenian', 'Australian',
  'Austrian', 'Azerbaijani', 'Bahamian', 'Bahraini', 'Bangladeshi', 'Barbadian', 'Belarusian', 'Belgian',
  'Belizean', 'Beninese', 'Bhutanese', 'Bolivian', 'Bosnian', 'Botswanan', 'Brazilian', 'British', 'Bruneian',
  'Bulgarian', 'Burkinabé', 'Burmese', 'Burundian', 'Cambodian', 'Cameroonian', 'Canadian', 'Cape Verdean',
  'Central African', 'Chadian', 'Chilean', 'Chinese', 'Colombian', 'Comoran', 'Congolese', 'Costa Rican',
  'Croatian', 'Cuban', 'Cypriot', 'Czech', 'Danish', 'Djiboutian', 'Dominican', 'Dutch', 'East Timorese',
  'Ecuadorian', 'Egyptian', 'Emirati', 'Equatorial Guinean', 'Eritrean', 'Estonian', 'Ethiopian', 'Fijian',
  'Filipino', 'Finnish', 'French', 'Gabonese', 'Gambian', 'Georgian', 'German', 'Ghanaian', 'Greek', 'Grenadian',
  'Guatemalan', 'Guinean', 'Guyanese', 'Haitian', 'Honduran', 'Hong Konger', 'Hungarian', 'Icelandic', 'Indian',
  'Indonesian', 'Iranian', 'Iraqi', 'Irish', 'Israeli', 'Italian', 'Ivorian', 'Jamaican', 'Japanese', 'Jordanian',
  'Kazakhstani', 'Kenyan', 'Kuwaiti', 'Kyrgyz', 'Lao', 'Latvian', 'Lebanese', 'Liberian', 'Libyan', 'Lithuanian',
  'Luxembourgish', 'Macedonian', 'Malagasy', 'Malawian', 'Maldivian', 'Malian', 'Maltese', 'Mauritanian',
  'Mauritian', 'Mexican', 'Moldovan', 'Mongolian', 'Montenegrin', 'Moroccan', 'Mozambican', 'Namibian',
  'Nepalese', 'New Zealander', 'Nicaraguan', 'Nigerian', 'Nigerien', 'North Korean', 'Norwegian', 'Omani',
  'Pakistani', 'Palestinian', 'Panamanian', 'Papua New Guinean', 'Paraguayan', 'Peruvian', 'Polish', 'Portuguese',
  'Qatari', 'Romanian', 'Russian', 'Rwandan', 'Salvadoran', 'Samoan', 'Saudi', 'Senegalese', 'Serbian',
  'Seychellois', 'Sierra Leonean', 'Singaporean', 'Slovak', 'Slovenian', 'Somali', 'South African',
  'South Korean', 'South Sudanese', 'Spanish', 'Sri Lankan', 'Sudanese', 'Surinamese', 'Swazi', 'Swedish',
  'Swiss', 'Syrian', 'Taiwanese', 'Tajik', 'Tanzanian', 'Thai', 'Togolese', 'Tongan', 'Trinidadian', 'Tunisian',
  'Turkish', 'Turkmen', 'Ugandan', 'Ukrainian', 'Uruguayan', 'Uzbek', 'Venezuelan', 'Vietnamese', 'Yemeni',
  'Zambian', 'Zimbabwean',
]

// Malaysian first, then the nationalities we see most often, then everything else A–Z.
const COMMON_NATIONALITIES = ['Malaysian', 'Singaporean', 'Indian', 'Indonesian', 'Filipino', 'Bangladeshi', 'Pakistani']
export const NATIONALITIES = [
  ...COMMON_NATIONALITIES,
  ...OTHER_NATIONALITIES.filter((n) => !COMMON_NATIONALITIES.includes(n)),
]

export const COUNTRIES = [
  'Malaysia', 'Singapore', 'Brunei', 'Indonesia', 'Thailand', 'Philippines', 'India', 'Pakistan', 'Bangladesh',
  'Sri Lanka', 'Myanmar', 'Vietnam', 'China', 'Hong Kong', 'Taiwan', 'Japan', 'South Korea', 'Australia',
  'New Zealand', 'United Kingdom', 'Ireland', 'United States', 'Canada', 'Saudi Arabia', 'United Arab Emirates',
  'Qatar', 'Oman', 'Kuwait', 'Bahrain', 'Egypt', 'Jordan', 'Russia', 'Ukraine', 'Germany', 'Other',
]

export const MALAYSIAN_STATES = [
  'Johor', 'Kedah', 'Kelantan', 'Kuala Lumpur', 'Labuan', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Penang',
  'Perak', 'Perlis', 'Putrajaya', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu',
]

export const GENDERS = ['Male', 'Female']
export const MARITAL = ['Single', 'Married', 'Divorced', 'Widowed']
export const YES_NO = ['Yes', 'No']
export const NOTICE_PERIODS = ['Immediate', '1 month', '2 months', '3 months']
export const LANGUAGES = ['English', 'Malay', 'Mandarin', 'Tamil', 'Cantonese', 'Hokkien', 'Hindi', 'Arabic']
export const RELIGIONS = ['Islam', 'Christianity', 'Hinduism', 'Buddhism', 'Sikhism', 'Taoism']
export const POSITIONS = ['Staff Nurse', 'Registered Nurse', 'Senior Staff Nurse', 'Nursing Sister', 'Nurse Manager', 'Clinical Instructor']
export const AREAS = [
  'Intensive Care Unit (ICU)', 'Coronary Care Unit (CCU)', 'Neonatal ICU (NICU)', 'Paediatric ICU (PICU)', 'High Dependency Unit (HDU)',
  'Emergency Department', 'Operating Theatre', 'Medical Ward', 'Surgical Ward', 'Orthopaedic Ward', 'Paediatric Ward', 'Labour Room',
  'Maternity Ward', 'Oncology', 'Dialysis', 'Cath Lab', 'Outpatient',
]
export const HOSPITAL_TYPES = ['Government', 'Private', 'University / Teaching', 'Clinic']
export const QUALIFICATIONS = [
  'Diploma in Nursing', 'Bachelor of Nursing', 'Bachelor of Science in Nursing', 'Post-basic Critical Care Nursing',
  'Post-basic Perioperative Nursing', 'Post-basic Midwifery', 'Post-basic Renal Nursing', 'Master of Nursing',
]
export const VACCINES = ['Pfizer', 'Sinovac', 'AstraZeneca', 'Moderna', 'Sinopharm', 'CanSino', 'Johnson & Johnson']

/** The recruiters who use the tool. Their name goes in the sheet's “Converted by” column, never on the CV. */
export const RECRUITERS = ['Anis', 'Nadia', 'Fatin', 'Akhi', 'Santhya', 'Armand', 'Intern']
