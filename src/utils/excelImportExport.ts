import * as XLSX from 'xlsx';
import { Question, TopicId, DailySummary, GameRecord } from '../types';
import { TOPICS, TOPIC_LIST } from '../data/topics';

function normalizeStr(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function mapTopicStringToId(value: string): TopicId | null {
  const normalized = normalizeStr(String(value || ''));
  if (normalized.includes('furdo')) return 'furdozes_szabalyai';
  if (normalized.includes('vihar')) return 'viharjelzes';
  if (normalized.includes('csonak') || normalized.includes('vizisport') || normalized.includes('vizisporteszkoz')) {
    return 'csonak_vizisport';
  }
  return null;
}

export function parseCorrectAnswer(value: unknown): number {
  if (typeof value === 'number') {
    if (value >= 1 && value <= 4) return value - 1;
    if (value >= 0 && value <= 3) return value;
  }
  const text = String(value || '').trim().toUpperCase();
  if (text === 'A' || text === '1') return 0;
  if (text === 'B' || text === '2') return 1;
  if (text === 'C' || text === '3') return 2;
  if (text === 'D' || text === '4') return 3;
  return 0;
}

export interface ImportResult {
  success: boolean;
  importedQuestions: Question[];
  totalParsed: number;
  errors: string[];
}

export async function parseExcelOrCsvFile(file: File): Promise<ImportResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const buffer = event.target?.result;
        if (!buffer) {
          resolve({ success: false, importedQuestions: [], totalParsed: 0, errors: ['A fájl üres vagy nem olvasható.'] });
          return;
        }

        const workbook = XLSX.read(buffer, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) {
          resolve({ success: false, importedQuestions: [], totalParsed: 0, errors: ['Nem található munkalap a fájlban.'] });
          return;
        }

        const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheetName], { defval: '' });
        if (!rawRows.length) {
          resolve({ success: false, importedQuestions: [], totalParsed: 0, errors: ['A táblázat nem tartalmaz sorokat.'] });
          return;
        }

        const importedQuestions: Question[] = [];
        const errors: string[] = [];

        rawRows.forEach((row, index) => {
          const rowNumber = index + 2;
          const keys = Object.keys(row);
          const findValue = (...aliases: string[]): string => {
            for (const alias of aliases) {
              const normalizedAlias = normalizeStr(alias);
              const key = keys.find((candidate) => normalizeStr(candidate) === normalizedAlias);
              if (key && row[key] !== undefined && row[key] !== null) return String(row[key]).trim();
            }
            for (const alias of aliases) {
              const normalizedAlias = normalizeStr(alias);
              const key = keys.find((candidate) => normalizeStr(candidate).includes(normalizedAlias));
              if (key && row[key] !== undefined && row[key] !== null) return String(row[key]).trim();
            }
            return '';
          };

          const rawTopic = findValue('temakor_azonosito', 'temakor', 'topic', 'kategoria', 'tema', 'topicid');
          const questionText = findValue('kerdes', 'question', 'kerdesszoveg');
          const optionA = findValue('valasz_a', 'valasza', 'opcio_a', 'opcio1', 'valasz1');
          const optionB = findValue('valasz_b', 'valaszb', 'opcio_b', 'opcio2', 'valasz2');
          const optionC = findValue('valasz_c', 'valaszc', 'opcio_c', 'opcio3', 'valasz3');
          const optionD = findValue('valasz_d', 'valaszd', 'opcio_d', 'opcio4', 'valasz4');
          const rawCorrect = findValue('helyes_valasz', 'helyes', 'correct', 'megoldas', 'helyesindex');
          const explanation = findValue('magyarazat', 'tanacs', 'explanation', 'indoklas');

          if (!questionText) {
            errors.push(`${rowNumber}. sor: Hiányzó kérdésszöveg.`);
            return;
          }

          const topicId = mapTopicStringToId(rawTopic);
          if (!topicId) {
            errors.push(`${rowNumber}. sor: A témakör nem azonosítható. A három engedélyezett témakör egyikét add meg.`);
            return;
          }

          const options = [optionA, optionB, optionC, optionD].filter((option) => option.length > 0);
          if (options.length < 2) {
            errors.push(`${rowNumber}. sor: Legalább két válaszlehetőség kötelező.`);
            return;
          }

          const correctIndex = parseCorrectAnswer(rawCorrect);
          if (correctIndex >= options.length) {
            errors.push(`${rowNumber}. sor: A megadott helyes válasz nem létező válaszlehetőség.`);
            return;
          }

          importedQuestions.push({
            id: `custom_${Date.now()}_${index}_${Math.random().toString(36).substring(2, 7)}`,
            topicId,
            questionText,
            options,
            correctIndex,
            explanation,
          });
        });

        resolve({
          success: importedQuestions.length > 0,
          importedQuestions,
          totalParsed: importedQuestions.length,
          errors: importedQuestions.length > 0 ? errors : (errors.length ? errors : ['Nem sikerült felismerni érvényes kérdéseket a fájlból.']),
        });
      } catch (error) {
        resolve({
          success: false,
          importedQuestions: [],
          totalParsed: 0,
          errors: [`Fájl feldolgozási hiba: ${(error as Error).message}`],
        });
      }
    };

    reader.onerror = () => resolve({
      success: false,
      importedQuestions: [],
      totalParsed: 0,
      errors: ['A fájl beolvasása nem sikerült.'],
    });
    reader.readAsBinaryString(file);
  });
}

export function exportQuestionsToExcel(questions: Question[], format: 'xlsx' | 'csv' = 'xlsx') {
  const rows = questions.map((question, index) => {
    const topic = TOPICS[question.topicId];
    return {
      'Sorszám': index + 1,
      'Témakör': topic?.name || question.topicId,
      'Témakör_Azonosító': question.topicId,
      'Kérdés': question.questionText,
      'Válasz_A': question.options[0] || '',
      'Válasz_B': question.options[1] || '',
      'Válasz_C': question.options[2] || '',
      'Válasz_D': question.options[3] || '',
      'Helyes_Válasz': ['A', 'B', 'C', 'D'][question.correctIndex] || 'A',
      'Magyarázat': question.explanation,
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Vízirendészeti kérdésbank');
  const filename = `Vizirendeszeti_Kerdesbank_${new Date().toISOString().slice(0, 10)}.${format}`;
  XLSX.writeFile(workbook, filename, { bookType: format });
}

export function downloadTemplateFile(format: 'xlsx' | 'csv' = 'xlsx') {
  const sampleRows = [
    {
      'Témakör': 'Fürdőzés szabályai',
      'Témakör_Azonosító': 'furdozes_szabalyai',
      'Kérdés': 'Mi az általános segélyhívó szám?',
      'Válasz_A': '111',
      'Válasz_B': '112',
      'Válasz_C': '113',
      'Helyes_Válasz': 'B',
      'Magyarázat': '',
    },
    {
      'Témakör': 'Viharjelzés',
      'Témakör_Azonosító': 'viharjelzes',
      'Kérdés': 'Milyen színű a viharjelzés fényjelzése?',
      'Válasz_A': 'fehér',
      'Válasz_B': 'piros',
      'Válasz_C': 'sárga',
      'Helyes_Válasz': 'C',
      'Magyarázat': '',
    },
    {
      'Témakör': 'Csónakkal és vízisporteszközzel való közlekedés',
      'Témakör_Azonosító': 'csonak_vizisport',
      'Kérdés': 'Melyik hatóság ellenőrzi a csónakkal és a vízisporteszközzel való közlekedés szabályainak megtartását a vízen?',
      'Válasz_A': 'Nemzeti Adó és Vámhivatal',
      'Válasz_B': 'Katasztrófavédelem',
      'Válasz_C': 'Rendőrség',
      'Helyes_Válasz': 'C',
      'Magyarázat': '',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Minta kérdések');
  XLSX.writeFile(workbook, `Vizirendeszeti_Kerdesbank_Minta.${format}`, { bookType: format });
}

export function exportDailyStatsToExcel(summary: DailySummary, games: GameRecord[], format: 'xlsx' | 'csv' = 'xlsx') {
  const workbook = XLSX.utils.book_new();
  const summaryRows = [
    { 'Mutató': 'Dátum', 'Érték': summary.date },
    { 'Mutató': 'Összes lejátszott játék', 'Érték': summary.totalGames },
    { 'Mutató': 'Sikeres kitöltések (>= 80%)', 'Érték': summary.passedGames },
    { 'Mutató': 'Sikeres kitöltési arány', 'Érték': `${summary.totalGames > 0 ? Math.round((summary.passedGames / summary.totalGames) * 100) : 0}%` },
    { 'Mutató': 'Átlagos elért pontszám', 'Érték': `${summary.averagePercentage}%` },
  ];
  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Napi összesítő');

  const topicRows = TOPIC_LIST.map((topic) => {
    const stats = summary.topicStats[topic.id] || { answeredCount: 0, correctCount: 0 };
    const rate = stats.answeredCount > 0 ? Math.round((stats.correctCount / stats.answeredCount) * 100) : 0;
    return {
      'Témakör': topic.name,
      'Megválaszolt kérdések száma': stats.answeredCount,
      'Helyes válaszok száma': stats.correctCount,
      'Helyességi arány (%)': `${rate}%`,
    };
  });
  const topicSheet = XLSX.utils.json_to_sheet(topicRows);
  XLSX.utils.book_append_sheet(workbook, topicSheet, 'Témakör statisztika');

  const gameRows = games.map((game, index) => ({
    'Játék sorszám': index + 1,
    'Időpont': new Date(game.timestamp).toLocaleTimeString('hu-HU'),
    'Kérdések száma': game.totalQuestions,
    'Helyes válaszok': game.score,
    'Eredmény (%)': `${game.percentage}%`,
    'Sikeres teljesítés (>=80%)': game.passed ? 'IGEN' : 'Nem',
  }));
  const gamesSheet = XLSX.utils.json_to_sheet(gameRows);
  XLSX.utils.book_append_sheet(workbook, gamesSheet, 'Mai játékok részletesen');

  XLSX.writeFile(workbook, `Vizirendeszeti_Napi_Kimutatas_${summary.date}.${format}`, { bookType: format });
}
