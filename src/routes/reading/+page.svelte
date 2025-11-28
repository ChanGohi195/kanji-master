<script lang="ts">
	import { onMount } from 'svelte';
	import { settings, type QuestionOrder } from '$lib/stores/settings';
	import { recordStudy, getWeakReadingKanji } from '$lib/db';
	import { filterByGrade, type Kanji } from '$lib/types';
	import ReadingQuestion from '$lib/components/ReadingQuestion.svelte';

	// 問題データの型
	interface QuestionData {
		reading: string;
		type: 'on' | 'kun';
		sentence: string;
		answer: string;
	}

	interface KanjiQuestions {
		kanji: string;
		questions: QuestionData[];
	}

	let kanjiList: Kanji[] = $state([]);
	let questionsData: Map<string, QuestionData[]> = $state(new Map());
	let currentKanji: Kanji | null = $state(null);
	let currentQuestion: QuestionData | null = $state(null);
	let currentQuestions: QuestionData[] = $state([]);
	let currentIndex = $state(0);
	let filteredList: Kanji[] = $state([]);

	let questionComponent: ReadingQuestion;
	let showResult = $state(false);
	let startTime = $state(0);

	// 統計
	let correctCount = $state(0);
	let totalCount = $state(0);

	onMount(async () => {
		// 漢字データ読み込み
		const kanjiRes = await fetch('/data/kanji.json');
		kanjiList = await kanjiRes.json();

		// 問題データ読み込み（学年1のみ現在対応）
		try {
			const questionsRes = await fetch('/data/reading-questions-g1.json');
			const questionsArray: KanjiQuestions[] = await questionsRes.json();
			questionsData = new Map(questionsArray.map((q) => [q.kanji, q.questions]));
		} catch (e) {
			console.log('Questions data not found, using fallback');
		}

		// 初期化完了後に漢字リストを読み込み
		await loadKanjiForGrade();
	});

	async function loadKanjiForGrade() {
		const grade = $settings.currentGrade === 7 ? 8 : $settings.currentGrade;
		let baseList = filterByGrade(kanjiList, grade);

		// 出題順序に応じてリストを並べ替え
		const order = $settings.questionOrder;
		if (order === 'sequential') {
			// 順番通り（filterByGradeの順）
			filteredList = baseList;
		} else if (order === 'random') {
			// ランダム
			filteredList = baseList.sort(() => Math.random() - 0.5);
		} else if (order === 'weak') {
			// 苦手優先
			const kanjiIds = baseList.map((k) => k.id);
			const weakIds = await getWeakReadingKanji(kanjiIds);

			// 苦手漢字を先頭に、その他はランダム
			const weakSet = new Set(weakIds);
			const weakKanji = baseList.filter((k) => weakSet.has(k.id));
			const otherKanji = baseList.filter((k) => !weakSet.has(k.id)).sort(() => Math.random() - 0.5);

			// 苦手漢字の順番はDBの順（正答率低い順）を維持
			const weakSorted = weakIds
				.map((id) => weakKanji.find((k) => k.id === id))
				.filter((k): k is Kanji => k !== undefined);

			filteredList = [...weakSorted, ...otherKanji];
		}

		currentIndex = 0;
		correctCount = 0;
		totalCount = 0;
		loadCurrentKanji();
	}

	function loadCurrentKanji() {
		if (filteredList.length > 0) {
			currentKanji = filteredList[currentIndex];
			showResult = false;
			startTime = Date.now();

			// この漢字の問題データを取得
			currentQuestions = questionsData.get(currentKanji.character) || [];

			if (currentQuestions.length > 0) {
				// ランダムに1問選択
				const randomIndex = Math.floor(Math.random() * currentQuestions.length);
				currentQuestion = currentQuestions[randomIndex];
			} else {
				currentQuestion = null;
			}

			questionComponent?.reset();
		}
	}

	async function handleAnswer(correct: boolean, answer: string) {
		if (!currentKanji) return;

		showResult = true;
		totalCount++;
		if (correct) correctCount++;

		await recordStudy({
			kanjiId: currentKanji.id,
			mode: 'reading',
			result: correct ? 'correct' : 'incorrect',
			score: correct ? 1 : 0,
			hintUsed: false,
			timeSpent: Date.now() - startTime
		});
	}

	function handleNext() {
		currentIndex = (currentIndex + 1) % filteredList.length;
		loadCurrentKanji();
	}

	function handlePrev() {
		currentIndex = (currentIndex - 1 + filteredList.length) % filteredList.length;
		loadCurrentKanji();
	}

	function changeDifficulty(level: 1 | 2 | 3 | 4) {
		settings.update((s) => ({ ...s, readingDifficulty: level }));
		questionComponent?.reset();
		showResult = false;
	}

	const difficultyLabels = {
		1: 'かんたん',
		2: 'ふつう',
		3: 'むずかしい',
		4: 'チャレンジ'
	};

	const orderLabels: Record<QuestionOrder, string> = {
		sequential: '順番',
		random: 'ランダム',
		weak: '苦手優先'
	};

	function changeOrder(order: QuestionOrder) {
		settings.update((s) => ({ ...s, questionOrder: order }));
	}

	// 設定変更時に漢字リストを再読み込み
	let prevGrade = $state($settings.currentGrade);
	let prevOrder = $state($settings.questionOrder);

	$effect(() => {
		const grade = $settings.currentGrade;
		const order = $settings.questionOrder;

		// 設定が変更された場合のみ再読み込み
		if (kanjiList.length > 0 && (grade !== prevGrade || order !== prevOrder)) {
			prevGrade = grade;
			prevOrder = order;
			loadKanjiForGrade();
		}
	});
</script>

<svelte:head>
	<title>読み取り練習 - 漢字マスター</title>
</svelte:head>

<div class="min-h-screen bg-gray-50">
	<header class="bg-white shadow-sm">
		<div class="mx-auto flex max-w-2xl items-center justify-between px-4 py-4">
			<a href="/" class="text-gray-600 hover:text-gray-800">← 戻る</a>
			<h1 class="text-xl font-bold text-gray-800">読み取り練習</h1>
			<a href="/settings" class="text-gray-600 hover:text-gray-800">⚙️</a>
		</div>
	</header>

	<main class="mx-auto max-w-2xl px-4 py-6">
		<!-- 出題モード選択 -->
		<section class="mb-4">
			<div class="flex flex-wrap justify-center gap-2">
				{#each ['sequential', 'random', 'weak'] as order}
					<button
						onclick={() => changeOrder(order as QuestionOrder)}
						class="rounded-full px-3 py-1.5 text-xs font-medium transition-all
                           {$settings.questionOrder === order
							? 'bg-blue-500 text-white'
							: 'bg-gray-200 text-gray-600 hover:bg-gray-300'}"
					>
						{orderLabels[order as QuestionOrder]}
					</button>
				{/each}
			</div>
		</section>

		<!-- 難易度選択 -->
		<section class="mb-6">
			<div class="flex flex-wrap justify-center gap-2">
				{#each [1, 2, 3, 4] as level}
					<button
						onclick={() => changeDifficulty(level as 1 | 2 | 3 | 4)}
						class="rounded-full px-4 py-2 text-sm font-medium transition-all
                           {$settings.readingDifficulty === level
							? 'bg-green-500 text-white'
							: 'bg-gray-200 text-gray-700 hover:bg-gray-300'}"
					>
						{difficultyLabels[level as 1 | 2 | 3 | 4]}
					</button>
				{/each}
			</div>
			<p class="mt-2 text-center text-xs text-gray-500">
				{#if $settings.readingDifficulty <= 2}
					選択式
				{:else}
					入力式
				{/if}
				{#if currentQuestion}
					・例文あり
				{/if}
			</p>
		</section>

		{#if currentKanji}
			<!-- 問題 -->
			<section class="mb-6 rounded-xl bg-white p-6 shadow-md">
				<ReadingQuestion
					bind:this={questionComponent}
					kanji={currentKanji}
					question={currentQuestion}
					allQuestions={currentQuestions}
					difficulty={$settings.readingDifficulty}
					onAnswer={handleAnswer}
				/>
			</section>

			<!-- 次へボタン -->
			{#if showResult}
				<section class="mb-6 flex justify-center">
					<button
						onclick={handleNext}
						class="rounded-lg bg-green-500 px-8 py-3 font-medium text-white hover:bg-green-600"
					>
						次の問題 →
					</button>
				</section>
			{/if}

			<!-- ナビゲーション・統計 -->
			<section class="flex items-center justify-between text-gray-600">
				<button onclick={handlePrev} class="px-4 py-2 hover:text-gray-800">← 前</button>
				<div class="text-center">
					<div>{currentIndex + 1} / {filteredList.length}</div>
					{#if totalCount > 0}
						<div class="text-sm text-green-600">
							正答率: {Math.round((correctCount / totalCount) * 100)}% ({correctCount}/{totalCount})
						</div>
					{/if}
				</div>
				<button onclick={handleNext} class="px-4 py-2 hover:text-gray-800">次 →</button>
			</section>
		{:else}
			<div class="py-20 text-center text-gray-500">読み込み中...</div>
		{/if}
	</main>
</div>
