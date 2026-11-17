/**
 * Shared catalog for real baseline seed (Jordanian universities + global specialties).
 * Specialties are global — Field Training visibility uses specialty_id only.
 */

const REAL_BASELINE_MARKER = 'real_baseline=true';

/**
 * Real Jordanian universities — stored in DB; registration loads from API.
 * `name` is the canonical Arabic name (unique in universities.name).
 */
const REAL_UNIVERSITIES = [
  {
    name: 'جامعة مؤتة',
    nameEn: 'Mutah University',
    domain: 'mutah.edu.jo',
    website: 'https://www.mutah.edu.jo/',
    city: 'Karak',
    country: 'Jordan',
    contact_email: 'info@mutah.edu.jo',
  },
  {
    name: 'جامعة الطفيلة التقنية',
    nameEn: 'Tafila Technical University',
    domain: 'ttu.edu.jo',
    website: 'https://www.ttu.edu.jo/',
    city: 'Tafila',
    country: 'Jordan',
    contact_email: 'info@ttu.edu.jo',
  },
  {
    name: 'جامعة الحسين التقنية',
    nameEn: 'Al Hussein Technical University',
    domain: 'htu.edu.jo',
    website: 'https://www.htu.edu.jo/',
    city: 'Amman',
    country: 'Jordan',
    contact_email: 'info@htu.edu.jo',
  },
  {
    name: 'جامعة الزيتونة الأردنية',
    nameEn: 'Al-Zaytoonah University of Jordan',
    domain: 'zuj.edu.jo',
    website: 'https://www.zuj.edu.jo/',
    city: 'Amman',
    country: 'Jordan',
    contact_email: 'info@zuj.edu.jo',
  },
  {
    name: 'جامعة اليرموك',
    nameEn: 'Yarmouk University',
    domain: 'yu.edu.jo',
    website: 'https://www.yu.edu.jo/',
    city: 'Irbid',
    country: 'Jordan',
    contact_email: 'info@yu.edu.jo',
  },
  {
    name: 'جامعة الزرقاء الخاصة',
    nameEn: 'Zarqa Private University',
    /** Preferred org/university code (no separate slug column). */
    code: 'zarqa-private-university',
    shortName: 'ZU',
    domain: 'zu.edu.jo',
    website: 'https://www.zu.edu.jo/',
    city: 'Zarqa',
    country: 'Jordan',
    contact_email: 'info@zu.edu.jo',
    /** Alternate names that must resolve to this same university (not create duplicates). */
    nameAliases: ['جامعة الزرقاء'],
    nameEnAliases: ['Zarqa University', 'Zarqa Private University'],
  },
  {
    name: 'جامعة الإسراء',
    nameEn: 'Al-Isra University',
    code: 'isra-university',
    shortName: 'IU',
    domain: 'iu.edu.jo',
    website: 'https://www.iu.edu.jo/',
    city: 'Amman',
    country: 'Jordan',
    contact_email: 'info@iu.edu.jo',
    nameAliases: ['الإسراء', 'جامعة الاسراء'],
    nameEnAliases: ['Isra University', 'Al Isra University', 'Al-Isra University'],
  },
  {
    name: 'جامعة عمان الأهلية',
    nameEn: 'Al-Ahliyya Amman University',
    code: 'amman-ahliyya-university',
    shortName: 'AAU',
    domain: 'ammanu.edu.jo',
    website: 'https://www.ammanu.edu.jo/',
    city: 'Amman',
    country: 'Jordan',
    contact_email: 'Public@ammanu.edu.jo',
    nameAliases: ['عمان الأهلية', 'الجامعة الأهلية', 'جامعة عمان الاهلية'],
    nameEnAliases: [
      'Amman Ahliyya University',
      'Al Ahliyya Amman University',
      'Ahliyya Amman University',
    ],
  },
  {
    name: 'جامعة الشرق الأوسط',
    nameEn: 'Middle East University',
    code: 'middle-east-university',
    shortName: 'MEU',
    domain: 'meu.edu.jo',
    website: 'https://www.meu.edu.jo/',
    city: 'Amman',
    country: 'Jordan',
    contact_email: 'info@meu.edu.jo',
    nameAliases: ['الشرق الأوسط', 'الشرق الاوسط'],
    nameEnAliases: ['Middle East University', 'MEU'],
  },
  {
    name: 'جامعة العقبة للتكنولوجيا',
    nameEn: 'Aqaba University of Technology',
    code: 'AUT',
    shortName: 'AUT',
    domain: 'aut.edu.jo',
    website: 'https://www.aut.edu.jo/',
    city: 'Aqaba',
    country: 'Jordan',
    contact_email: 'info@aut.edu.jo',
    nameAliases: ['جامعة العقبة', 'العقبة للتكنولوجيا', 'جامعة العقبة للتكنلوجيا'],
    nameEnAliases: [
      'Aqaba University of Technology',
      'AUT',
      'Aqaba University',
    ],
  },
];

const REQUIRED_ROLES = [
  { code: 'super_admin', name: 'Super Admin', scope: 'global' },
  { code: 'admin', name: 'Admin', scope: 'university', description: 'University or staff admin (scoped by primary_university_id).' },
  { code: 'instructor', name: 'Instructor', scope: 'university', description: 'University / field-training instructor.' },
  { code: 'trainer', name: 'Trainer', scope: 'university', description: 'Institution training-course trainer.' },
  { code: 'trainee', name: 'Trainee', scope: 'university', description: 'Institution training-course trainee.' },
  { code: 'student', name: 'Student', scope: 'university' },
  { code: 'reviewer', name: 'Reviewer', scope: 'university', description: 'University-scoped read-only reviewer.' },
];

const SPECIALTY_CATALOG = [
  { name_ar: 'الأمن السيبراني', name_en: 'Cybersecurity', code: 'CYB' },
  { name_ar: 'هندسة البرمجيات', name_en: 'Software Engineering', code: 'SWE' },
  { name_ar: 'الذكاء الاصطناعي', name_en: 'Artificial Intelligence', code: 'AI' },
  { name_ar: 'علم البيانات', name_en: 'Data Science', code: 'DS' },
  { name_ar: 'علم الحاسوب', name_en: 'Computer Science', code: 'CS' },
  { name_ar: 'تكنولوجيا المعلومات', name_en: 'Information Technology', code: 'IT' },
  { name_ar: 'الشبكات', name_en: 'Networks', code: 'NET' },
  { name_ar: 'نظم المعلومات الحاسوبية', name_en: 'Computer Information Systems', code: 'CIS' },
  { name_ar: 'هندسة الحاسوب', name_en: 'Computer Engineering', code: 'CE' },
  { name_ar: 'نظم المعلومات الإدارية', name_en: 'Management Information Systems', code: 'MIS' },
  { name_ar: 'حوسبة الأجهزة الذكية', name_en: 'Smart Devices Computing', code: 'SMART_DEVICES_COMPUTING' },
  {
    name_ar: 'علم البيانات والذكاء الاصطناعي',
    name_en: 'Data Science and Artificial Intelligence',
    code: 'DS_AI',
  },
  {
    name_ar: 'الذكاء الاصطناعي وعلم البيانات',
    name_en: 'Artificial Intelligence and Data Science',
    code: 'AI_DS',
  },
  {
    name_ar: 'تطوير وتصميم الألعاب',
    name_en: 'Game Development and Design',
    code: 'GAME_DEV',
  },
  {
    name_ar: 'تكنولوجيا معلومات الأعمال',
    name_en: 'Business Information Technology',
    code: 'BIT',
  },
  {
    name_ar: 'الواقع الرقمي وتطوير الألعاب',
    name_en: 'Digital Reality and Game Development',
    code: 'DRGD',
  },
  { name_ar: 'إدارة الأعمال', name_en: 'Business Administration', code: 'BA' },
  { name_ar: 'المحاسبة', name_en: 'Accounting', code: 'ACC' },
  {
    name_ar: 'الإدارة المالية والمصرفية',
    name_en: 'Finance Management and Banking',
    code: 'FIN',
  },
  { name_ar: 'التسويق الرقمي', name_en: 'Digital Marketing', code: 'DMKT' },
  {
    name_ar: 'الإدارة اللوجستية والرقمية',
    name_en: 'Digital Logistics Management',
    code: 'DLOG',
  },
];

/**
 * University-specific programs for student registration (IT + selected business faculties).
 * `canonicalCode` links to SPECIALTY_CATALOG for Field Training matching.
 */
const UNIVERSITY_SPECIALTY_CATALOG = [
  {
    universityDomain: 'mutah.edu.jo',
    collegeNameAr: 'كلية تكنولوجيا المعلومات',
    collegeNameEn: 'College of Information Technology',
    programs: [
      {
        name_ar: 'علم الحاسوب',
        name_en: 'Computer Science',
        code: 'COMPUTER_SCIENCE',
        canonicalCode: 'CS',
      },
      {
        name_ar: 'أمن المعلومات والأدلة الرقمية',
        name_en: 'Information Security and Digital Forensics',
        code: 'INFORMATION_SECURITY_DIGITAL_FORENSICS',
        canonicalCode: 'CYB',
      },
      {
        name_ar: 'نظم المعلومات الحاسوبية',
        name_en: 'Computer Information Systems',
        code: 'COMPUTER_INFORMATION_SYSTEMS',
        canonicalCode: 'CIS',
      },
      {
        name_ar: 'علم البيانات والذكاء الاصطناعي',
        name_en: 'Data Science and Artificial Intelligence',
        code: 'DATA_SCIENCE_AI',
        canonicalCode: 'DS_AI',
      },
      {
        name_ar: 'هندسة البرمجيات',
        name_en: 'Software Engineering',
        code: 'SOFTWARE_ENGINEERING',
        canonicalCode: 'SWE',
      },
    ],
  },
  {
    universityDomain: 'ttu.edu.jo',
    collegeNameAr: 'كلية تكنولوجيا المعلومات والاتصالات',
    collegeNameEn: 'College of Information Technology and Communications',
    programs: [
      {
        name_ar: 'نظم المعلومات الحاسوبية',
        name_en: 'Computer Information Systems',
        code: 'COMPUTER_INFORMATION_SYSTEMS',
        canonicalCode: 'CIS',
      },
      {
        name_ar: 'حوسبة الأجهزة الذكية',
        name_en: 'Smart Devices Computing',
        code: 'SMART_DEVICES_COMPUTING',
        canonicalCode: 'SMART_DEVICES_COMPUTING',
      },
      {
        name_ar: 'الذكاء الاصطناعي وعلم البيانات',
        name_en: 'Artificial Intelligence and Data Science',
        code: 'AI_DATA_SCIENCE',
        canonicalCode: 'AI_DS',
      },
      {
        name_ar: 'الأمن السيبراني',
        name_en: 'Cybersecurity',
        code: 'CYBERSECURITY',
        canonicalCode: 'CYB',
      },
    ],
  },
  {
    universityDomain: 'htu.edu.jo',
    collegeNameAr: 'كلية الحوسبة والمعلوماتية',
    collegeNameEn: 'College of Computing and Informatics',
    programs: [
      {
        name_ar: 'علم الحاسوب',
        name_en: 'Computer Science',
        code: 'COMPUTER_SCIENCE',
        canonicalCode: 'CS',
      },
      {
        name_ar: 'الأمن السيبراني',
        name_en: 'Cybersecurity',
        code: 'CYBERSECURITY',
        canonicalCode: 'CYB',
      },
      {
        name_ar: 'علم البيانات والذكاء الاصطناعي',
        name_en: 'Data Science and Artificial Intelligence',
        code: 'DATA_SCIENCE_AI',
        canonicalCode: 'DS_AI',
      },
      {
        name_ar: 'برنامج تطوير وتصميم الألعاب',
        name_en: 'Game Development and Design',
        code: 'GAME_DEVELOPMENT_DESIGN',
        canonicalCode: 'GAME_DEV',
      },
    ],
  },
  {
    universityDomain: 'zuj.edu.jo',
    collegeNameAr: 'كلية تكنولوجيا المعلومات',
    collegeNameEn: 'College of Information Technology',
    programs: [
      {
        name_ar: 'علم حاسوب',
        name_en: 'Computer Science',
        code: 'COMPUTER_SCIENCE',
        canonicalCode: 'CS',
      },
      {
        name_ar: 'هندسة البرمجيات',
        name_en: 'Software Engineering',
        code: 'SOFTWARE_ENGINEERING',
        canonicalCode: 'SWE',
      },
      {
        name_ar: 'علم البيانات والذكاء الاصطناعي',
        name_en: 'Data Science and Artificial Intelligence',
        code: 'DATA_SCIENCE_AI',
        canonicalCode: 'DS_AI',
      },
      {
        name_ar: 'الأمن السيبراني',
        name_en: 'Cybersecurity',
        code: 'CYBERSECURITY',
        canonicalCode: 'CYB',
      },
    ],
  },
  {
    universityDomain: 'yu.edu.jo',
    collegeNameAr: 'كلية تكنولوجيا المعلومات وعلوم الحاسوب',
    collegeNameEn: 'College of Information Technology and Computer Science',
    programs: [
      {
        name_ar: 'علوم الحاسوب',
        name_en: 'Computer Science',
        code: 'COMPUTER_SCIENCE',
        canonicalCode: 'CS',
      },
      {
        name_ar: 'نظم المعلومات الحاسوبية',
        name_en: 'Computer Information Systems',
        code: 'COMPUTER_INFORMATION_SYSTEMS',
        canonicalCode: 'CIS',
      },
      {
        name_ar: 'تكنولوجيا معلومات الأعمال',
        name_en: 'Business Information Technology',
        code: 'BUSINESS_INFORMATION_TECHNOLOGY',
        canonicalCode: 'BIT',
      },
      {
        name_ar: 'الأمن السيبراني',
        name_en: 'Cybersecurity',
        code: 'CYBERSECURITY',
        canonicalCode: 'CYB',
      },
      {
        name_ar: 'علم البيانات والذكاء الاصطناعي',
        name_en: 'Data Science and Artificial Intelligence',
        code: 'DATA_SCIENCE_AI',
        canonicalCode: 'DS_AI',
      },
      {
        name_ar: 'الواقع الرقمي وتطوير الألعاب',
        name_en: 'Digital Reality and Game Development',
        code: 'DIGITAL_REALITY_GAME_DEVELOPMENT',
        canonicalCode: 'DRGD',
      },
    ],
  },
  {
    universityDomain: 'zu.edu.jo',
    collegeNameAr: 'كلية تكنولوجيا المعلومات',
    collegeNameEn: 'Faculty of Information Technology',
    programs: [
      {
        name_ar: 'علم الحاسوب',
        name_en: 'Computer Science',
        code: 'COMPUTER_SCIENCE',
        canonicalCode: 'CS',
      },
      {
        name_ar: 'هندسة البرمجيات',
        name_en: 'Software Engineering',
        code: 'SOFTWARE_ENGINEERING',
        canonicalCode: 'SWE',
      },
      {
        name_ar: 'الذكاء الاصطناعي',
        name_en: 'Artificial Intelligence',
        code: 'ARTIFICIAL_INTELLIGENCE',
        canonicalCode: 'AI',
      },
      {
        name_ar: 'الأمن السيبراني',
        name_en: 'Cybersecurity',
        code: 'CYBERSECURITY',
        canonicalCode: 'CYB',
      },
    ],
  },
  /**
   * Isra University — Faculty of Business (official IU bachelor programs).
   * Source: iu.edu.jo Faculty of Business.
   */
  {
    universityDomain: 'iu.edu.jo',
    collegeNameAr: 'كلية الأعمال',
    collegeNameEn: 'Faculty of Business',
    programs: [
      {
        name_ar: 'إدارة الأعمال',
        name_en: 'Business Administration',
        code: 'BUSINESS_ADMINISTRATION',
        canonicalCode: 'BA',
      },
      {
        name_ar: 'المحاسبة',
        name_en: 'Accounting',
        code: 'ACCOUNTING',
        canonicalCode: 'ACC',
      },
      {
        name_ar: 'الإدارة المالية والمصرفية',
        name_en: 'Finance Management and Banking',
        code: 'FINANCE_BANKING',
        canonicalCode: 'FIN',
      },
      {
        name_ar: 'نظم المعلومات الإدارية',
        name_en: 'Management Information Systems',
        code: 'MANAGEMENT_INFORMATION_SYSTEMS',
        canonicalCode: 'MIS',
      },
      {
        name_ar: 'التسويق الرقمي',
        name_en: 'Digital Marketing',
        code: 'DIGITAL_MARKETING',
        canonicalCode: 'DMKT',
      },
      {
        name_ar: 'الإدارة اللوجستية والرقمية',
        name_en: 'Digital Logistics Management',
        code: 'DIGITAL_LOGISTICS',
        canonicalCode: 'DLOG',
      },
    ],
  },
  /**
   * Isra University — Faculty of Information Technology (official IU bachelor programs).
   * Source: iu.edu.jo undergraduate IT programs.
   */
  {
    universityDomain: 'iu.edu.jo',
    collegeNameAr: 'كلية تكنولوجيا المعلومات',
    collegeNameEn: 'Faculty of Information Technology',
    programs: [
      {
        name_ar: 'علم الحاسوب',
        name_en: 'Computer Science',
        code: 'COMPUTER_SCIENCE',
        canonicalCode: 'CS',
      },
      {
        name_ar: 'علم الحاسوب / الوسائط المتعددة',
        name_en: 'Computer Science / Multimedia',
        code: 'COMPUTER_SCIENCE_MULTIMEDIA',
        canonicalCode: 'CS',
      },
      {
        name_ar: 'علم الحاسوب / شبكات الحاسوب',
        name_en: 'Computer Science / Computer Networks',
        code: 'COMPUTER_SCIENCE_NETWORKS',
        canonicalCode: 'NET',
      },
      {
        name_ar: 'نظم المعلومات الحاسوبية',
        name_en: 'Computer Information Systems',
        code: 'COMPUTER_INFORMATION_SYSTEMS',
        canonicalCode: 'CIS',
      },
      {
        name_ar: 'هندسة البرمجيات',
        name_en: 'Software Engineering',
        code: 'SOFTWARE_ENGINEERING',
        canonicalCode: 'SWE',
      },
      {
        name_ar: 'الأمن السيبراني',
        name_en: 'Cybersecurity',
        code: 'CYBERSECURITY',
        canonicalCode: 'CYB',
      },
      {
        name_ar: 'علم البيانات والذكاء الاصطناعي',
        name_en: 'Data Science and Artificial Intelligence',
        code: 'DATA_SCIENCE_AI',
        canonicalCode: 'DS_AI',
      },
    ],
  },
  /**
   * Middle East University — Faculty of Information Technology (official MEU bachelor programs).
   * Source: meu.edu.jo / sp.meu.edu.jo — Computer Science, Software Engineering, Cybersecurity, Data Science & AI.
   */
  {
    universityDomain: 'meu.edu.jo',
    collegeNameAr: 'كلية تكنولوجيا المعلومات',
    collegeNameEn: 'Faculty of Information Technology',
    programs: [
      {
        name_ar: 'علم الحاسوب',
        name_en: 'Computer Science',
        code: 'COMPUTER_SCIENCE',
        canonicalCode: 'CS',
      },
      {
        name_ar: 'هندسة البرمجيات',
        name_en: 'Software Engineering',
        code: 'SOFTWARE_ENGINEERING',
        canonicalCode: 'SWE',
      },
      {
        name_ar: 'الأمن السيبراني',
        name_en: 'Cybersecurity',
        code: 'CYBERSECURITY',
        canonicalCode: 'CYB',
      },
      {
        name_ar: 'علم البيانات والذكاء الاصطناعي',
        name_en: 'Data Science and Artificial Intelligence',
        code: 'DATA_SCIENCE_AI',
        canonicalCode: 'DS_AI',
      },
    ],
  },
  /**
   * Al-Ahliyya Amman University — Faculty of Information Technology (official AAU bachelor programs only).
   * Source: fit.ammanu.edu.jo / AAU FIT student handbook — CS, Software Engineering,
   * Networks and Cybersecurity, Data Science and Artificial Intelligence.
   * Do not invent extra IT majors not listed by the faculty.
   */
  {
    universityDomain: 'ammanu.edu.jo',
    collegeNameAr: 'كلية تقنية المعلومات',
    collegeNameEn: 'Faculty of Information Technology',
    programs: [
      {
        name_ar: 'علم الحاسوب',
        name_en: 'Computer Science',
        code: 'COMPUTER_SCIENCE',
        canonicalCode: 'CS',
      },
      {
        name_ar: 'هندسة البرمجيات',
        name_en: 'Software Engineering',
        code: 'SOFTWARE_ENGINEERING',
        canonicalCode: 'SWE',
      },
      {
        name_ar: 'الشبكات والأمن السيبراني',
        name_en: 'Networks and Cybersecurity',
        code: 'NETWORKS_AND_CYBERSECURITY',
        canonicalCode: 'CYB',
      },
      {
        name_ar: 'علم البيانات والذكاء الاصطناعي',
        name_en: 'Data Science and Artificial Intelligence',
        code: 'DATA_SCIENCE_AI',
        canonicalCode: 'DS_AI',
      },
    ],
  },
];

/**
 * University-specific programs that must not appear in registration (deactivated, not deleted).
 * Matched by university domain + code and/or Arabic name fragment.
 */
const DEACTIVATE_UNIVERSITY_SPECIALTY_RULES = [
  {
    universityDomain: 'zuj.edu.jo',
    codes: ['MATHEMATICS', 'MATH'],
    nameArIncludes: ['الرياضيات', 'رياضيات'],
  },
];

/** Demo markers — only delete records matching these safe identifiers. */
const DEMO_ANALYTICS_MARKER = 'demo_analytics=true';

const DEMO_UNIVERSITY_NAMES = ['BATTECHNO University', 'Demo LMS University'];

const DEMO_EMAIL_SUFFIXES = ['.analytics.lms', '@demo-lms.test'];

const DEMO_TRACK_PREFIXES = ['DA-TRK-', 'TTU-TRK-'];
const DEMO_MC_PREFIXES = ['DA-MC-', 'TTU-MC-'];
const DEMO_COURSE_SLUG_PREFIX = 'demo-analytics-';
const DEMO_FT_SLUG_PREFIX = 'demo-analytics-ft-';

function buildUniversityNotes({ nameEn, city, country, website }) {
  return `${REAL_BASELINE_MARKER} | en: ${nameEn} | city: ${city} | country: ${country} | website: ${website}`;
}

module.exports = {
  REAL_BASELINE_MARKER,
  REAL_UNIVERSITIES,
  REQUIRED_ROLES,
  SPECIALTY_CATALOG,
  UNIVERSITY_SPECIALTY_CATALOG,
  DEACTIVATE_UNIVERSITY_SPECIALTY_RULES,
  buildUniversityNotes,
  DEMO_ANALYTICS_MARKER,
  DEMO_UNIVERSITY_NAMES,
  DEMO_EMAIL_SUFFIXES,
  DEMO_TRACK_PREFIXES,
  DEMO_MC_PREFIXES,
  DEMO_COURSE_SLUG_PREFIX,
  DEMO_FT_SLUG_PREFIX,
};
