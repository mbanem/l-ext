<script lang="ts">
	import { vscode } from '$lib/utils/helpers.browser';
	import { onMount } from 'svelte';
	import '$lib/styles/themes.scss';
	// change based on AI, see /Fwonloads/WebPages/App.svelte&configs.htm

	import { applyTheme, getIcon, getInitialTheme, type Theme } from '$lib/utils/toggle-theme';

	// type PageKey = 'OrmOne' |  'OrmThree'
	type TImports = typeof import('./OrmOne.svelte') | typeof import('./OrmThree.svelte');

	const pages = {
		OrmOne: () => import('./OrmOne.svelte'),
		OrmThree: () => import('./OrmThree.svelte'),
	} as const satisfies Record<PageKey, () => Promise<TImports>>;

	let isInstalling = $state(false);
	// The single source of truth is just the current active page key
	let key = $state<PageKey>('OrmOne');
	let theme = $state<Theme>('light');
	let togglePageInfo = $state<TCallbackFunc>();

	function aboutPage() {
		togglePageInfo?.();
	}
	// let aboutPageEl: HTMLButtonElement;
	function aboutPageDisabled(installing: boolean) {
		isInstalling = installing;
		// aboutPageEl.focus;
	}
	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark';
		applyTheme(theme);
	}

	// Trigger initial load
	function getInitialPage(): PageKey {
		let initialPage: PageKey = 'OrmOne'; // default
		// Global variable (injected by HTML Webview/assets/ index.js loader)
		if ((window as any).__INITIAL_PAGE) {
			initialPage = (window as any).__INITIAL_PAGE as PageKey;
			console.log(`[App] Found window.__INITIAL_PAGE = ${initialPage}`);

			// Clean up
			delete (window as any).__INITIAL_PAGE;
		} // Fallback
		else {
			const appDiv = document.getElementById('app');
			initialPage = (appDiv?.dataset.initialPage as PageKey) || 'OrmOne';
		}
		return initialPage;
	}
	onMount(() => {
		theme = getInitialTheme();
		applyTheme(theme);

		key = getInitialPage();

		// listener for server-side messages
		const handler = (event: MessageEvent) => {
			try {
				const msg = event.data;
				switch (msg.command) {
					case 'showPage':
						const page = msg.page as PageKey;
						if (page in pages) {
							key = page;
						}
						// vscode.postMessage({
						// 	command: 'showinfo',
						// 	message: `[app.svelte] App.svelte showPage ${key} requested`,
						// });
						break;
					case 'prismaInitDone':
						key = 'OrmThree';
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
</script>

<!-- extension send message 'showPage' of name = msg.page
we get Current = $derived(pages[key]) and render it
NOTE: the variable component  must be with capital so
Current is OK while Svelte will treat as a tag a name
<current></current> and will left it as is in the markup
so no page would be rendered
-->

<nav>
	<button class="button" onclick={aboutPage} disabled={isInstalling}>
		About This {key} Page
	</button>

	<!-- Only this first right-side item gets margin-left: auto -->
	<button class="button push-right" onclick={closeTheApp}>
		{isInstalling ? 'cancel' : 'close'}
	</button>

	<button class="icon-btn" onclick={toggleTheme} aria-label="Toggle theme">
		<span class="icon">{getIcon(theme)}</span>
	</button>
</nav>

<div class="main">
	{#await pages[key]()}
		<div>Loading page...</div>
	{:then module}
		<!-- Svelte 5 renders the dynamic constructor out of the default export -->
		<module.default bind:pageInfo={togglePageInfo} {aboutPageDisabled} />
	{:catch error}
		<div>Error: {error.message || String(error)}</div>
	{/await}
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

	// .toggle-info-page {
	// 	display: inline-block;
	// 	width: max-content;
	// 	padding: 0;
	// 	margin: 0;
	// 	color: var(--cr-text);
	// 	background-color: var(--bg);
	// 	cursor: pointer;
	// 	&:hover {
	// 		color: var(--hover-button);
	// 	}
	// }
	.main {
		position: relative;
		width: 100vw;
		height: calc(100vh - 1.9rem);
		padding: 0;
		margin: 0;
		color: var(--cr-text);
		background-color: var(--bg);
	}
</style>
