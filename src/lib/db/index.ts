import Dexie, { type EntityTable } from 'dexie';

// 学習記録
export interface StudyRecord {
	id?: number;
	kanjiId: string;
	mode: 'writing' | 'reading';
	result: 'correct' | 'close' | 'incorrect';
	score: number;
	strokeOrderScore?: number;
	shapeScore?: number;
	difficulty?: number;
	hintUsed: boolean;
	timeSpent: number;
	timestamp: Date;
}

// 漢字ごとの統計
export interface KanjiStats {
	kanjiId: string;
	writingAttempts: number;
	writingCorrect: number;
	writingClose: number;
	readingAttempts: number;
	readingCorrect: number;
	lastStudied: Date;
	masteryLevel: 0 | 1 | 2 | 3; // 0: 未学習, 1: 学習中, 2: 習得中, 3: 習得済み
}

// データベース定義
const db = new Dexie('KanjiMasterDB') as Dexie & {
	studyRecords: EntityTable<StudyRecord, 'id'>;
	kanjiStats: EntityTable<KanjiStats, 'kanjiId'>;
};

db.version(1).stores({
	studyRecords: '++id, kanjiId, mode, result, timestamp',
	kanjiStats: 'kanjiId, masteryLevel, lastStudied'
});

export { db };

// ユーティリティ関数

export async function recordStudy(record: Omit<StudyRecord, 'id' | 'timestamp'>): Promise<void> {
	const fullRecord: StudyRecord = {
		...record,
		timestamp: new Date()
	};

	await db.studyRecords.add(fullRecord);
	await updateKanjiStats(record.kanjiId, record.mode, record.result);
}

async function updateKanjiStats(
	kanjiId: string,
	mode: 'writing' | 'reading',
	result: 'correct' | 'close' | 'incorrect'
): Promise<void> {
	const existing = await db.kanjiStats.get(kanjiId);

	if (existing) {
		const updates: Partial<KanjiStats> = {
			lastStudied: new Date()
		};

		if (mode === 'writing') {
			updates.writingAttempts = existing.writingAttempts + 1;
			if (result === 'correct') {
				updates.writingCorrect = existing.writingCorrect + 1;
			} else if (result === 'close') {
				updates.writingClose = (existing.writingClose || 0) + 1;
			}
		} else {
			updates.readingAttempts = existing.readingAttempts + 1;
			if (result === 'correct') {
				updates.readingCorrect = existing.readingCorrect + 1;
			}
		}

		// 習熟度更新
		updates.masteryLevel = calculateMasteryLevel(
			mode === 'writing' ? (updates.writingAttempts ?? existing.writingAttempts) : existing.writingAttempts,
			mode === 'writing' ? (updates.writingCorrect ?? existing.writingCorrect) : existing.writingCorrect,
			mode === 'reading' ? (updates.readingAttempts ?? existing.readingAttempts) : existing.readingAttempts,
			mode === 'reading' ? (updates.readingCorrect ?? existing.readingCorrect) : existing.readingCorrect
		);

		await db.kanjiStats.update(kanjiId, updates);
	} else {
		const newStats: KanjiStats = {
			kanjiId,
			writingAttempts: mode === 'writing' ? 1 : 0,
			writingCorrect: mode === 'writing' && result === 'correct' ? 1 : 0,
			writingClose: mode === 'writing' && result === 'close' ? 1 : 0,
			readingAttempts: mode === 'reading' ? 1 : 0,
			readingCorrect: mode === 'reading' && result === 'correct' ? 1 : 0,
			lastStudied: new Date(),
			masteryLevel: 1
		};
		await db.kanjiStats.add(newStats);
	}
}

function calculateMasteryLevel(
	writingAttempts: number,
	writingCorrect: number,
	readingAttempts: number,
	readingCorrect: number
): 0 | 1 | 2 | 3 {
	const totalAttempts = writingAttempts + readingAttempts;
	const totalCorrect = writingCorrect + readingCorrect;

	if (totalAttempts === 0) return 0;

	const accuracy = totalCorrect / totalAttempts;

	if (totalAttempts >= 10 && accuracy >= 0.9) return 3;
	if (totalAttempts >= 5 && accuracy >= 0.7) return 2;
	if (totalAttempts >= 1) return 1;
	return 0;
}

export async function getKanjiStats(kanjiId: string): Promise<KanjiStats | undefined> {
	return db.kanjiStats.get(kanjiId);
}

export async function getWeakKanji(limit = 20): Promise<KanjiStats[]> {
	return db.kanjiStats
		.where('masteryLevel')
		.below(3)
		.sortBy('lastStudied')
		.then((results) => results.slice(0, limit));
}

// 読み取りモード専用：正答率の低い漢字を取得
export async function getWeakReadingKanji(kanjiIds: string[], limit = 20): Promise<string[]> {
	const stats = await db.kanjiStats.where('kanjiId').anyOf(kanjiIds).toArray();

	// 正答率でソート（低い順）、試行回数が多いものを優先
	const sorted = stats
		.filter((s) => s.readingAttempts > 0)
		.map((s) => ({
			kanjiId: s.kanjiId,
			accuracy: s.readingAttempts > 0 ? s.readingCorrect / s.readingAttempts : 0,
			attempts: s.readingAttempts
		}))
		.sort((a, b) => {
			// まず正答率で比較（低い方が先）
			if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
			// 同じ正答率なら試行回数が多い方が先（より確実に苦手）
			return b.attempts - a.attempts;
		})
		.slice(0, limit);

	return sorted.map((s) => s.kanjiId);
}

// 書き取りモード専用：正答率の低い漢字を取得
export async function getWeakWritingKanji(kanjiIds: string[], limit = 20): Promise<string[]> {
	const stats = await db.kanjiStats.where('kanjiId').anyOf(kanjiIds).toArray();

	const sorted = stats
		.filter((s) => s.writingAttempts > 0)
		.map((s) => ({
			kanjiId: s.kanjiId,
			accuracy: s.writingAttempts > 0 ? s.writingCorrect / s.writingAttempts : 0,
			attempts: s.writingAttempts
		}))
		.sort((a, b) => {
			if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
			return b.attempts - a.attempts;
		})
		.slice(0, limit);

	return sorted.map((s) => s.kanjiId);
}

export async function getRecentRecords(limit = 50): Promise<StudyRecord[]> {
	return db.studyRecords.orderBy('timestamp').reverse().limit(limit).toArray();
}

export async function getStatsForGrade(kanjiIds: string[]): Promise<Map<string, KanjiStats>> {
	const stats = await db.kanjiStats.where('kanjiId').anyOf(kanjiIds).toArray();
	return new Map(stats.map((s) => [s.kanjiId, s]));
}
