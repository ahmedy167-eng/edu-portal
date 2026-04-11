export interface EssayAnnotation {
  id: string;
  text: string;
  start: number;
  end: number;
  type: string;
  comment: string;
}

export interface AnnotationOption {
  value: string;
  label: string;
  description: string;
  group: 'Grammar' | 'Writing' | 'Mechanics';
  tone: 'blue' | 'red' | 'yellow' | 'emerald';
}

export interface SentenceSegment {
  id: string;
  text: string;
  start: number;
  end: number;
}

export const annotationTypeOptions: AnnotationOption[] = [
  { value: 'Gr', label: 'Grammar', description: 'Grammar issue in the sentence.', group: 'Grammar', tone: 'blue' },
  { value: 's/v', label: 'Subject-Verb Agreement', description: 'Subject and verb do not agree.', group: 'Grammar', tone: 'blue' },
  { value: 'ten', label: 'Tense', description: 'Verb tense is incorrect or inconsistent.', group: 'Grammar', tone: 'blue' },
  { value: 'WO', label: 'Word Order', description: 'Words are arranged in the wrong order.', group: 'Writing', tone: 'red' },
  { value: 'WW', label: 'Wrong Word', description: 'The chosen word does not fit the meaning.', group: 'Writing', tone: 'red' },
  { value: 'Run-on', label: 'Run-on sentence', description: 'Sentence is too long or improperly joined.', group: 'Writing', tone: 'red' },
  { value: 'Pun', label: 'Punctuation', description: 'Punctuation is missing or incorrect.', group: 'Mechanics', tone: 'yellow' },
  { value: 'Sp', label: 'Spelling', description: 'Word is spelled incorrectly.', group: 'Mechanics', tone: 'yellow' },
  { value: 'Art', label: 'Article', description: 'Article usage is missing or incorrect.', group: 'Mechanics', tone: 'yellow' },
  { value: 'Prep', label: 'Preposition', description: 'Preposition choice is incorrect.', group: 'Mechanics', tone: 'emerald' },
  { value: 'Pl', label: 'Plural', description: 'Singular and plural form need correction.', group: 'Mechanics', tone: 'emerald' },
  { value: 'Cp', label: 'Capitalization', description: 'Capitalization needs correction.', group: 'Mechanics', tone: 'emerald' },
  { value: 'Wf', label: 'Word Form', description: 'The word form should be changed.', group: 'Writing', tone: 'red' },
];

export const annotationTypeMap = Object.fromEntries(
  annotationTypeOptions.map((option) => [option.value, option.label]),
) as Record<string, string>;

export const annotationGroups = ['Grammar', 'Writing', 'Mechanics'] as const;

export const parseAnnotationTypes = (value: string) =>
  value
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);

export const getAnnotationOption = (type: string) =>
  annotationTypeOptions.find((option) => option.value === type);

export const getToneClasses = (type: string) => {
  const tone = getAnnotationOption(type)?.tone || 'blue';

  if (tone === 'red') {
    return {
      highlight: 'bg-rose-100 text-rose-950 ring-rose-200',
      bubble: 'border-rose-200 bg-white text-rose-950 shadow-rose-100/80',
      badge: 'bg-rose-500 text-white',
      border: 'border-rose-200',
      dot: 'bg-rose-500',
    };
  }

  if (tone === 'yellow') {
    return {
      highlight: 'bg-amber-100 text-amber-950 ring-amber-200',
      bubble: 'border-amber-200 bg-white text-amber-950 shadow-amber-100/80',
      badge: 'bg-amber-500 text-white',
      border: 'border-amber-200',
      dot: 'bg-amber-500',
    };
  }

  if (tone === 'emerald') {
    return {
      highlight: 'bg-emerald-100 text-emerald-950 ring-emerald-200',
      bubble: 'border-emerald-200 bg-white text-emerald-950 shadow-emerald-100/80',
      badge: 'bg-emerald-500 text-white',
      border: 'border-emerald-200',
      dot: 'bg-emerald-500',
    };
  }

  return {
    highlight: 'bg-sky-100 text-sky-950 ring-sky-200',
    bubble: 'border-sky-200 bg-white text-sky-950 shadow-sky-100/80',
    badge: 'bg-sky-500 text-white',
    border: 'border-sky-200',
    dot: 'bg-sky-500',
  };
};

export const splitEssayIntoSentences = (text: string): SentenceSegment[] => {
  const sentences: SentenceSegment[] = [];
  const blockRegex = /[^\n]+|\n+/g;
  let blockMatch: RegExpExecArray | null;

  while ((blockMatch = blockRegex.exec(text)) !== null) {
    const block = blockMatch[0];
    const blockStart = blockMatch.index;

    if (!block.trim()) {
      continue;
    }

    const sentenceRegex = /[^.!?\n]+(?:[.!?]+(?=\s|$|["')\]])|$)/g;
    let sentenceMatch: RegExpExecArray | null;

    while ((sentenceMatch = sentenceRegex.exec(block)) !== null) {
      const raw = sentenceMatch[0];
      const trimmedStart = raw.search(/\S/);
      const trimmedEnd = raw.length - (raw.match(/\s+$/)?.[0].length || 0);

      if (trimmedStart === -1) {
        continue;
      }

      const start = blockStart + sentenceMatch.index + trimmedStart;
      const end = blockStart + sentenceMatch.index + trimmedEnd;
      const sentenceText = text.slice(start, end);

      if (!sentenceText.trim()) {
        continue;
      }

      sentences.push({
        id: `${start}-${end}`,
        text: sentenceText.trim(),
        start,
        end,
      });
    }
  }

  if (sentences.length === 0 && text.trim()) {
    sentences.push({
      id: `0-${text.length}`,
      text: text.trim(),
      start: 0,
      end: text.length,
    });
  }

  return sentences;
};
