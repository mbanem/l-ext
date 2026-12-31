<script module lang="ts">
	import { CheckboxGroup } from '$lib/utils/checkbox-group.svelte.js';
	export { CheckboxGroup } from '$lib/utils/checkbox-group.svelte.js';
	// checkbox/radio group expects string for label and for value, and optional
	// selected boolean but when only one string is specified it uses it for both
	export function normalizeOption(item: TCROptionItem): { label: string; value: string; selected?: boolean } {
		return typeof item === 'string' ? { label: item, value: item, selected: false } : { selected: false, ...item };
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		options,
		cbGroup = $bindable(),
		row = $bindable(),
	}: {
		options: TCROptionItem[];
		cbGroup?: CheckboxGroup<string>;
		row?: Snippet<[item: TLabelValueSelected, index?: number]>;
	} = $props();
	console.log(`CheckboxList cbGroup`, JSON.stringify(cbGroup, null, 2));
	let normalized = $derived.by(() => {
		return options.map((opt) => normalizeOption(opt));
	});
</script>

<!-- if item is a single string it is a value
	while TLabelValueSecected holds label,value and selected
	so value always exist even before normalization
-->
{#each normalized as item (item.value)}
	{#if row}
		{@render row(item)}
	{:else}
		<div class="component-row">
			<label>
				<input
					type="checkbox"
					value={item.value}
					checked={cbGroup?.has(item.value)}
					onchange={() => cbGroup?.toggleState(item.value)}
				/>
				{item.label}
			</label>
		</div>
	{/if}
{/each}
