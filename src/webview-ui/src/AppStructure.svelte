<script lang="ts">
	import { vscode } from '$lib/utils/helpers.browser';
	import { onMount } from 'svelte';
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
		// addMessage('Test messge onMount to see if it works');
		// toggleInstalling(false);
		vscode.postMessage({
			command: 'GetAppConfigData',
			payload: `Ready for setting App Structure`,
		});

		try {
			const handler = (event: MessageEvent) => {
				const msg = event.data;
				switch (msg.command) {
					case 'AppConfigData': {
						let payload = msg.payload;
						// let data = msg.data;
						addMessage(payload); // this is an object
						addMessage(JSON.stringify(payload, null, 2)); // object stringifued for display
						// addMessage(`AppConfigData ${JSON.stringify(payload)}`);
						if (payload.models) {
							console.log(JSON.stringify(payload.models));
						}
						vscode.postMessage({
							command: 'ShowInfo',
							payload: `AppStructure.svelte called by extensioin`,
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

<div class:hidden={flipped} class:disabled={inAction}>
	<h1>AppStructure Page</h1>
	<p>Click 'flip page' to see server sent AppConfigData</p>
</div>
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
		overflow-y: auto;
	}
</style>
