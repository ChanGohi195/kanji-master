// 漢字データ型
export interface Kanji {
	id: string;
	character: string;
	grade: number | null;
	strokeCount: number;
	readings: {
		on: string[];
		kun: string[];
	};
	meanings: string[];
	jlpt: number | null;
}

// 筆順データ型
export interface StrokeData {
	character: string;
	strokes: string[];
}

// 読み問題型
export interface ReadingQuestion {
	id: string;
	kanjiId: string;
	reading: string;
	readingType: 'on' | 'kun';
	sentence: string;
	hint?: string;
	difficulty: 1 | 2 | 3 | 4;
	distractors?: string[];
}

// 判定結果型
export type JudgmentResult = 'correct' | 'close' | 'incorrect';

export interface WritingJudgment {
	result: JudgmentResult;
	score: number;
	strokeOrderScore?: number;
	shapeScore?: number;
	feedback: string;
}

export interface ReadingJudgment {
	result: JudgmentResult;
	correctAnswer: string;
	userAnswer: string;
}

// 学年ラベル
export function getGradeLabel(grade: number | null): string {
	if (grade === null) return '未分類';
	if (grade <= 6) return `小学${grade}年`;
	if (grade === 8) return '中学校';
	if (grade === 9) return '人名用';
	if (grade === 10) return '人名用(異体字)';
	return `Grade ${grade}`;
}

// 学年でフィルタ
export function filterByGrade(kanjiList: Kanji[], grade: number): Kanji[] {
	if (grade === 0) return kanjiList; // 全て
	if (grade === 7) {
		// 中学 = grade 8
		return kanjiList.filter((k) => k.grade === 8);
	}
	return kanjiList.filter((k) => k.grade === grade);
}

// 読み表示用フォーマット
export function formatReadings(kanji: Kanji): string {
	const kun = kanji.readings.kun.slice(0, 2).join('、');
	const on = kanji.readings.on.slice(0, 2).join('、');
	const parts: string[] = [];
	if (kun) parts.push(kun);
	if (on) parts.push(on);
	return parts.join(' / ');
}
