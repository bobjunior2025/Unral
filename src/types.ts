export type FichamentoType = 'Citação' | 'Resumo' | 'Comentário' | 'Trabalho Acadêmico' | 'Mapa Mental' | 'Transcrição';

export interface MindMapNode {
  id: string;
  text: string;
  children?: MindMapNode[];
}

export interface Reference {
  author: string;
  title: string;
  edition?: string;
  city?: string;
  publisher?: string;
  year: string;
}

export interface Citation {
  id: string;
  text: string;
  page?: string;
  authorYear?: string; // (SOBRENOME, ano)
}

export interface Fichamento {
  id: string;
  title: string;
  type: FichamentoType;
  reference: Reference;
  theme: string;
  mainIdeas: string[];
  contentSummary: string;
  citations: Citation[];
  criticalComments: string;
  keywords: string[];
  pagesFichadas: string;
  classQuestions?: string[];
  reasoning?: string;
  createdAt: number;
  updatedAt: number;
  isFavorite: boolean;
  // New fields for Academic Work
  academicContent?: string;
  academicStructure?: {
    format: 'Ensaio' | 'Questões' | 'Comparativo' | 'Relatório';
    introduction?: string;
    development?: string;
    conclusion?: string;
    sections?: {
      title: string;
      content: string;
    }[];
    references: string[];
  };
  aiDetectionScore?: number;
  isHumanized?: boolean;
  mindMapData?: MindMapNode;
  transcriptionContent?: string;
}

export interface Question {
  id: string;
  type: 'multiple-choice' | 'written';
  text: string;
  options?: string[]; // For multiple choice
  correctAnswer?: string; // For multiple choice
  userAnswer?: string;
  explanation?: string;
  isCorrect?: boolean;
}

export interface ExamLevel {
  level: number;
  questions: Question[];
}
