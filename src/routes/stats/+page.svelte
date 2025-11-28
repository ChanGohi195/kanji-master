<script lang="ts">
	import { onMount } from 'svelte';
	import { db, getRecentRecords, getWeakKanji, type StudyRecord, type KanjiStats } from '$lib/db';
	import type { Kanji } from '$lib/types';

	let recentRecords: StudyRecord[] = $state([]);
	let weakKanji: KanjiStats[] = $state([]);
	let kanjiMap: Map<string, Kanji> = $state(new Map());

	// 統計
	let totalStudy = $state(0);
	let writingStats = $state({ attempts: 0, correct: 0 });
	let readingStats = $state({ attempts: 0, correct: 0 });

	onMount(async () => {
		// 漢字データ読み込み
		const res = await fetch('/data/kanji.json');
		const kanjiList: Kanji[] = await res.json();
		kanjiMap = new Map(kanjiList.map((k) => [k.id, k]));

		// 統計データ読み込み
		await loadStats();
	});

	async function loadStats() {
		recentRecords = await getRecentRecords(30);
		weakKanji = await getWeakKanji(10);

		// 全体統計計算
		const allRecords = await db.studyRecords.toArray();
		totalStudy = allRecords.length;

		const writing = allRecords.filter((r) => r.mode === 'writing');
		const reading = allRecords.filter((r) => r.mode === 'reading');

		writingStats = {
			attempts: writing.length,
			correct: writing.filter((r) => r.result === 'correct').length
		};
		readingStats = {
			attempts: reading.length,
			correct: reading.filter((r) => r.result === 'correct').length
		};
	}

	function getKanjiChar(kanjiId: string): string {
		return kanjiMap.get(kanjiId)?.character || '?';
	}

	function formatDate(date: Date): string {
		const d = new Date(date);
		return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
	}

	function getResultIcon(result: string): string {
		if (result === 'correct') return '⭕';
		if (result === 'close') return '🔺';
		return '❌';
	}

	async function clearAllData() {
		if (confirm('全ての学習データを削除しますか？\nこの操作は取り消せません。')) {
			await db.studyRecords.clear();
			await db.kanjiStats.clear();
			await loadStats();
		}
	}
</script>

<svelte:head>
	<title>学習記録 - 漢字マスター</title>
</svelte:head>

<div class="min-h-screen bg-gray-50">
	<header class="bg-white shadow-sm">
		<div class="mx-auto flex max-w-2xl items-center justify-between px-4 py-4">
			<a href="/" class="text-gray-600 hover:text-gray-800">← 戻る</a>
			<h1 class="text-xl font-bold text-gray-800">学習記録</h1>
			<div class="w-10"></div>
		</div>
	</header>

	<main class="mx-auto max-w-2xl px-4 py-6">
		<!-- 全体統計 -->
		<section class="mb-6 rounded-xl bg-white p-6 shadow-md">
			<h2 class="mb-4 text-lg font-semibold text-gray-800">全体統計</h2>

			<div class="grid grid-cols-3 gap-4 text-center">
				<div>
					<div class="text-3xl font-bold text-blue-600">{totalStudy}</div>
					<div class="text-sm text-gray-500">総学習回数</div>
				</div>
				<div>
					<div class="text-3xl font-bold text-orange-600">
						{writingStats.attempts > 0
							? Math.round((writingStats.correct / writingStats.attempts) * 100)
							: 0}%
					</div>
					<div class="text-sm text-gray-500">書き取り正答率</div>
				</div>
				<div>
					<div class="text-3xl font-bold text-green-600">
						{readingStats.attempts > 0
							? Math.round((readingStats.correct / readingStats.attempts) * 100)
							: 0}%
					</div>
					<div class="text-sm text-gray-500">読み取り正答率</div>
				</div>
			</div>

			<div class="mt-4 grid grid-cols-2 gap-4 text-sm text-gray-600">
				<div>書き取り: {writingStats.correct}/{writingStats.attempts}問</div>
				<div>読み取り: {readingStats.correct}/{readingStats.attempts}問</div>
			</div>
		</section>

		<!-- 苦手な漢字 -->
		{#if weakKanji.length > 0}
			<section class="mb-6 rounded-xl bg-white p-6 shadow-md">
				<h2 class="mb-4 text-lg font-semibold text-gray-800">苦手な漢字</h2>
				<div class="flex flex-wrap gap-2">
					{#each weakKanji as stat}
						<div
							class="flex h-12 w-12 items-center justify-center rounded-lg border-2 border-red-200 bg-red-50 text-2xl font-bold text-red-700"
						>
							{getKanjiChar(stat.kanjiId)}
						</div>
					{/each}
				</div>
				<a
					href="/writing?mode=weak"
					class="mt-4 block text-center text-sm text-blue-600 hover:underline"
				>
					苦手な漢字を練習する →
				</a>
			</section>
		{/if}

		<!-- 最近の学習 -->
		<section class="mb-6 rounded-xl bg-white p-6 shadow-md">
			<h2 class="mb-4 text-lg font-semibold text-gray-800">最近の学習</h2>

			{#if recentRecords.length > 0}
				<div class="space-y-2">
					{#each recentRecords.slice(0, 20) as record}
						<div class="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-2">
							<div class="flex items-center gap-3">
								<span class="text-xl">{getResultIcon(record.result)}</span>
								<span class="text-2xl font-bold">{getKanjiChar(record.kanjiId)}</span>
								<span
									class="rounded-full px-2 py-1 text-xs
                                       {record.mode === 'writing' ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'}"
								>
									{record.mode === 'writing' ? '書' : '読'}
								</span>
							</div>
							<span class="text-sm text-gray-400">{formatDate(record.timestamp)}</span>
						</div>
					{/each}
				</div>
			{:else}
				<p class="py-8 text-center text-gray-500">まだ学習記録がありません</p>
			{/if}
		</section>

		<!-- データ削除 -->
		<section class="text-center">
			<button onclick={clearAllData} class="text-sm text-red-500 hover:text-red-600 hover:underline">
				全ての学習データを削除
			</button>
		</section>
	</main>
</div>
