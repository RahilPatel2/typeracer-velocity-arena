export type ParagraphCategoryId =
  | 'fundamentals'
  | 'arrays'
  | 'strings'
  | 'linked-lists'
  | 'stacks'
  | 'queues'
  | 'hashing'
  | 'trees'
  | 'heaps'
  | 'graphs'
  | 'searching'
  | 'sorting'
  | 'recursion'
  | 'dynamic-programming'
  | 'greedy'
  | 'complexity'
  | 'bit-manipulation'
  | 'string-algorithms'
  | 'advanced-structures'
  | 'operations';

export interface ParagraphCategoryMeta {
  id: ParagraphCategoryId;
  label: string;
  accent: string;
}

export const PARAGRAPH_CATEGORIES: ParagraphCategoryMeta[] = [
  { id: 'fundamentals', label: 'Fundamentals', accent: '#f59e0b' },
  { id: 'arrays', label: 'Arrays', accent: '#00e5ff' },
  { id: 'strings', label: 'Strings', accent: '#38bdf8' },
  { id: 'linked-lists', label: 'Linked Lists', accent: '#22c55e' },
  { id: 'stacks', label: 'Stacks', accent: '#14b8a6' },
  { id: 'queues', label: 'Queues', accent: '#06b6d4' },
  { id: 'hashing', label: 'Hashing', accent: '#eab308' },
  { id: 'trees', label: 'Trees', accent: '#10b981' },
  { id: 'heaps', label: 'Heaps', accent: '#818cf8' },
  { id: 'graphs', label: 'Graphs', accent: '#a855f7' },
  { id: 'searching', label: 'Searching', accent: '#60a5fa' },
  { id: 'sorting', label: 'Sorting', accent: '#f97316' },
  { id: 'recursion', label: 'Recursion', accent: '#ec4899' },
  { id: 'dynamic-programming', label: 'Dynamic Programming', accent: '#c084fc' },
  { id: 'greedy', label: 'Greedy Algorithms', accent: '#fb923c' },
  { id: 'complexity', label: 'Complexity & Big-O', accent: '#facc15' },
  { id: 'bit-manipulation', label: 'Bit Manipulation', accent: '#2dd4bf' },
  { id: 'string-algorithms', label: 'String Algorithms', accent: '#6366f1' },
  { id: 'advanced-structures', label: 'Advanced Structures', accent: '#ef4444' },
  { id: 'operations', label: 'Operations & Analysis', accent: '#94a3b8' },
];

export const CATEGORY_MAP: Record<ParagraphCategoryId, ParagraphCategoryMeta> =
  Object.fromEntries(PARAGRAPH_CATEGORIES.map((c) => [c.id, c])) as Record<
    ParagraphCategoryId,
    ParagraphCategoryMeta
  >;
