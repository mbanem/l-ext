<script lang="ts">
	import { vscode } from '$lib/utils/helpers.browser';
	import { onMount } from 'svelte';
	import MultiplyWorker from './worker.js?worker&inline';
	let first = $state('0');
	let second = $state('0');
	let result = $state('Result: 0');
	let worker: Worker | undefined;
	let rbGroup = $state('show');

	function setHideGuide(toShow: boolean) {
		vscode.postMessage({
			command: 'updateSettings',
			settings: { OrmOneAbout: toShow },
		});
	}
	onMount(() => {
		// web worker
		const myWorker = new MultiplyWorker();
		myWorker.onmessage = (e) => {
			result = e.data;
			console.log('Message received from worker');
		};
		myWorker.onerror = (e) => {
			console.error('Worker error:', e.message);
		};
		worker = myWorker;

		return () => {
			myWorker.terminate();
			worker = undefined;
		};
	});
	function calculate() {
		if (!worker) return;

		worker.postMessage([first, second]);
		console.log('Message posted to worker');
	}
</script>

<div class="top-title">About Database and Prisma Initialization</div>
<!-- worker calculation; hope there will be enough space for it -->
<div style="z-index:9999">
	<label>
		Multiply number 1:
		<input type="text" bind:value={first} onchange={calculate} />
	</label>

	<label>
		Multiply number 2:
		<input type="text" bind:value={second} onchange={calculate} />
	</label>
	<p>{result}</p>
</div>
<div class="main">
	<div class="left-column">
		<div class="title">Database Parameters</div>
		<p>
			Define your PostgreSQL connection details here. Enter the database name, owner credentials, host settings, port to
			establish the foundation for your application's data layer and admin credentials for managing database.
		</p>

		<div class="title">Verification & Cleanup</div>
		<p>
			Click 'Verify Params with Postgres' to test your connection. If conflicting databases or roles already exist, a
			secure dialog appears, allowing you to selectively drop them. This ensures a clean slate before initialization
			begins.
		</p>

		<div class="title">Dependencies</div>
		<p>
			The 'Install Packages' button triggers the project setup. Check 'Pre-approve common build dependencies' to
			automate the installation of essential tools like Prisma and PNPM without manual prompts.
		</p>
	</div>

	<div class="right-column">
		<div class="title">Schema Definition</div>
		<p>
			Upon successful installation, the extension generates a foundational <x> schema.prisma </x>
			and <x>.env</x> file, opening them side-by-side in your editor. Here, you define your data models (e.g., User, Post,
			Todo) and save your changes.
		</p>

		<div class="title">Migration & Generation</div>
		<p>
			Once you save your schema, the extension automatically validates it, applies the migrations to your PostgreSQL
			database, and generates the type-safe Prisma Client and supporting modules.
		</p>

		<div class="title">Seamless Handoff</div>
		<p>
			After the database is synchronized and the client is ready, the wizard automatically advances to the <x>
				OrmThree
			</x> page, where you can configure your application routes, permissions, and UI components.
		</p>
		<div class="controls">
			<div class="radio-group">
				<label>
					<input
						type="radio"
						name="guideVisibility"
						onchange={() => setHideGuide(true)}
						bind:group={rbGroup}
						value="show"
					/>
					Show this page next time
				</label>
				<label>
					<input
						type="radio"
						name="guideVisibility"
						onchange={() => setHideGuide(false)}
						bind:group={rbGroup}
						value="hide"
					/>
					Do not show it again
				</label>
			</div>
		</div>
	</div>
</div>

<style lang="scss">
	.main {
		display: grid;
		grid-template-columns: 30vw 45vw;
		width: 75vw;
		margin: 0 auto;
		text-align: justify;
		color: var(--candidate-color);

		.left-column,
		.right-column {
			width: 90%;
			margin-top: 1rem;
			padding: 1rem;
			border: 1px solid lightgray;
			border-radius: 8px;
		}
	}

	.top-title,
	.title {
		width: max-content;
		color: var(--keyword-color);
		font-size: 17px;
		margin: 0.5rem auto;
	}

	.top-title {
		color: var(--candidate-color);
		font-size: 17px;
		font-weight: 600;
		margin: 0 auto;
	}

	p {
		margin-bottom: 1rem;
		line-height: 1.5;
	}

	.controls {
		display: flex;
		justify-content: flex-end; // Pushes radios to left, OK to right
		// align-items: flex-end;
		margin-top: 4rem; // Pushes the whole block to the bottom
		width: 100%;
		padding-top: 1rem;

		.radio-group {
			display: flex;
			flex-direction: column;
			gap: 0.2rem;
			margin-right: 2rem;

			label {
				display: flex;
				align-items: center;
				gap: 0.2rem;
				cursor: pointer;
				font-size: 14px;
			}
		}
	}
	x {
		color: var(--keyword-color);
	}
	p {
		margin: 0 0 1rem 0;
	}

	.controls {
		padding: 4vw;
		width: 75%;
		margin: 3vw auto;
		border: 2px solid;
		border-radius: 6px;
	}

	.controls label,
	.controls p,
	.controls input {
		font-size: 3vw;
	}

	.controls div {
		padding-bottom: 1rem;
	}
</style>
