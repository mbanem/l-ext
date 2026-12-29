<script lang="ts">
	import { vscode } from '$lib/utils/helpers.browser';
	import { messages } from '$lib/utils/messages.svelte.js';
	let containerEl: HTMLDivElement;

	// Optional: Auto-scroll the container whenever new messages are added
	$effect(() => {
		if (messages.list.length && containerEl) {
			containerEl.scrollTop = containerEl.scrollHeight;
		}
	});
	export function addMessage(msg: string) {
		if (!containerEl) {
			return;
		}
		containerEl.innerText += msg + '\n';
	}
	let cbGroup = $state('show');
	let { toggleAboutPage }: { toggleAboutPage: TCallbackFunc } = $props();
	function handleAppFlags() {
		vscode.postMessage({
			command: 'updateSettings',
			settings: { OrmThreeAbout: cbGroup },
			toShow: cbGroup,
		});
	}
	let h = $state(false);
</script>

<div class="top-title">CRUD Support Configuration</div>
<div bind:this={containerEl} class="message-container" class:change-height={h} onclick={() => (h = !h)}>
	{#each messages.list as msg (msg.id)}
		<div class="msg">{msg.text}</div>
	{/each}
</div>
<div class="main">
	<div class="left-column">
		<div class="title">Navigation Bar</div>
		<p>
			Configure whether the generated SvelteKit app includes a top navigation bar. This is recommended if your app has
			multiple pages handling single or related models (e.g., rendering lists, managing actions, or handling
			authentication).
		</p>

		<div class="title">Authentication & Authorization</div>
		<p>
			Choose the authentication method to protect app access (or exclude it entirely), and define the authorization
			rules that restrict module access and actions based on user roles.
		</p>

		<div class="title">Page Embellishments</div>
		<p>
			Select external UI components to enhance your pages. Each component includes a "Show in Action" demo, featuring
			short videos that illustrate typical markup setups and runtime mechanics.
		</p>

		<!-- <div class="buttons">
			<button onclick={() => handleAppFlags(false)}>Do not show again</button>
			<button onclick={() => handleAppFlags(true)}>Show again</button>
			<button onclick={toggleAboutPage} style="width:4rem;">OK</button>
		</div> -->
	</div>

	<div class="right-column">
		<div class="title">Models for Creating App Routes</div>
		<p>
			The right panel features a Model Handler displaying all database tables in an expandable list. Each model includes
			a customizable route name input and a permission dropdown to grant role-based access. Checkboxes mark models for
			CRUD generation (creating the minimum required <x> +page.svelte </x>
			and <x>+page.server.ts</x> files). Note: A model cannot be selected without an assigned role, ensuring inaccessible
			routes are never generated.
		</p>

		<div class="title">Extra Models</div>
		<p>
			Use the input field below to add or remove auxiliary models (e.g., "Login", "Admin") that are often necessary for
			the app but might not exist in your initial Prisma schema.
		</p>

		<div class="title">Model Fields</div>
		<p>
			Expand any model to view its fields and data types. For auxiliary models (which start empty), hovering over a
			standard model's field reveals a tooltip to copy that field into the auxiliary model. Non-UI fields (like session
			IDs or encrypted tokens) are disabled for copying. You can remove copied fields from auxiliary models by clicking
			them directly.
		</p>
		<div class="controls">
			<div class="radio-group">
				<label>
					<input type="radio" name="guideVisibility" onchange={handleAppFlags} bind:group={cbGroup} value="show" />
					Show this page next time
				</label>
				<label>
					<input type="radio" name="guideVisibility" onchange={handleAppFlags} bind:group={cbGroup} value="hide" />
					Do not show it again
				</label>
			</div>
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

	.controls {
		display: flex;
		justify-content: flex-end; // Pushes radios to left, OK to right
		// align-items: flex-end;
		margin-top: -1rem; // Pushes the whole block to the bottom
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
	.message-container {
		height: 1rem;
		line-height: 1rem; /* Ensures the 1rem header fits cleanly without vertical clipping */
		overflow: hidden; /* Hides all messages and scrollbar when collapsed */
		cursor: pointer;
		transition: height 0.2s ease;

		.header {
			white-space: nowrap;
			text-overflow: ellipsis;
			overflow: hidden;
		}
	}

	.message-container.change-height {
		height: 80vh;
		line-height: normal; /* Restores normal spacing for log messages */
		overflow-y: auto; /* Enables vertical scrolling only when expanded */
	}
</style>
