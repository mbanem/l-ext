<script lang="ts">
	import { vscode } from '$lib/utils/helpers.browser';
	import { onMount, tick } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import ModelsHandler from '$lib/components/ModelsHandler.svelte';
	// import Modal from './lib//components//ModalDlg.svelte';

	type TProps = {
		toggleInstalling: (tf: boolean) => void;
	};
	let { toggleInstalling }: TProps = $props();

	let hoveredComponent = $state<string | null>(null);
	let videoUris = $state<Record<string, string>>({});
	let videoName = $state('');
	let videoDialogEl = $state<HTMLDialogElement | null>(null);
	let components = $state<string[]>([]);

	async function setVideo(name: string) {
		console.log('[OrmThree] videoUris[videoName]', videoUris[videoName]);
		console.log('[OrmThree] setVideo', name, videoDialogEl);
		videoName = `${name}`;
		// Wait for Svelte 5 to update the DOM reactive markup based on the new videoName
		await tick();
		// Open modal once video name is set
		videoDialogEl?.showModal();
	}

	function closeModal() {
		videoDialogEl?.close();
		videoName = '';
	}

	function handleDialogClick(e: MouseEvent) {
		if (!videoDialogEl) {
			return;
		}

		// Get the inner bounding rectangle of the dialog
		const rect = videoDialogEl.getBoundingClientRect();

		// Check if the click occurred OUTSIDE the dialog's visible boundaries (on the backdrop)
		const isOutside =
			e.clientX < rect.left || e.clientX > rect.right + 50 || e.clientY < rect.top || e.clientY > rect.bottom + 50;

		if (isOutside) {
			closeModal();
		}
	}

	let appName = $state('');
	let isLoading = $state(true);
	let models: Models = $state<Models>({}) as Models;
	let inAction = $state(false);
	// NOTE selectedModels are maintained by CRModelPermissionHandler
	// when any checkbox on a component model list is selected
	// the component keeps this selectedModels in sync
	// it is Record<ModelName,{routeName, permissions?}>
	let selectedModels = $state(new SvelteMap<string, SelectedModels>());
	let userRoles = $state<string[]>([]);
	// // what components users want to include in newly generated pages
	let crComponents: string[] = $state([]);

	// what authentication/authorization to implement should be optional?
	let appFeatures: string[] = $state([]);
	let rbAuthentication = $state('token-based JWT');
	let rbAuthorization = $state('Bearer Tokens');

	function getPayload() {
		if (selectedModels.size === 0) {
			return selectedModels;
		}

		let payload: Payload = {};
		if (crComponents.length) {
			payload['crComponents'] = $state.snapshot(crComponents);
		}
		for (const key of ['authorization', 'authentication']) {
			const el = document.querySelector(`input[name=${key}]:checked`) as HTMLInputElement;
			if (el) {
				payload[key] = el.value;
			}
		}
		if (appFeatures.length) {
			payload['features'] = $state.snapshot(appFeatures);
		}

		payload['selectedModels'] = $state.snapshot(selectedModels);

		return payload;
	}

	// Webview sends message to the extension
	function createCRUDSupport(e: MouseEvent) {
		if (buttonNotAllowed) {
			return;
		}
		inAction = true;
		toggleInstalling(inAction);
		const el = e.target as HTMLDivElement;
		el.style.cursor = 'none';
		let payload = getPayload();
		vscode.postMessage({
			command: 'CreateCrudSupport',
			payload: payload,
		});
	}
	function closetheApp() {
		vscode.postMessage({
			command: 'close',
		});
	}

	const exclude = 'Exclude';
	let buttonNotAllowed = $derived(
		selectedModels.size === 0 &&
			appFeatures.length === 0 &&
			crComponents.length === 0 &&
			rbAuthentication === exclude &&
			rbAuthorization === exclude
	);

	onMount(() => {
		toggleInstalling(false);
		try {
			vscode.postMessage({
				command: 'ready',
				payload: 'wait for objectsToOrmThree from extension',
			});

			const handler = (event: MessageEvent) => {
				const msg = event.data;
				switch (msg.command) {
					case 'objectsToOrmThree':
						const payload = msg.payload;
						models = payload.models;
						userRoles = Object.keys(Object.values(payload.enums)[0] as TEnum).filter(Boolean);
						appName = payload.appName;
						videoUris = payload.videoUris;
						components = payload.components;
						isLoading = false;
						break;

					case 'crudSuportDone':
						const crudButton = document.getElementById('createBtnId') as HTMLDivElement;
						inAction = false;
						crudButton.style.cursor = 'pointer';
						break;
					default:
				}
				// isLoading = false; TODO is this OK?
			};
			window.addEventListener('message', handler);

			return () => {
				window.removeEventListener('message', handler);
			};
		} catch (err: unknown) {
			console.log('[OrmThree] onMount try/catch', err);
		}
	});
</script>

<svelte:head>
	<title>CRUD Support</title>
</svelte:head>
<dialog
	bind:this={videoDialogEl}
	onclick={handleDialogClick}
	onclose={() => {
		videoName = '';
	}}
>
	{#if videoUris[videoName]}
		<div class="modal-content">
			<button class="close-btn" onclick={closeModal} aria-label="Close modal">✕</button>

			<video autoplay loop muted playsinline src={videoUris[videoName]}>
				<track kind="captions" />
			</video>
		</div>
	{:else}
		{console.log('[OrmThree] no videoUris[videoName]')}
	{/if}
</dialog>

{#snippet appIncludes()}
	<label for="Navbar" class="app-labels">
		<input type="checkbox" id="Navbar" value="NavBar" bind:group={appFeatures} />
		Include navbar in app root +layout.svelte
	</label>
	<label for="ThemeIcon" class="app-labels">
		<input type="checkbox" id="ThemeIcon" value="ThemeIcon" bind:group={appFeatures} />
		Include dark/light/system theme icon
	</label>

	<div class="authentication-authorization">
		<div class="authentication">
			{#each ['pasword-based', 'multi-factor MFA', 'certificate-based', 'token-based JWT', exclude] as auth (auth.slice(0, 4))}
				<label>
					<input type="radio" name="authentication" value={auth} bind:group={rbAuthentication} />
					{auth}
				</label>
			{/each}
		</div>
		<div class="authorization">
			{#each ['JSON Web Tokens JWT', 'API Keys', 'Bearer Tokens', 'Digest Authentication', 'Mutual TLS', exclude] as auth (auth.slice(0, 4))}
				<label>
					<input type="radio" name="authorization" value={auth} bind:group={rbAuthorization} />
					{auth}
				</label>
			{/each}
		</div>
	</div>
{/snippet}

{#snippet leftColumn()}
	<div class="cr-left-column">
		{@render appIncludes()}

		<div class="embellishments" aria-hidden={true}>
			{#each components as comp (comp)}
				<div class="component-row" class:is-highlighted={hoveredComponent === comp}>
					<div class="checkbox-item">
						<label for={comp}>
							<input id={comp} type="checkbox" value={comp} bind:group={crComponents} />
							{comp}
						</label>
					</div>
					<p
						class="camera-icon"
						aria-label={`Watch ${comp} component video`}
						title={`Watch ${comp} video`}
						onclick={() => setVideo(comp)}
						onmouseenter={() => (hoveredComponent = comp)}
						onmouseleave={() => (hoveredComponent = null)}
					>
						📽
					</p>
				</div>
			{/each}
		</div>

		<div class="buttons-row">
			<button
				id="createBtnId"
				onclick={createCRUDSupport}
				style="font-size: 14px !important;cursor:pointer;margin:0'"
				disabled={buttonNotAllowed}
				class:notallowed={buttonNotAllowed}
				aria-hidden={true}
			>
				<span
					class:spinner={inAction}
					style="position:absolute;top:4px;left:0;display:inline-block;width: 1em;height: 1em;margin-left:4px;"
				></span>
				Continue
			</button>
			<button onclick={closetheApp} class="button-close">close</button>
		</div>
	</div>
{/snippet}

<div id="crudUIBlockId" class="cr-main-grid">
	<div class="application-settings">
		{@render leftColumn()}
	</div>
	<ModelsHandler {models} bind:selectedModels {isLoading} bind:userRoles {appName}></ModelsHandler>
</div>

<!-- <Modal bind:showModal>
	{#snippet header()}
		{videoName}
	{/snippet}
	<div style="width:26rem;height:10rem;color:black;background-color:white;margin:0;padding:0;">
		{JSON.stringify(videoUris)}
		{JSON.stringify(videoUris[videoName])}
	</div>
</Modal> -->

<style lang="scss">
	.spinner {
		display: inine-block;
		width: 1em;
		height: 1em;
		border: 3px solid #a1c1eb;
		border-top-color: #1b4891;
		border-radius: 50%;
		animation: spin 900ms linear infinite;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	.buttons-row {
		// margin: 6rem 0 0 13.5rem;
		position: absolute;
		top: 38rem;
		left: 14rem;
		#createBtnId {
			display: inline-block;
			outline: none;
			border: 1px solid gray;
			border-radius: 5px;
			font-weight: 400;
			color: var(--candidate-color);
			background-color: var(--candidate-bg-color);
			width: max-content;
			padding: 2px 1rem 2px 1.3rem;
			margin-left: auto;
			cursor: pointer;
		}
		.button-close {
			display: inline-block;
			outline: none;
			border: 1px solid gray;
			border-radius: 5px;
			font-weight: 400;
			color: var(--candidate-color);
			background-color: var(--candidate-bg-color);
			width: max-content;
			padding: 2px 1rem 2px 1rem;
			cursor: pointer;
		}
	}
	.cr-main-grid {
		position: relative;
		display: grid;
		grid-template-columns: 30rem 23rem;
		column-gap: 1rem;
		margin: 0 0 0 1rem;
		width: max-content;
		height: auto;
		align-items: start;
		opacity: 1;
	}
	.application-settings {
		width: 30rem;
		align-items: start;
		height: 100%;
	}
	.component-row {
		color: var(--row-color); /* !important;*/
		background-color: var(--row-bg-color); /* !important;*/
	}
	.cr-left-column {
		@include container($caption: 'Application Settings');
		position: relative;
		border: 1px solid gray;
		border-radius: 8px;
		height: 40.2rem;
		width: 30rem;
		padding: 1rem 0 0 0.7rem;
		background-color: var(--panel-bg-color);

		label {
			display: block;
			color: var(--candidate-color);
			cursor: pointer;
		}
		div {
			display: block;
		}
	}
	video {
		display: block; /* Removes inline bottom gap */
		width: auto;
		height: auto;
		/* Prevents oversized videos from breaking out of the viewport */
		max-width: 90vw;
		max-height: 90vh;
	}
	.modal-content {
		position: relative;
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
		object-fit: contain; /* Keeps aspect ratio clean when resized */
	}
	.embellishments {
		@include container($caption: 'Include Components');
		background-color: var(--panel-bg-color);

		position: relative;
		display: flex;
		flex-direction: column;
		width: 97.2%;
		gap: 2px;
		padding: 8px 1rem;
		border: 1px solid gray;
		border-radius: 6px;
		user-select: none;

		.component-row {
			display: flex;
			align-items: center;
			width: 100%;
			height: 22px;
			padding: 1px 5px;
			border-radius: 4px;
			transition: background-color 120ms ease;
			background-color: transparent;
			color: var(--camera-color);
			&.is-highlighted {
				background-color: var(--camera-bg-color-focus);
			}
		}

		.checkbox-item {
			flex: 1;
			min-width: 0;
			margin: 0;
			padding: 0;

			label {
				display: flex;
				align-items: center;
				width: 100%;
				cursor: pointer;
			}
		}

		.camera-icon {
			display: flex;
			align-items: center;
			justify-content: center;
			flex: 0 0 28px;
			margin: 0;
			padding: 0;
			border: none;
			font-size: 24px;
			cursor: pointer;

			&:hover,
			&:focus-visible {
				outline: none;
			}
		}
	}
	.notallowed {
		opacity: 0.3;
		cursor: not-allowed !important;
	}
	.app-labels {
		color: var(--checkbox-label-color);
		margin: 3px 0 3px 1rem;

		&:last-of-type {
			margin-bottom: 1rem;
		}
	}

	.authentication,
	.authorization {
		@include container($caption: 'Authentication', $padding: 0.5rem 1rem, $left: 1rem, $width: max-content);
		label {
			cursor: pointer;
		}
		margin: 0.5rem 0 1rem 0;
	}
	.authorization {
		@include container($caption: 'Authorization', $left: 0.5rem);
		width: 16rem;
	}
	.authentication-authorization {
		display: grid !important;
		grid-template-columns: 11rem 14rem;
		column-gap: 0.5rem;
	}

	.page-info {
		@include page-info();
	}
	dialog {
		border: 1px solid var(--vscode-widget-border, #454545);
		border-radius: 8px;
		background: var(--vscode-editor-background, #1e1e1e);
		padding: 0;
		box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5);

		/* Corner resize enabled */
		resize: both;
		overflow: auto;

		/* Initial size limits */
		width: fit-content;
		height: fit-content;
		// min-width: 300px;
		// min-height: 200px;
		// max-width: 90vw;
		// max-height: 90vh;
	}

	dialog::backdrop {
		background: rgba(0, 0, 0, 0.7);
		backdrop-filter: blur(2px);
	}
	video {
		display: block; /* Removes inline bottom gap */
		width: auto;
		height: auto;
		/* Prevents oversized videos from breaking out of the viewport */
		max-width: 90vw;
		max-height: 90vh;
	}
	.modal-content {
		position: relative;
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
		object-fit: contain; /* Keeps aspect ratio clean when resized */
	}
	.close-btn {
		position: absolute;
		top: 8px;
		right: 8px;
		z-index: 10;
		background: rgba(0, 0, 0, 0.6);
		color: #fff;
		border: none;
		border-radius: 50%;
		width: 28px;
		height: 28px;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
	}
</style>
