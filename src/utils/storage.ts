import { Question, GameSettings, GameRecord, DailySummary } from '../types';
import { DEFAULT_QUESTIONS } from '../data/defaultQuestions';
import { TOPIC_LIST } from '../data/topics';

// A régi kérdésbank külön kulcsot használt. Az új kulcs biztosítja, hogy a
// korábbi, böngészőben tárolt bűnmegelőzési kérdések ne töltődjenek vissza.
const LEGACY_QUESTIONS_KEY = 'smrfk_prevention_questions_v1';
const QUESTIONS_KEY = 'vizirendeszeti_questions_v1';
// A beállítások és a játékstatisztikák kulcsa változatlan: ezeket megőrizzük.
const SETTINGS_KEY = 'smrfk_prevention_settings_v1';
const HISTORY_KEY = 'smrfk_prevention_history_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  questionCount: 3,
  soundEnabled: true,
  adminPin: '12345',
};

export function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function loadQuestions(): Question[] {
  try {
    const raw = localStorage.getItem(QUESTIONS_KEY);
    // A régi kérdésbankot eltávolítjuk, az előzményeket és beállításokat nem.
    localStorage.removeItem(LEGACY_QUESTIONS_KEY);

    if (!raw) {
      saveQuestions(DEFAULT_QUESTIONS);
      return DEFAULT_QUESTIONS;
    }

    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const validQuestions = parsed.filter((q): q is Question =>
        q &&
        typeof q === 'object' &&
        typeof q.id === 'string' &&
        ['furdozes_szabalyai', 'viharjelzes', 'csonak_vizisport'].includes(q.topicId) &&
        typeof q.questionText === 'string' &&
        Array.isArray(q.options) &&
        q.options.length >= 2 &&
        Number.isInteger(q.correctIndex) &&
        q.correctIndex >= 0 &&
        q.correctIndex < q.options.length
      );
      if (validQuestions.length > 0) {
        const defaultQuestionById = new Map(
          DEFAULT_QUESTIONS.map((question) => [question.id, question] as const)
        );
        const hydratedQuestions = validQuestions.map((question) => {
          const storedExplanation = typeof question.explanation === 'string'
            ? question.explanation.trim()
            : '';
          const defaultQuestion = defaultQuestionById.get(question.id);
          const defaultExplanation = defaultQuestion?.questionText === question.questionText
            ? defaultQuestion.explanation
            : '';
          const explanation = storedExplanation || defaultExplanation;
          return { ...question, explanation };
        });
        // A korábban elmentett üres magyarázatokat az új szakmai szövegekkel egészítjük ki.
        if (hydratedQuestions.some((question, index) => question.explanation !== (validQuestions[index] as Question).explanation)) {
          saveQuestions(hydratedQuestions);
        }
        return hydratedQuestions;
      }
    }

    saveQuestions(DEFAULT_QUESTIONS);
    return DEFAULT_QUESTIONS;
  } catch (err) {
    console.error('Failed to load questions from storage', err);
    return DEFAULT_QUESTIONS;
  }
}

export function saveQuestions(questions: Question[]): void {
  try {
    localStorage.setItem(QUESTIONS_KEY, JSON.stringify(questions));
  } catch (err) {
    console.error('Failed to save questions to storage', err);
  }
}

export function resetQuestionsToDefault(): Question[] {
  saveQuestions(DEFAULT_QUESTIONS);
  return DEFAULT_QUESTIONS;
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.error('Failed to save settings', err);
  }
}

export function loadGameHistory(): GameRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGameRecord(record: GameRecord): void {
  try {
    const history = loadGameHistory();
    history.unshift(record);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 500)));
  } catch (err) {
    console.error('Failed to save game record', err);
  }
}

export function getDailySummary(dateStr: string = getTodayDateString()): DailySummary {
  const history = loadGameHistory();
  const todayGames = history.filter((g) => g.dateStr === dateStr);

  const topicStats: DailySummary['topicStats'] = Object.fromEntries(
    TOPIC_LIST.map((topic) => [topic.id, { spunCount: 0, answeredCount: 0, correctCount: 0 }])
  ) as DailySummary['topicStats'];

  let totalScoreSum = 0;
  let passedGames = 0;

  todayGames.forEach((game) => {
    if (game.passed) passedGames++;
    totalScoreSum += Number(game.percentage) || 0;

    (Array.isArray(game.answers) ? game.answers : []).forEach((ans) => {
      const stats = topicStats[ans.topicId];
      // A régi játékok korábbi témakörei nem részei az új bontásnak.
      if (!stats) return;
      stats.answeredCount++;
      if (ans.isCorrect) stats.correctCount++;
    });
  });

  const totalGames = todayGames.length;
  const averagePercentage = totalGames > 0 ? Math.round(totalScoreSum / totalGames) : 0;

  return {
    date: dateStr,
    totalGames,
    passedGames,
    averagePercentage,
    topicStats,
  };
}

export function clearTodayHistory(): void {
  try {
    const today = getTodayDateString();
    const history = loadGameHistory();
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.filter((g) => g.dateStr !== today)));
  } catch (err) {
    console.error('Failed to clear today history', err);
  }
}
