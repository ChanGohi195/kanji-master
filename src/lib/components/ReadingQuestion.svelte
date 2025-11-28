<script lang="ts">
	import type { Kanji } from '$lib/types';

	// 問題データの型
	interface QuestionData {
		reading: string;
		type: 'on' | 'kun';
		sentence: string;
		answer: string;
	}

	let {
		kanji,
		question = null,
		difficulty = 1,
		allQuestions = [],
		onAnswer
	}: {
		kanji: Kanji;
		question?: QuestionData | null;
		difficulty: 1 | 2 | 3 | 4;
		allQuestions?: QuestionData[];
		onAnswer: (correct: boolean, answer: string) => void;
	} = $props();

	let userInput = $state('');
	let selectedOption = $state<string | null>(null);
	let showResult = $state(false);
	let isCorrect = $state(false);

	// 正解の読み
	const correctAnswer = $derived(() => {
		if (question) {
			return question.answer;
		}
		// フォールバック：漢字データから取得
		const readings: string[] = [];
		for (const kun of kanji.readings.kun) {
			const clean = kun.replace(/\..+$/, '').replace(/-/g, '');
			if (clean) readings.push(clean);
		}
		for (const on of kanji.readings.on) {
			const hiragana = on
				.replace(/[ァ-ン]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
				.replace(/-/g, '');
			if (hiragana) readings.push(hiragana);
		}
		return readings[0] || '';
	});

	// 全ての正解候補（許容される読み）
	const acceptableAnswers = $derived(() => {
		if (question) {
			return [question.answer];
		}
		const readings: string[] = [];
		for (const kun of kanji.readings.kun) {
			const clean = kun.replace(/\..+$/, '').replace(/-/g, '');
			if (clean) readings.push(clean);
		}
		for (const on of kanji.readings.on) {
			const hiragana = on
				.replace(/[ァ-ン]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
				.replace(/-/g, '');
			if (hiragana) readings.push(hiragana);
		}
		return readings;
	});

	// 選択肢生成
	const options = $derived(() => {
		const correct = correctAnswer();
		const distractors = generateDistractors(correct);
		const all = [correct, ...distractors].slice(0, 4);
		// シャッフル
		return all.sort(() => Math.random() - 0.5);
	});

	// 似た読みを生成（音韻的に近い誤答）
	function generateSimilarReadings(reading: string): string[] {
		const similar: string[] = [];
		const consonantGroups = [
			['か', 'が'], ['さ', 'ざ'], ['た', 'だ'], ['は', 'ば', 'ぱ'],
			['き', 'ぎ'], ['し', 'じ'], ['ち', 'ぢ'], ['ひ', 'び', 'ぴ'],
			['く', 'ぐ'], ['す', 'ず'], ['つ', 'づ'], ['ふ', 'ぶ', 'ぷ'],
			['け', 'げ'], ['せ', 'ぜ'], ['て', 'で'], ['へ', 'べ', 'ぺ'],
			['こ', 'ご'], ['そ', 'ぞ'], ['と', 'ど'], ['ほ', 'ぼ', 'ぽ']
		];

		// 最初の文字を清音/濁音で変える
		if (reading.length >= 1) {
			const firstChar = reading[0];
			for (const group of consonantGroups) {
				if (group.includes(firstChar)) {
					for (const alt of group) {
						if (alt !== firstChar) {
							const newReading = alt + reading.slice(1);
							if (newReading !== reading) similar.push(newReading);
						}
					}
				}
			}
		}

		// 長音・促音の有無を変える
		if (reading.includes('っ')) {
			similar.push(reading.replace('っ', ''));
		} else if (reading.length >= 2) {
			similar.push(reading[0] + 'っ' + reading.slice(1));
		}

		return similar.filter((s) => s !== reading);
	}

	function generateDistractors(correct: string): string[] {
		const distractors: string[] = [];
		const correctLen = correct.length;

		// 1. 同じ漢字の別の読みを最優先（最も効果的な誤答）
		if (allQuestions.length > 0) {
			for (const q of allQuestions) {
				if (q.answer !== correct && !distractors.includes(q.answer)) {
					distractors.push(q.answer);
				}
			}
		}

		// 2. 漢字データからも別の読みを取得
		for (const kun of kanji.readings.kun) {
			const clean = kun.replace(/\..+$/, '').replace(/-/g, '');
			if (clean && clean !== correct && !distractors.includes(clean)) {
				distractors.push(clean);
			}
		}
		for (const on of kanji.readings.on) {
			const hiragana = on
				.replace(/[ァ-ン]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
				.replace(/-/g, '');
			if (hiragana && hiragana !== correct && !distractors.includes(hiragana)) {
				distractors.push(hiragana);
			}
		}

		// 3. 似た読みを追加（音韻的に近い）
		if (distractors.length < 3) {
			const similarReadings = generateSimilarReadings(correct);
			for (const sr of similarReadings) {
				if (!distractors.includes(sr) && sr !== correct) {
					distractors.push(sr);
				}
				if (distractors.length >= 3) break;
			}
		}

		// 4. 長さが近い一般的な読みから選択
		const commonReadings = [
			// 1文字
			['ひ', 'き', 'め', 'て', 'み', 'か', 'に', 'お', 'む', 'つ'],
			// 2文字
			[
				'やま', 'かわ', 'もり', 'うみ', 'そら', 'ひと', 'まち', 'みず', 'いし', 'はな',
				'くち', 'あめ', 'くも', 'つき', 'ほし', 'かぜ', 'なつ', 'ふゆ', 'はる', 'あき'
			],
			// 3文字以上
			['ひかり', 'あたま', 'こころ', 'からだ', 'おとこ', 'おんな', 'こども']
		];

		if (distractors.length < 3) {
			// 正解の長さに近いものを選ぶ
			const targetGroup = correctLen <= 1 ? 0 : correctLen <= 2 ? 1 : 2;
			const candidates = commonReadings[targetGroup];
			const shuffled = [...candidates].sort(() => Math.random() - 0.5);
			for (const d of shuffled) {
				if (d !== correct && !distractors.includes(d)) {
					distractors.push(d);
				}
				if (distractors.length >= 3) break;
			}
		}

		// 5. まだ足りなければ他のグループから
		if (distractors.length < 3) {
			const allCandidates = commonReadings.flat().sort(() => Math.random() - 0.5);
			for (const d of allCandidates) {
				if (d !== correct && !distractors.includes(d)) {
					distractors.push(d);
				}
				if (distractors.length >= 3) break;
			}
		}

		return distractors.slice(0, 3);
	}

	function checkAnswer(answer: string) {
		const normalizedAnswer = answer.replace(/[っー]/g, '');
		const correct = acceptableAnswers().some(
			(r) => r === answer || r.replace(/[っー]/g, '') === normalizedAnswer
		);
		isCorrect = correct;
		showResult = true;
		onAnswer(correct, answer);
	}

	function handleSelect(option: string) {
		if (showResult) return;
		selectedOption = option;
		checkAnswer(option);
	}

	function handleSubmit() {
		if (showResult || !userInput.trim()) return;
		checkAnswer(userInput.trim());
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			handleSubmit();
		}
	}

	export function reset() {
		userInput = '';
		selectedOption = null;
		showResult = false;
		isCorrect = false;
	}
</script>

<div class="flex flex-col items-center">
	<!-- 例文表示（問題がある場合） -->
	{#if question}
		<div class="mb-4 rounded-lg bg-blue-50 px-6 py-4 text-center">
			<p class="text-lg text-gray-800">
				{@html question.sentence.replace('（　）', `<span class="inline-flex items-center justify-center w-12 h-12 mx-1 text-3xl font-bold border-2 border-blue-300 rounded bg-white">${kanji.character}</span>`)}
			</p>
		</div>
	{:else}
		<!-- 漢字のみ表示（問題がない場合） -->
		<div
			class="mb-6 flex h-32 w-32 items-center justify-center rounded-xl border-4 border-gray-200 bg-white text-8xl font-bold shadow-inner"
		>
			{kanji.character}
		</div>
	{/if}

	<!-- ヒント（難易度に応じて） -->
	{#if difficulty <= 2}
		<p class="mb-4 text-sm text-gray-500">
			{kanji.strokeCount}画
			{#if question}
				/ {question.type === 'on' ? '音読み' : '訓読み'}
			{:else}
				/ {kanji.meanings.slice(0, 2).join(', ')}
			{/if}
		</p>
	{/if}

	<!-- 選択式（難易度1-2） -->
	{#if difficulty <= 2}
		<div class="grid grid-cols-2 gap-3">
			{#each options() as option}
				<button
					onclick={() => handleSelect(option)}
					disabled={showResult}
					class="rounded-lg border-2 px-6 py-4 text-xl font-medium transition-all
                       {showResult && option === correctAnswer()
						? 'border-green-500 bg-green-50 text-green-700'
						: showResult && selectedOption === option && option !== correctAnswer()
							? 'border-red-500 bg-red-50 text-red-700'
							: selectedOption === option
								? 'border-blue-500 bg-blue-50'
								: 'border-gray-200 bg-white hover:border-blue-300'}"
				>
					{option}
				</button>
			{/each}
		</div>
	{:else}
		<!-- 入力式（難易度3-4） -->
		<div class="w-full max-w-xs">
			{#if difficulty === 3 && question}
				<p class="mb-2 text-center text-sm text-gray-500">
					{question.type === 'on' ? '音読み' : '訓読み'}をひらがなで入力
				</p>
			{:else if difficulty === 3}
				<p class="mb-2 text-center text-sm text-gray-500">ひらがなで入力してください</p>
			{/if}
			<input
				type="text"
				bind:value={userInput}
				onkeydown={handleKeydown}
				disabled={showResult}
				placeholder="よみがなを入力"
				class="w-full rounded-lg border-2 border-gray-200 px-4 py-3 text-center text-2xl focus:border-blue-500 focus:outline-none"
			/>
			{#if !showResult}
				<button
					onclick={handleSubmit}
					disabled={!userInput.trim()}
					class="mt-4 w-full rounded-lg bg-blue-500 py-3 font-medium text-white hover:bg-blue-600 disabled:bg-gray-300"
				>
					こたえる
				</button>
			{/if}
		</div>
	{/if}

	<!-- 結果表示 -->
	{#if showResult}
		<div class="mt-6 text-center">
			{#if isCorrect}
				<div class="text-4xl">⭕</div>
				<p class="mt-2 text-lg font-bold text-green-600">正解！</p>
			{:else}
				<div class="text-4xl">❌</div>
				<p class="mt-2 text-lg font-bold text-red-600">残念...</p>
				<p class="mt-1 text-gray-600">
					正解: <span class="font-bold">{correctAnswer()}</span>
				</p>
			{/if}
		</div>
	{/if}
</div>
