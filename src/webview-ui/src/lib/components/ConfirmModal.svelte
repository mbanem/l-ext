<!-- ConfirmModal.svelte -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let dialogEl = $state<HTMLDialogElement>();
	let textMessage = $state('');
	let contentSnippet = $state<Snippet | null>(null);
	let resolvePromise: ((value: boolean) => void) | null = null;

	export function confirm(messageOrSnippet: string | Snippet): Promise<boolean> {
		if (typeof messageOrSnippet === 'string') {
			textMessage = messageOrSnippet;
			contentSnippet = null;
		} else {
			textMessage = '';
			contentSnippet = messageOrSnippet;
		}

		dialogEl?.showModal();

		return new Promise<boolean>((resolve) => {
			resolvePromise = resolve;
		});
	}

	export function settle(result: boolean) {
		resolvePromise?.(result);
		resolvePromise = null;
		contentSnippet = null;
		dialogEl?.close();
	}

	function handleCancel(e: Event) {
		e.preventDefault();
		settle(false);
	}

	function handleBackdropClick(e: MouseEvent) {
		if (e.target === dialogEl) {
			settle(false);
		}
	}
</script>

<dialog bind:this={dialogEl} oncancel={handleCancel} onclick={handleBackdropClick} class="confirm-dialog">
	{#if contentSnippet}
		{@render contentSnippet()}
	{:else}
		<p class="text-message">{textMessage}</p>
	{/if}

	<!-- <div class="actions">
		<button type="button" onclick={() => settle(true)}>OK</button>
		<button type="button" onclick={() => settle(false)}>Cancel</button>
	</div> -->
</dialog>

<style lang="scss">
	.confirm-dialog {
		position: static;
		top: 6rem;
		left: 20rem;
		width: max-content;
		padding: 0;
		margin: 0;
		border: none;
		border-radius: 8px;
		width: fit-content;
		height: fit-content;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-color);

		&::backdrop {
			background: rgba(0, 0, 0, 0.45);
		}
	}
	.text-message {
		color: var(--keyword-color);
		font-size: 16px;
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		// margin-top: 1rem;

		// button {
		// 	width: 4rem;
		// 	padding: 3px 0.8rem;
		// 	border: none;
		// 	outline: none;
		// 	text-align: center;
		// 	cursor: pointer;
		// }
	}
</style>
