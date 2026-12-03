export type TopicId =
  | 'furdozes_szabalyai'
  | 'viharjelzes'
  | 'csonak_vizisport';

export interface TopicInfo {
  id: TopicId;
  name: string;
  shortName: string;
  description: string;
  iconName: string;
  emoji: string;
  color: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  gradient: string;
}

export interface Question {
  id: string;
  topicId: TopicId;
  questionText: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface GameAnswer {
  questionId: string;
  topicId: TopicId;
  questionText: string;
  selectedOptionIndex: number;
  correctOptionIndex: number;
  options?: string[];
  isCorrect: boolean;
  explanation: string;
}

export interface GameRecord {
  id: string;
  timestamp: number;
  dateStr: string;
  totalQuestions: number;
  score: number;
  percentage: number;
  passed: boolean;
  answers: GameAnswer[];
}

export interface GameSettings {
  questionCount: 3 | 5;
  soundEnabled: boolean;
  adminPin: string;
}

export interface DailySummary {
  date: string;
  totalGames: number;
  passedGames: number;
  averagePercentage: number;
  topicStats: Record<TopicId, {
    spunCount: number;
    answeredCount: number;
    correctCount: number;
  }>;
}
