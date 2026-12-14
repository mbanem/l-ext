<script>
	let { showModal = $bindable(), header, children } = $props();
	let dialog = $state(); // HTMLDialogElement
	$effect(() => {
		if (showModal) {
			dialog.showModal();
		} else {
			dialog.close();
		}
	});
</script>

<dialog
	bind:this={dialog}
	onclose={() => (showModal = false)}
	onclick={(e) => {
		if (e.target === dialog) dialog.close();
	}}
>
	<div style="position:relative;padding:0;margin:0;">
		<p onclick={() => dialog.close()}>❌</p>
		{@render header?.()}
		{@render children?.()}
	</div>
</dialog>

<style>
	dialog {
		width: max-content;
		border-radius: 0.2em;
		border: none;
		padding: 0 10px 10px 10px;
		margin: auto auto;
		p {
			position: absolute;
			top: -14px;
			right: -10px;
			opacity: 0.3;
			font-size: 14px;
			border-radius: 50%;
			cursor: pointer;
			&:hover {
				opacity: 1;
			}
		}
	}
</style>
