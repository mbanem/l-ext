<script lang="ts">
	import { vscode } from '$lib/utils/helpers.browser';
	import { onMount, tick } from 'svelte';
	type TProps = {
		toggleInstalling: (tf: boolean) => void;
	};
	// inform App.svelte of installing to keep button disabled
	let { toggleInstalling }: TProps = $props();
	let msgEl = $state<HTMLElement | undefined>();
	function addMessage(msg: string) {
		if (!msgEl) {
			return;
		}
		msgEl.innerText += msg + '\n';
	}

	onMount(() => {
		toggleInstalling(false);

		try {
			const handler = (event: MessageEvent) => {
				const msg = event.data;
				switch (msg.command) {
					case 'appStructureNext': {
						let payload = msg.payload;
						if (payload.models) {
							console.log(JSON.stringify(payload.models));
						}
						vscode.postMessage({
							command: 'showInfo',
							message: `AppStructure.svelte called by extensioin`,
						});

						break;
					}
					default:
				}
			};
			window.addEventListener('message', handler);

			return () => {
				window.removeEventListener('message', handler);
			};
		} catch (err: unknown) {
			console.log('[AppStructure] onMount try/catch', err);
		}
	});
	let inAction = $state(false);
	let flipped = $state(false);
</script>

<svelte:head>
	<title>App Structure</title>
</svelte:head>
<button
	style="inline-block;padding 1px 1rem;"
	onclick={() => {
		flipped = !flipped;
	}}
>
	flip page
</button>

<div class:hidden={flipped} class:disabled={inAction}></div>
<div class:hidden={!flipped} class="info">
	<pre class="messages" bind:this={msgEl}>messages</pre>
</div>

<style lang="scss">
	.hidden {
		display: none;
	}
	.disabled {
		cursor: not-allowed;
		pointer-events: none;
	}
	.messages {
		height: 90vh;
		width: 100vw;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-color);
	}
</style>
