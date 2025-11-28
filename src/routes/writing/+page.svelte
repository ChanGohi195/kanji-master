<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { settings, type QuestionOrder } from '$lib/stores/settings';
	import { recordStudy, getWeakWritingKanji } from '$lib/db';
	import { filterByGrade, formatReadings, type Kanji } from '$lib/types';
	import WritingCanvas from '$lib/components/WritingCanvas.svelte';

	// 漢字データ読み込み
	let kanjiList: Kanji[] = $state([]);
	let currentKanji: Kanji | null = $state(null);
	let currentIndex = $state(0);
	let filteredList: Kanji[] = $state([]);

	// UI状態
	let canvas: WritingCanvas;
	let showResult = $state(false);
	let resultType: 'correct' | 'close' | 'incorrect' | null = $state(null);
	let startTime = $state(0);
	let mistakeCount = $state(0);
	let hintUsed = $state(false);

	// モード
	let mode: 'free' | 'quiz' = $state('free');
	let KanjiWriterComponent: any = $state(null);
	let writerRef: any = $state(null);

	onMount(async () => {
		// 漢字データ読み込み
		const res = await fetch('/data/kanji.json');
		const data = await res.json();
		kanjiList = data;

		// 動的インポート（SSR回避）
		if (browser) {
			const module = await import('$lib/components/KanjiWriter.svelte');
			KanjiWriterComponent = module.default;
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
			filteredList = baseList;
		} else if (order === 'random') {
			filteredList = baseList.sort(() => Math.random() - 0.5);
		} else if (order === 'weak') {
			const kanjiIds = baseList.map((k) => k.id);
			const weakIds = await getWeakWritingKanji(kanjiIds);

			const weakSet = new Set(weakIds);
			const weakKanji = baseList.filter((k) => weakSet.has(k.id));
			const otherKanji = baseList.filter((k) => !weakSet.has(k.id)).sort(() => Math.random() - 0.5);

			const weakSorted = weakIds
				.map((id) => weakKanji.find((k) => k.id === id))
				.filter((k): k is Kanji => k !== undefined);

			filteredList = [...weakSorted, ...otherKanji];
		}

		currentIndex = 0;
		loadCurrentKanji();
	}

	function loadCurrentKanji() {
		if (filteredList.length > 0) {
			currentKanji = filteredList[currentIndex];
			showResult = false;
			resultType = null;
			startTime = Date.now();
			mistakeCount = 0;
			hintUsed = false;
		}
	}

	function handleClear() {
		canvas?.clear();
		showResult = false;
		resultType = null;
	}

	async function handleJudge() {
		if (!currentKanji) return;

		const strokes = canvas?.getStrokes() || [];
		if (strokes.length === 0) return;

		// ストローク数ベースの簡易判定
		const expectedStrokes = currentKanji.strokeCount;
		const actualStrokes = strokes.length;
		const strokeDiff = Math.abs(expectedStrokes - actualStrokes);

		let result: 'correct' | 'close' | 'incorrect';
		let score: number;

		if (strokeDiff === 0) {
			result = 'correct';
			score = 0.95;
		} else if (strokeDiff <= 2) {
			result = 'close';
			score = 0.6;
		} else {
			result = 'incorrect';
			score = 0.3;
		}

		resultType = result;
		showResult = true;

		await recordStudy({
			kanjiId: currentKanji.id,
			mode: 'writing',
			result,
			score,
			hintUsed,
			timeSpent: Date.now() - startTime
		});
	}

	// Hanzi Writer クイズモード
	function startQuizMode() {
		mode = 'quiz';
		mistakeCount = 0;
		hintUsed = false;
		startTime = Date.now();
		// writerRefが準備できたらクイズ開始
		setTimeout(() => {
			writerRef?.startQuiz();
		}, 100);
	}

	function handleQuizComplete() {
		showResult = true;
		resultType = mistakeCount === 0 ? 'correct' : mistakeCount <= 2 ? 'close' : 'incorrect';

		const score = Math.max(0, 1 - mistakeCount * 0.2);

		recordStudy({
			kanjiId: currentKanji!.id,
			mode: 'writing',
			result: resultType,
			score,
			hintUsed,
			timeSpent: Date.now() - startTime
		});
	}

	function handleQuizMistake() {
		mistakeCount++;
	}

	function handleShowHint() {
		if (mode === 'quiz') {
			writerRef?.showHint();
			hintUsed = true;
		}
	}

	async function handleShowAnimation() {
		if (mode === 'quiz') {
			writerRef?.cancelQuiz();
		}
		await writerRef?.animateCharacter();
		hintUsed = true;
	}

	function handleNext() {
		currentIndex = (currentIndex + 1) % filteredList.length;
		loadCurrentKanji();
		canvas?.clear();
		mode = 'free';
	}

	function handlePrev() {
		currentIndex = (currentIndex - 1 + filteredList.length) % filteredList.length;
		loadCurrentKanji();
		canvas?.clear();
		mode = 'free';
	}

	function switchToFreeMode() {
		mode = 'free';
		writerRef?.cancelQuiz();
	}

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
	<title>書き取り練習 - 漢字マスター</title>
</svelte:head>

<div class="min-h-screen bg-gray-50">
	<header class="bg-white shadow-sm">
		<div class="mx-auto flex max-w-2xl items-center justify-between px-4 py-4">
			<a href="/" class="text-gray-600 hover:text-gray-800">← 戻る</a>
			<h1 class="text-xl font-bold text-gray-800">書き取り練習</h1>
			<a href="/settings" class="text-gray-600 hover:text-gray-800">⚙️</a>
		</div>
	</header>

	<main class="mx-auto max-w-2xl px-4 py-6">
		{#if currentKanji}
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

			<!-- 練習モード切替 -->
			<section class="mb-4 flex justify-center gap-2">
				<button
					onclick={switchToFreeMode}
					class="rounded-full px-4 py-2 text-sm font-medium transition-all
                       {mode === 'free' ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}"
				>
					自由練習
				</button>
				<button
					onclick={startQuizMode}
					disabled={!KanjiWriterComponent}
					class="rounded-full px-4 py-2 text-sm font-medium transition-all
                       {mode === 'quiz' ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}
                       disabled:opacity-50"
				>
					筆順クイズ
				</button>
			</section>

			<!-- お手本表示 -->
			<section class="mb-6 text-center">
				<div class="mb-2 text-sm text-gray-500">お手本</div>
				<div
					class="mx-auto flex h-24 w-24 items-center justify-center rounded-lg border-2 border-gray-200 bg-white text-6xl font-bold"
				>
					{currentKanji.character}
				</div>
				<div class="mt-2 text-gray-600">
					{formatReadings(currentKanji)}
				</div>
				<div class="mt-1 text-sm text-gray-400">
					{currentKanji.strokeCount}画
				</div>
			</section>

			<!-- 練習エリア -->
			<section class="mb-6 flex justify-center">
				{#if mode === 'free'}
					<WritingCanvas
						bind:this={canvas}
						width={280}
						height={280}
						strokeWidth={$settings.strokeWidth}
					/>
				{:else if KanjiWriterComponent}
					<KanjiWriterComponent
						bind:this={writerRef}
						character={currentKanji.character}
						size={280}
						showOutline={true}
						showCharacter={false}
						onComplete={handleQuizComplete}
						onMistake={handleQuizMistake}
					/>
				{/if}
			</section>

			<!-- 結果表示 -->
			{#if showResult}
				<section class="mb-6 text-center">
					{#if resultType === 'correct'}
						<div class="text-4xl">⭕</div>
						<div class="mt-2 text-lg font-bold text-green-600">よくできました！</div>
					{:else if resultType === 'close'}
						<div class="text-4xl">🔺</div>
						<div class="mt-2 text-lg font-bold text-yellow-600">もう少し！</div>
						{#if mode === 'quiz'}
							<div class="text-sm text-gray-500">ミス: {mistakeCount}回</div>
						{/if}
					{:else}
						<div class="text-4xl">❌</div>
						<div class="mt-2 text-lg font-bold text-red-600">もう一度書いてみよう</div>
						{#if mode === 'quiz'}
							<div class="text-sm text-gray-500">ミス: {mistakeCount}回</div>
						{/if}
					{/if}
				</section>
			{/if}

			<!-- コントロールボタン -->
			<section class="mb-6 flex flex-wrap justify-center gap-3">
				{#if mode === 'free'}
					<button
						onclick={handleClear}
						class="rounded-lg bg-gray-200 px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-300"
					>
						クリア
					</button>
					{#if !showResult}
						<button
							onclick={handleJudge}
							class="rounded-lg bg-blue-500 px-5 py-2.5 font-medium text-white hover:bg-blue-600"
						>
							判定
						</button>
					{/if}
				{:else}
					{#if $settings.showHint && !showResult}
						<button
							onclick={handleShowHint}
							class="rounded-lg bg-yellow-100 px-5 py-2.5 font-medium text-yellow-700 hover:bg-yellow-200"
						>
							ヒント
						</button>
					{/if}
					<button
						onclick={handleShowAnimation}
						class="rounded-lg bg-purple-100 px-5 py-2.5 font-medium text-purple-700 hover:bg-purple-200"
					>
						お手本を見る
					</button>
				{/if}

				{#if showResult}
					<button
						onclick={handleNext}
						class="rounded-lg bg-green-500 px-5 py-2.5 font-medium text-white hover:bg-green-600"
					>
						次へ →
					</button>
				{/if}
			</section>

			<!-- 設定オプション -->
			{#if mode === 'free'}
				<section class="mb-6 flex justify-center">
					<label class="flex items-center gap-2 text-sm text-gray-600">
						<input
							type="checkbox"
							checked={$settings.strokeOrderCheck}
							onchange={(e) =>
								settings.update((s) => ({ ...s, strokeOrderCheck: e.currentTarget.checked }))}
							class="rounded"
						/>
						筆順チェック
					</label>
				</section>
			{/if}

			<!-- ナビゲーション -->
			<section class="flex items-center justify-between text-gray-600">
				<button onclick={handlePrev} class="px-4 py-2 hover:text-gray-800">← 前</button>
				<span>{currentIndex + 1} / {filteredList.length}</span>
				<button onclick={handleNext} class="px-4 py-2 hover:text-gray-800">次 →</button>
			</section>
		{:else}
			<div class="py-20 text-center text-gray-500">読み込み中...</div>
		{/if}
	</main>
</div>
