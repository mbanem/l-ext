<script lang="ts">
	// vscode is kept as a singleton and imported at every component w=if needed
	import { vscode } from '$lib/utils/helpers.browser';
	import { onMount, type Component } from 'svelte';
	import '$lib/styles/themes.scss';
	import { applyTheme, getIcon, getInitialTheme, type Theme } from '$lib/utils/toggle-theme.js';
	// import ConfirmModal from '$lib/components/ConfirmModal.svelte';

	// let confirmDialog: ConfirmModal;
	// async function showModal(msg: string) {
	// 	const confirmed = await confirmDialog.confirm(msg);
	// 	return confirmed;
	// }

	// type PageKey = 'OrmOne' | 'OrmThree' | 'AppStructure';
	type TImports =
		typeof import('./OrmOne.svelte') | typeof import('./OrmThree.svelte') | typeof import('./AppStructure.svelte');

	const pages = {
		OrmOne: () => import('./OrmOne.svelte'),
		OrmThree: () => import('./OrmThree.svelte'),
		AppStructure: () => import('./AppStructure.svelte'),
	} as const satisfies Record<PageKey, () => Promise<TImports>>;

	type AboutKey = 'AboutOne' | 'AboutThree' | 'ConfigRequired';
	type AboutImports =
		| typeof import('./OrmOneAbout.svelte')
		| typeof import('./OrmThreeAbout.svelte')
		| typeof import('./ConfigRequired.svelte');

	// Matches your PascalCase filenames: OrmOneAbout.svelte & OrmThreeAbout.svelte
	const aboutPages = {
		AboutOne: () => import('./OrmOneAbout.svelte'),
		AboutThree: () => import('./OrmThreeAbout.svelte'),
		ConfigRequired: () => import('./ConfigRequired.svelte'),
	} as const satisfies Record<AboutKey, () => Promise<AboutImports>>;

	let isInstalling = $state(false);
	let key = $state<PageKey>('OrmThree');
	let akey = $state<AboutKey>('AboutThree');
	let theme = $state<Theme>('light');
	let aboutPageActive = $state(false);

	// Cache both promises so toggling never re-triggers {#await} or resets form state
	let currentPagePromise = $derived(pages[key]());
	let currentAboutPromise = $derived(aboutPages[akey]());

	function toggleAboutPage() {
		aboutPageActive = !aboutPageActive;
	}
	export function toggleInstalling(action: boolean | string) {
		if (typeof action === 'boolean') {
			isInstalling = action;
		} else {
			key = action as PageKey;
		}
	}
	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark';
		applyTheme(theme);
	}

	function getInitialPage(): PageKey {
		let initialPage: PageKey = 'OrmThree';
		if ((window as any).__INITIAL_PAGE) {
			initialPage = (window as any).__INITIAL_PAGE as PageKey;
			console.log(`[App] Found window.__INITIAL_PAGE = ${initialPage}`);
			delete (window as any).__INITIAL_PAGE;
		} else {
			const appDiv = document.getElementById('app');
			initialPage = (appDiv?.dataset.initialPage as PageKey) || 'OrmThree';
		}
		return initialPage;
	}

	// extension sent from context.globalState
	let appSettings: TAppSettings = {
		showConfigRequired: false,
		pendingExists: false,
	};
	onMount(() => {
		// get all app setting flags
		vscode.postMessage({
			command: 'updateSettings',
			settings: appSettings,
			return: true,
		});

		theme = getInitialTheme();
		applyTheme(theme);
		key = getInitialPage();

		const handler = (event: MessageEvent) => {
			try {
				const msg = event.data;
				switch (msg.command) {
					case 'CRUD_Settings':
						appSettings = msg.settings as TAppSettings;
						break;
					case 'showPage': {
						const page = msg.page as PageKey;
						if (page in pages) {
							key = page;
							aboutPageActive = false; // Return to main form when switching pages
						}
						vscode.postMessage({
							command: 'ShowInfo',
							payload: `App.svelte got showPage ${page}`,
						});
						break;
					}
					case 'prismaInitDone':
						key = 'OrmThree';
						aboutPageActive = false;
						vscode.postMessage({
							command: 'ShowInfo',
							payload: `Aprisma init done`,
						});
						break;
					case 'showConfigRequired':
						// vscode.postMessage({
						// 	command: 'ShowInfo',
						// 	payload: `App.svelte got showConfigRequired`,
						// });
						// showModal('showConfigRequired');
						akey = 'ConfigRequired';
						aboutPageActive = true;
						break;
				}
			} catch (err: unknown) {
				const msg = err instanceof Error ? err.message : String(err);
				console.log('[App] message handler err', msg);
			}
		};
		window.addEventListener('message', handler);

		return () => {
			window.removeEventListener('message', handler);
		};
	});

	function closeTheApp() {
		vscode.postMessage({
			command: 'close',
			payload: 'close the extension',
		});
	}
	// function showConfigRequired() {
	// 	akey = (akey === 'AboutOne' ? 'ConfigRequired' : 'AboutOne') as AboutKey;
	// }
</script>

<nav>
	<button class="button" style="width:12rem;" onclick={toggleAboutPage} disabled={isInstalling}>
		{aboutPageActive ? `Back to ${key}` : `About This ${key} Page`}
	</button>

	<button class="button push-right" style="width:5rem;" onclick={closeTheApp}>
		{isInstalling ? 'cancel' : 'close'}
	</button>
	<!-- <button onclick={showConfigRequired}>config required</button> -->
	<button class="icon-btn" onclick={toggleTheme} aria-label="Toggle theme">
		<span class="icon">{getIcon(theme)}</span>
	</button>
</nav>
<!-- Worker Pages -->
<div class="main" class:hidden={aboutPageActive}>
	{#await currentPagePromise}
		<div>Loading {key} page...</div>
	{:then module}
		<module.default {toggleInstalling} />
	{:catch error}
		<div>Error: {error.message || String(error)}</div>
	{/await}
</div>
<!-- About Pages -->
<div class="about-page" class:hidden={!aboutPageActive}>
	{#await currentAboutPromise}
		<div>Loading {akey} page...</div>
	{:then aboutModule}
		<aboutModule.default {toggleAboutPage} />
	{:catch error}
		<div>Error loading info: {error.message || String(error)}</div>
	{/await}
	<!-- <ConfirmModal bind:this={confirmDialog} /> -->
</div>

<style lang="scss">
	nav {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		gap: 10px;
		width: 100%;
		height: 1.9rem;
		padding: 0 0.75rem;
		box-sizing: border-box;
		font-size: 13px;
		color: var(--cr-text);
		background-color: var(--bg);

		.push-right {
			margin-left: auto;
		}

		.button {
			@include button();
		}

		.icon-btn {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			padding: 2px 6px;
			border: 1px solid gray;
			border-radius: 4px;
			background-color: var(--icon-bg);
			color: inherit;
			font-size: 12px;
			cursor: pointer;
		}
	}

	.main,
	.about-page {
		position: relative;
		width: 100vw;
		height: calc(100vh - 1.9rem);
		margin: 0;
		box-sizing: border-box;
		color: var(--cr-text);
		background-color: var(--bg);
	}

	.main {
		padding: 0;
	}

	.about-page {
		padding: 1rem 1.25rem;
		overflow-y: auto;
	}

	.hidden {
		display: none;
	}
</style>
