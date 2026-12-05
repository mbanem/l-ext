<script lang="ts">
	import { vscode } from '$lib/utils/helpers.browser';
	import { onMount, type Component } from 'svelte';
	import '$lib/styles/themes.scss';
	import { applyTheme, getIcon, getInitialTheme, type Theme } from '$lib/utils/toggle-theme';

	type PageKey = 'OrmOne' | 'OrmThree';
	type TImports = typeof import('./OrmOne.svelte') | typeof import('./OrmThree.svelte');

	const pages = {
		OrmOne: () => import('./OrmOne.svelte'),
		OrmThree: () => import('./OrmThree.svelte'),
	} as const satisfies Record<PageKey, () => Promise<TImports>>;

	// Map each PageKey to its corresponding camelCase + 'About.svelte' file
	const aboutPages = {
		OrmOne: () => import('./OrmOneAbout.svelte'),
		OrmThree: () => import('./OrmThreeAbout.svelte'),
	} as const satisfies Record<PageKey, () => Promise<{ default: Component }>>;

	let isInstalling = $state(false);
	let key = $state<PageKey>('OrmOne');
	let theme = $state<Theme>('light');
	let isAboutOpen = $state(false);

	// Cache the loaded page promise so toggling About doesn't re-trigger {#await}
	let currentPagePromise = $derived(pages[key]());

	function toggleAboutPage() {
		isAboutOpen = !isAboutOpen;
	}

	function aboutPageDisabled(installing: boolean) {
		isInstalling = installing;
	}

	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark';
		applyTheme(theme);
	}

	function getInitialPage(): PageKey {
		let initialPage: PageKey = 'OrmOne';
		if ((window as any).__INITIAL_PAGE) {
			initialPage = (window as any).__INITIAL_PAGE as PageKey;
			console.log(`[App] Found window.__INITIAL_PAGE = ${initialPage}`);
			delete (window as any).__INITIAL_PAGE;
		} else {
			const appDiv = document.getElementById('app');
			initialPage = (appDiv?.dataset.initialPage as PageKey) || 'OrmOne';
		}
		return initialPage;
	}

	onMount(() => {
		theme = getInitialTheme();
		applyTheme(theme);
		key = getInitialPage();

		const handler = (event: MessageEvent) => {
			try {
				const msg = event.data;
				switch (msg.command) {
					case 'showPage': {
						const page = msg.page as PageKey;
						if (page in pages) {
							key = page;
							isAboutOpen = false; // Close help overlay when switching wizard steps
						}
						break;
					}
					case 'prismaInitDone':
						key = 'OrmThree';
						isAboutOpen = false;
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
	let aboutPageActive = $state(false);
</script>

<nav>
	<button class="button" onclick={toggleAboutPage} disabled={isInstalling}>
		{isAboutOpen ? `Close ${key} Info` : `About This ${key} Page`}
	</button>

	<button class="button push-right" onclick={closeTheApp}>
		{isInstalling ? 'cancel' : 'close'}
	</button>
	<button
		class="button"
		onclick={() => {
			aboutPageActive = !aboutPageActive;
		}}
	>
		toogle about page
	</button>
	<button class="icon-btn" onclick={toggleTheme} aria-label="Toggle theme">
		<span class="icon">{getIcon(theme)}</span>
	</button>
</nav>
<div class="about-page" class:hidden={!aboutPageActive}>
	<div class="about-guide">
		<section>
			<h4>Overview</h4>
			<p>
				This step configures your PostgreSQL connection parameters and prepares your project for Prisma ORM
				initialization.
			</p>
		</section>

		<section>
			<h4>Steps to Complete</h4>
			<ol>
				<li>
					<strong>Enter Database Parameters:</strong> Expand <em>Parameters for Creating Database</em> and fill in your host,
					port, database name, user, and password.
				</li>
				<li>
					<strong>Verify Connection:</strong> Click <em>Verify Params with Postgres</em> to test your credentials and check
					for existing database objects.
				</li>
				<li>
					<strong>Resolve Conflicts (if prompted):</strong> If existing tables or schemas conflict with a clean setup, use
					the option to drop existing database objects before proceeding.
				</li>
				<li>
					<strong>Initialize Prisma:</strong> Once parameters are validated, start the installation to generate your
					<code>prisma/schema.prisma</code> and environment configuration.
				</li>
			</ol>
		</section>

		<section class="note">
			<strong>Note:</strong> Navigation and help controls are temporarily disabled while database initialization is running.
		</section>
	</div>
</div>
<div class="main" class:hidden={aboutPageActive}>
	{#await currentPagePromise}
		<div>Loading page...</div>
	{:then module}
		<module.default {aboutPageDisabled} />
	{:catch error}
		<div>Error: {error.message || String(error)}</div>
	{/await}

	{#if isAboutOpen}
		<div class="about-backdrop" onclick={toggleAboutPage} role="presentation">
			<div
				class="about-panel"
				onclick={(e) => e.stopPropagation()}
				role="dialog"
				aria-modal="true"
				aria-label="About {key}"
				onkeydown={() => {}}
				tabindex="0"
			>
				<div class="about-header">
					<span>About {key}</span>
					<button class="button" onclick={toggleAboutPage}>✕</button>
				</div>
				<div class="about-body">
					{#await aboutPages[key]()}
						<p>Loading info...</p>
					{:then aboutModule}
						<aboutModule.default />
					{:catch error}
						<p>Could not load info: {error.message || String(error)}</p>
					{/await}
				</div>
			</div>
		</div>
	{/if}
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

	.main {
		position: relative;
		width: 100vw;
		height: calc(100vh - 1.9rem);
		padding: 0;
		margin: 0;
		color: var(--cr-text);
		background-color: var(--bg);
	}

	.about-backdrop {
		position: absolute;
		inset: 0;
		z-index: 50;
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: rgba(0, 0, 0, 0.45);
	}

	.about-panel {
		width: min(36rem, 90%);
		max-height: 80%;
		display: flex;
		flex-direction: column;
		border: 1px solid gray;
		border-radius: 6px;
		color: var(--candidate-color, var(--cr-text));
		background-color: var(--candidate-bg-color, var(--bg));
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
	}

	.about-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid gray;
		font-weight: 600;

		.button {
			@include button();
		}
	}

	.about-body {
		padding: 0.75rem 1rem;
		overflow-y: auto;
		line-height: 1.5;
	}
	.hidden {
		display: none;
	}
</style>
