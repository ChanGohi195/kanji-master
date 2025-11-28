import { writable } from 'svelte/store';
import { browser } from '$app/environment';

export type QuestionOrder = 'sequential' | 'random' | 'weak';

export interface UserSettings {
	currentGrade: number;
	strokeOrderCheck: boolean;
	readingDifficulty: 1 | 2 | 3 | 4;
	questionOrder: QuestionOrder;
	showHint: boolean;
	autoNext: boolean;
	strokeWidth: number;
	darkMode: boolean;
	soundEnabled: boolean;
}

const defaultSettings: UserSettings = {
	currentGrade: 1,
	strokeOrderCheck: true,
	readingDifficulty: 1,
	questionOrder: 'random',
	showHint: true,
	autoNext: false,
	strokeWidth: 3,
	darkMode: false,
	soundEnabled: true
};

function loadSettings(): UserSettings {
	if (!browser) return defaultSettings;

	const saved = localStorage.getItem('kanji-master-settings');
	if (saved) {
		try {
			return { ...defaultSettings, ...JSON.parse(saved) };
		} catch {
			return defaultSettings;
		}
	}
	return defaultSettings;
}

function createSettingsStore() {
	const { subscribe, set, update } = writable<UserSettings>(loadSettings());

	return {
		subscribe,
		set: (value: UserSettings) => {
			if (browser) {
				localStorage.setItem('kanji-master-settings', JSON.stringify(value));
			}
			set(value);
		},
		update: (fn: (settings: UserSettings) => UserSettings) => {
			update((current) => {
				const newSettings = fn(current);
				if (browser) {
					localStorage.setItem('kanji-master-settings', JSON.stringify(newSettings));
				}
				return newSettings;
			});
		},
		reset: () => {
			if (browser) {
				localStorage.removeItem('kanji-master-settings');
			}
			set(defaultSettings);
		}
	};
}

export const settings = createSettingsStore();
