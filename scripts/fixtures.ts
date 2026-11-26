// Hand-written "AI answers" for the fictional sample nurse, used by the local tests.
export const sitiAminah = {
  personal: {
    fullName: 'SITI AMINAH BINTI AHMAD', phone: '012-345 6789, 019-876 5432', email: 'siti.aminah@example.com', dob: '1993-06-21',
    nationality: 'Malaysian', gender: 'Female', maritalStatus: 'Married', children: '2 (5 and 3 years)', religion: 'Islam', height: '158', weight: '55',
    address: 'No. 12, Jalan Mawar 3, Taman Bukit Indah, 81200 Johor Bahru, Johor', languages: ['Malay', 'English', 'english'],
  },
  passport: { number: 'A12345678', placeOfIssue: 'Johor Bahru', dateOfIssue: '2023-01-10', dateOfExpiry: 'Jan 2028' },
  education: [{ institution: 'Kolej Kejururawatan Johor Bahru', qualification: 'Diploma in Nursing', from: '2011-07-01', to: '2014-06-30' }],
  registration: { authority: 'Lembaga Jururawat Malaysia (LJM)', regNo: 'R/12345', regDate: '2015-03-02', validity: '', apcNo: 'APC 2026/88421', status: '' },
  noticePeriod: '1 month',
  jobs: [
    { employer: 'Hospital Sultanah Aminah', beds: '989', type: 'Government', area: 'Intensive Care Unit (ICU)', position: 'Staff Nurse', from: '2020-02-03', to: '', present: true, country: 'Malaysia', reasonForLeaving: '', duties: ['Care for ventilated and critically ill patients', 'Titrate inotropes and sedation as prescribed'] },
    { employer: 'KPJ Johor Specialist Hospital', beds: 'about 300', type: 'Private', area: 'Medical Ward', position: 'Staff Nurse', from: '2015-05', to: '2018-12', present: false, country: 'Malaysia', reasonForLeaving: 'Moved to a government hospital', duties: ['Admission and discharge of patients'] },
    { employer: 'Klinik Kesihatan Larkin', beds: '', type: '', area: 'Outpatient', position: 'Nurse', from: '2019', to: '2019-08', present: false, country: '', reasonForLeaving: '', duties: [] },
  ],
  others: { tattoo: 'no', tattooDetails: '', medicalIssue: '', underMedication: '', lastAttack: '', scoliosis: '', medicalOthers: '', workedInSingapore: 'No', finNo: '', sgEmployer: '', sgPeriod: '', sgTerminated: '', sgLegal: 'maybe' },
  covid: [{ vaccine: 'Pfizer', date: '2021-06-10' }, { vaccine: 'Pfizer', date: '2021-07-01' }],
  references: [{ name: 'Matron Rosnah binti Ali', designation: 'Matron, ICU', employer: 'Hospital Sultanah Aminah' }],
  photo: { page: 1, left: 0.75, top: 0.05, width: 0.15, height: 0.14 },
  lowConfidence: [{ field: 'jobs[2].from', reason: 'CV only says 2019' }, { field: 'registration.regNo', reason: 'Blurry' }],
  notes: ['Expected salary RM 4,500 mentioned in the cover letter.'],
}
