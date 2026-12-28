export const TASK_TYPES = [
  'DOCUMENT_ASSIGNMENT',
  'PROGRAMMING_ASSIGNMENT',
  'PRACTICAL_LAB',
  'RESEARCH_ASSIGNMENT',
  'DESIGN_ASSIGNMENT',
  'VIDEO_ASSIGNMENT',
  'ONLINE_QUIZ',
  'CASE_STUDY',
  'TEAM_ASSIGNMENT',
  'TECHNICAL_INTERVIEW',
  'FINAL_PROJECT',
];

export const FIELD_KINDS = [
  'pdf',
  'word',
  'zip',
  'source',
  'image',
  'github',
  'figma',
  'video',
  'website',
  'written',
  'structured',
  'attachment',
];

const FORMAT_EXTENSIONS = {
  pdf: ['.pdf'],
  word: ['.doc', '.docx'],
  zip: ['.zip'],
  source: ['.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.c', '.cpp', '.cs', '.php', '.html', '.css', '.json', '.sql', '.md'],
  image: ['.png', '.jpg', '.jpeg', '.webp', '.gif'],
  video: ['.mp4', '.webm', '.mov'],
};

function field(kind, required = false) {
  return {
    id: kind,
    kind,
    required,
    label: kind,
    permitted_formats: FORMAT_EXTENSIONS[kind] || null,
    max_bytes: 100 * 1024 * 1024,
    instructions: null,
  };
}

export function defaultConfigForType(taskType) {
  switch (taskType) {
    case 'DOCUMENT_ASSIGNMENT':
    case 'RESEARCH_ASSIGNMENT':
      return { fields: [field('pdf', true), field('word'), field('written')] };
    case 'PROGRAMMING_ASSIGNMENT':
      return { fields: [field('source'), field('zip', true), field('github'), field('written')] };
    case 'PRACTICAL_LAB':
      return { fields: [field('image', true), field('pdf'), field('written', true)] };
    case 'DESIGN_ASSIGNMENT':
      return { fields: [field('image', true), field('figma'), field('pdf')] };
    case 'VIDEO_ASSIGNMENT':
      return { fields: [field('video'), field('website', true), field('written')] };
    case 'ONLINE_QUIZ':
      return { allow_draft: false, fields: [field('written')] };
    case 'CASE_STUDY':
      return { fields: [field('written', true), field('pdf'), field('attachment')] };
    case 'TEAM_ASSIGNMENT':
      return { fields: [field('attachment', true), field('written'), field('github')] };
    case 'TECHNICAL_INTERVIEW':
      return { fields: [field('written', true), field('structured'), field('attachment')] };
    case 'FINAL_PROJECT':
      return { fields: [field('pdf'), field('zip'), field('github'), field('website', true), field('written', true), field('attachment')] };
    default:
      return { legacy: true, fields: [field('attachment'), field('website'), field('written')] };
  }
}

export function capabilityNotice(taskType) {
  if (taskType === 'TEAM_ASSIGNMENT') return 'teamWorkspaceAvailable';
  if (taskType === 'PROGRAMMING_ASSIGNMENT') return 'codeTestingIncomplete';
  if (taskType === 'ONLINE_QUIZ') return 'quizUsesAssessments';
  return null;
}

export function acceptForField(kind) {
  return (FORMAT_EXTENSIONS[kind] || []).join(',') || undefined;
}

export function fileExtension(name) {
  const base = String(name || '');
  const idx = base.lastIndexOf('.');
  return idx > 0 ? base.slice(idx).toLowerCase() : '';
}
