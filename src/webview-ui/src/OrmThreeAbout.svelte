<script lang="ts">
	import { vscode } from '$lib/utils/helpers.browser';
	let rbGroup = $state('show');

	function setHideGuide(toShow: boolean) {
		vscode.postMessage({
			command: 'updateSettings',
			settings: { OrmThreeAbout: toShow },
			toShow: toShow,
		});
	}
</script>

<div class="top-title">OrmThreeAbout CRUD Support Configuration</div>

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
</style>
