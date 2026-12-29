<!-- ModalDialog.svelte -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		message = '',
		snip,
	}: {
		message?: string;
		snip?: Snippet;
	} = $props();

	let isOpen = $state(false);
	let internalMessage = $state('');

	// Allow parent to call modal.show() or modal.show('Override text')
	export function show(msg?: string) {
		if (msg !== undefined) {
			internalMessage = msg;
		}
		isOpen = true;
	}

	export function hide() {
		isOpen = false;
		internalMessage = '';
	}

	function handleKeydown(e: KeyboardEvent) {
		if (isOpen && e.key === 'Escape') {
			hide();
		}
	}

	const activeMessage = $derived(internalMessage || message);
</script>

<svelte:window onkeydown={handleKeydown} />

{#if isOpen}
	<!-- Backdrop dims the screen and centers the dialog via Flexbox -->
	<div
		class="modal-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) hide();
		}}
	>
		<div class="dialog" role="dialog" aria-modal="true" tabindex="-1">
			<div class="dialog-content">
				{#if snip}
					{@render snip()}
				{:else if activeMessage}
					<p>{activeMessage}</p>
				{/if}
			</div>

			<div class="dialog-actions">
				<button class="button" onclick={hide}>OK</button>
			</div>
		</div>
	</div>
{/if}

<style lang="scss">
	.modal-backdrop {
		position: fixed;
		inset: 0;
		z-index: 9999;
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: rgba(0, 0, 0, 0.45);
	}

	.dialog {
		width: max-content;
		padding: 1.25rem 1.5rem;
		border: 1px solid var(--vscode-widget-border, #454545);
		border-radius: 6px;
		color: var(--vscode-editor-foreground, var(--cr-text, #cccccc));
		background-color: var(--vscode-editorWidget-background, var(--bg, #252526));
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
	}

	.dialog-content {
		margin-bottom: 1rem;
		line-height: 1.4;

		p {
			margin: 0;
		}
	}

	.dialog-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
	}

	.button {
		padding: 0.35rem 0.9rem;
		border: 1px solid var(--vscode-button-border, transparent);
		border-radius: 4px;
		color: var(--vscode-button-foreground, #ffffff);
		background-color: var(--vscode-button-background, #0e639c);
		cursor: pointer;

		&:hover {
			background-color: var(--vscode-button-hoverBackground, #1177bb);
		}
	}
</style>
