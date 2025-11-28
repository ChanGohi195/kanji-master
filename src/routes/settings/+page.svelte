<script lang="ts">
	import { settings, type UserSettings } from '$lib/stores/settings';

	const grades = [
		{ value: 1, label: '小学1年' },
		{ value: 2, label: '小学2年' },
		{ value: 3, label: '小学3年' },
		{ value: 4, label: '小学4年' },
		{ value: 5, label: '小学5年' },
		{ value: 6, label: '小学6年' },
		{ value: 7, label: '中学校' }
	];

	function updateSetting<K extends keyof UserSettings>(key: K, value: UserSettings[K]) {
		settings.update((s) => ({ ...s, [key]: value }));
	}

	function handleReset() {
		if (confirm('設定をリセットしますか？')) {
			settings.reset();
		}
	}
</script>

<svelte:head>
	<title>設定 - 漢字マスター</title>
</svelte:head>

<div class="min-h-screen bg-gray-50">
	<header class="bg-white shadow-sm">
		<div class="mx-auto flex max-w-2xl items-center justify-between px-4 py-4">
			<a href="/" class="text-gray-600 hover:text-gray-800">← 戻る</a>
			<h1 class="text-xl font-bold text-gray-800">設定</h1>
			<div class="w-10"></div>
		</div>
	</header>

	<main class="mx-auto max-w-2xl px-4 py-6">
		<!-- 学年設定 -->
		<section class="mb-6 rounded-xl bg-white p-6 shadow-md">
			<h2 class="mb-4 text-lg font-semibold text-gray-800">学年</h2>
			<select
				value={$settings.currentGrade}
				onchange={(e) => updateSetting('currentGrade', parseInt(e.currentTarget.value))}
				class="w-full rounded-lg border-2 border-gray-200 px-4 py-3 focus:border-blue-500 focus:outline-none"
			>
				{#each grades as grade}
					<option value={grade.value}>{grade.label}</option>
				{/each}
			</select>
		</section>

		<!-- 書き取り設定 -->
		<section class="mb-6 rounded-xl bg-white p-6 shadow-md">
			<h2 class="mb-4 text-lg font-semibold text-gray-800">書き取り設定</h2>

			<div class="space-y-4">
				<label class="flex items-center justify-between">
					<span class="text-gray-700">筆順チェック</span>
					<input
						type="checkbox"
						checked={$settings.strokeOrderCheck}
						onchange={(e) => updateSetting('strokeOrderCheck', e.currentTarget.checked)}
						class="h-5 w-5 rounded text-blue-500"
					/>
				</label>

				<label class="flex items-center justify-between">
					<span class="text-gray-700">ヒントボタン表示</span>
					<input
						type="checkbox"
						checked={$settings.showHint}
						onchange={(e) => updateSetting('showHint', e.currentTarget.checked)}
						class="h-5 w-5 rounded text-blue-500"
					/>
				</label>

				<label class="flex items-center justify-between">
					<span class="text-gray-700">正解時に自動で次へ</span>
					<input
						type="checkbox"
						checked={$settings.autoNext}
						onchange={(e) => updateSetting('autoNext', e.currentTarget.checked)}
						class="h-5 w-5 rounded text-blue-500"
					/>
				</label>

				<div>
					<div class="mb-2 flex items-center justify-between">
						<span class="text-gray-700">線の太さ</span>
						<span class="text-gray-500">{$settings.strokeWidth}</span>
					</div>
					<input
						type="range"
						min="1"
						max="5"
						value={$settings.strokeWidth}
						oninput={(e) => updateSetting('strokeWidth', parseInt(e.currentTarget.value))}
						class="w-full"
					/>
				</div>
			</div>
		</section>

		<!-- 読み取り設定 -->
		<section class="mb-6 rounded-xl bg-white p-6 shadow-md">
			<h2 class="mb-4 text-lg font-semibold text-gray-800">読み取り設定</h2>

			<div>
				<div class="mb-2 text-gray-700">デフォルト難易度</div>
				<div class="grid grid-cols-2 gap-2">
					{#each [1, 2, 3, 4] as level}
						<button
							onclick={() => updateSetting('readingDifficulty', level as 1 | 2 | 3 | 4)}
							class="rounded-lg border-2 px-4 py-2 text-sm
                               {$settings.readingDifficulty === level
								? 'border-green-500 bg-green-50 text-green-700'
								: 'border-gray-200 bg-white hover:border-gray-300'}"
						>
							{level === 1
								? 'かんたん'
								: level === 2
									? 'ふつう'
									: level === 3
										? 'むずかしい'
										: 'チャレンジ'}
						</button>
					{/each}
				</div>
			</div>
		</section>

		<!-- その他設定 -->
		<section class="mb-6 rounded-xl bg-white p-6 shadow-md">
			<h2 class="mb-4 text-lg font-semibold text-gray-800">その他</h2>

			<div class="space-y-4">
				<label class="flex items-center justify-between">
					<span class="text-gray-700">ダークモード</span>
					<input
						type="checkbox"
						checked={$settings.darkMode}
						onchange={(e) => updateSetting('darkMode', e.currentTarget.checked)}
						class="h-5 w-5 rounded text-blue-500"
					/>
				</label>

				<label class="flex items-center justify-between">
					<span class="text-gray-700">効果音</span>
					<input
						type="checkbox"
						checked={$settings.soundEnabled}
						onchange={(e) => updateSetting('soundEnabled', e.currentTarget.checked)}
						class="h-5 w-5 rounded text-blue-500"
					/>
				</label>
			</div>
		</section>

		<!-- リセットボタン -->
		<section class="text-center">
			<button onclick={handleReset} class="text-red-500 hover:text-red-600 hover:underline">
				設定をリセット
			</button>
		</section>
	</main>
</div>
