<script lang="ts">
	import { vscode } from '$lib/utils/helpers.browser';

	// Local state for the radio buttons.
	// Default to true (showing the guide).
	let showGuide = $state(true);
	let rbGroup = $state('show');
	let { toggleAboutPage }: { toggleAboutPage: TCallbackFunc } = $props();
	function resumeOnConfigRequired() {
		// When they click OK, we apply the state from the radio buttons
		handleAppFlags(showGuide);

		vscode.postMessage({
			command: 'resumeOnConfigRequired',
			message: 'after OrmOne show ConfigRequired',
		});
		toggleAboutPage?.();
	}

	function handleAppFlags(toShow: boolean) {
		console.log('Setting guide visibility to:', toShow);
		vscode.postMessage({
			command: 'updateSettings',
			settings: { showConfigRequired: toShow },
			toShow: toShow,
		});
	}
</script>

<div class="top-title">Database Configuration Setup</div>

<div class="main">
	<div class="left-column">
		<div class="title">Editor Setup</div>
		<p>
			The extension will now open your <x>prisma/schema.prisma</x> and <x>.env</x> files in the VS Code editor. The
			<x>.env</x>
			file is pre-populated with the
			<sc>database_url</sc> based on your earlier settings. These panes will open on the right, allowing you to review and
			edit them side-by-side.
		</p>

		<div class="title">Finalizing the Schema</div>
		<p>
			Define your data models in the schema, then save both files. The extension automatically monitors for changes,
			validates your schema, and advances to the next step once everything is correct. If you need more time, you can
			safely close the editor and return later; the extension will remember your progress.
		</p>
	</div>

	<div class="right-column">
		<div class="title">Manual Installation</div>
		<p>
			If you initialized Prisma manually without the extension, please delete the <x> prisma/pending </x> flag file before
			restarting.
		</p>
		<p>
			If this file exists, the extension expects you to finalize the schema. If it is missing, the extension will skip
			validation and proceed immediately to the next step.
		</p>

		<!-- The new Radio Group -->
		<div class="controls">
			<div class="radio-group">
				<label>
					<input type="radio" name="guideVisibility" bind:group={rbGroup} value="show" />
					Show this page next time
				</label>
				<label>
					<input type="radio" name="guideVisibility" bind:group={rbGroup} value="hide" />
					Do not show it again
				</label>
			</div>
			<button onclick={resumeOnConfigRequired} class="ok-btn">Continue</button>
		</div>
	</div>
</div>

<style lang="scss">
	.main {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		width: 70vw;
		margin: 0 auto;
		text-align: justify;
		color: navy;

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
		color: \var(--keyword-color);
		font-size: 17px;
		margin: 0.5rem auto;
	}

	.top-title {
		color: var(--keyword-color);
		font-weight: 600;
		margin: 0 auto;
	}

	p {
		margin-bottom: 1rem;
		line-height: 1.5;
		color: var(--candidate-color);
	}

	/* Container for the radios and the OK button*/
	.controls {
		display: flex;
		justify-content: flex-end; // Pushes radios to left, OK to right
		// align-items: flex-end;
		margin-top: 5.5rem; // Pushes the whole block to the bottom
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

		.ok-btn {
			width: max-content;
			padding: 1px 1rem;
			height: 1.5rem;
			margin-top: 0.7rem;
		}
	}
	x {
		color: var(--keyword-color);
	}
</style>
