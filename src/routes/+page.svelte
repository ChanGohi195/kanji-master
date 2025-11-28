<script lang="ts">
	import { settings } from '$lib/stores/settings';
	import { getGradeLabel } from '$lib/types';

	const grades = [
		{ value: 1, label: '小学1年', count: 80 },
		{ value: 2, label: '小学2年', count: 160 },
		{ value: 3, label: '小学3年', count: 200 },
		{ value: 4, label: '小学4年', count: 202 },
		{ value: 5, label: '小学5年', count: 193 },
		{ value: 6, label: '小学6年', count: 191 },
		{ value: 7, label: '中学校', count: 1110 }
	];

	function selectGrade(grade: number) {
		settings.update((s) => ({ ...s, currentGrade: grade }));
	}
</script>

<svelte:head>
	<title>漢字マスター</title>
</svelte:head>

<div class="min-h-screen bg-gradient-to-b from-blue-50 to-white">
	<header class="bg-white shadow-sm">
		<div class="mx-auto max-w-2xl px-4 py-6">
			<h1 class="text-center text-3xl font-bold text-gray-800">漢字マスター</h1>
			<p class="mt-2 text-center text-gray-600">書いて覚える漢字学習</p>
		</div>
	</header>

	<main class="mx-auto max-w-2xl px-4 py-8">
		<section class="mb-8">
			<h2 class="mb-4 text-lg font-semibold text-gray-700">学年を選ぶ</h2>
			<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
				{#each grades as grade}
					<button
						class="rounded-lg border-2 px-4 py-3 text-center transition-all
                           {$settings.currentGrade === grade.value
							? 'border-blue-500 bg-blue-50 text-blue-700'
							: 'border-gray-200 bg-white text-gray-700 hover:border-blue-300'}"
						onclick={() => selectGrade(grade.value)}
					>
						<div class="font-medium">{grade.label}</div>
						<div class="text-sm text-gray-500">{grade.count}字</div>
					</button>
				{/each}
			</div>
		</section>

		<section class="mb-8">
			<h2 class="mb-4 text-lg font-semibold text-gray-700">練習モード</h2>
			<div class="grid gap-4 sm:grid-cols-2">
				<a href="/writing" class="group flex items-center gap-4 rounded-xl bg-white p-6 shadow-md transition-all hover:shadow-lg">
					<div class="flex h-16 w-16 items-center justify-center rounded-full bg-orange-100 text-3xl">✏️</div>
					<div>
						<h3 class="text-xl font-bold text-gray-800 group-hover:text-orange-600">書き取り</h3>
						<p class="text-sm text-gray-600">漢字を手書きで練習</p>
					</div>
				</a>

				<a href="/reading" class="group flex items-center gap-4 rounded-xl bg-white p-6 shadow-md transition-all hover:shadow-lg">
					<div class="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl">📖</div>
					<div>
						<h3 class="text-xl font-bold text-gray-800 group-hover:text-green-600">読み取り</h3>
						<p class="text-sm text-gray-600">漢字の読み方を練習</p>
					</div>
				</a>
			</div>
		</section>

		<section class="mb-8">
			<h2 class="mb-4 text-lg font-semibold text-gray-700">クイックスタート</h2>
			<div class="grid gap-3 sm:grid-cols-3">
				<a href="/writing?mode=random" class="rounded-lg bg-white px-4 py-3 text-center shadow transition-all hover:shadow-md">
					<div class="text-2xl">🎲</div>
					<div class="mt-1 text-sm font-medium text-gray-700">ランダム練習</div>
				</a>
				<a href="/writing?mode=weak" class="rounded-lg bg-white px-4 py-3 text-center shadow transition-all hover:shadow-md">
					<div class="text-2xl">🔥</div>
					<div class="mt-1 text-sm font-medium text-gray-700">苦手克服</div>
				</a>
				<a href="/stats" class="rounded-lg bg-white px-4 py-3 text-center shadow transition-all hover:shadow-md">
					<div class="text-2xl">📊</div>
					<div class="mt-1 text-sm font-medium text-gray-700">学習記録</div>
				</a>
			</div>
		</section>

		<section class="rounded-lg bg-gray-50 p-4">
			<div class="flex items-center justify-between">
				<div>
					<span class="text-sm text-gray-600">選択中:</span>
					<span class="ml-2 font-medium text-gray-800">{getGradeLabel($settings.currentGrade === 7 ? 8 : $settings.currentGrade)}</span>
				</div>
				<a href="/settings" class="text-sm text-blue-600 hover:underline">設定を変更</a>
			</div>
		</section>
	</main>
</div>
