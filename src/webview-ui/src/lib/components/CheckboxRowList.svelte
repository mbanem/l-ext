<!-- CheckboxRowList.svelte differs from CheckboxList as it 
		callmrow with two arguments cbGroup: TCheckboxGroup, and
		item: TLabelValueSelected
-->
<script module lang="ts">
	import { CheckboxGroup } from '$lib/utils/checkbox-group.svelte.js';
	export { CheckboxGroup } from '$lib/utils/checkbox-group.svelte.js';

	export function normalizeOption(item: TCROptionItem): { label: string; value: string; selected?: boolean } {
		return typeof item === 'string' ? { label: item, value: item, selected: false } : { selected: false, ...item };
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		options: readonly TCROptionItem[];
		cbGroup?: TCheckboxGroup;
		class?: string;
		style?: string;
		row?: Snippet<[cbGroup: TCheckboxGroup, item: TLabelValueSelected, index?: number]>;
	};

	let { options, cbGroup = $bindable(), class: className = '', row = $bindable() }: Props = $props();

	const normalized = $derived(options.map(normalizeOption));
	if (!cbGroup) {
		cbGroup = new CheckboxGroup(options.map((item) => normalizeOption(item).value));
	}
</script>

<!-- if items is an array of single strings (val) a normalizeOptiion 
  func makes a list as normalized [{label: val, vale:val, selected:false },...]
-->
{#each normalized as item (item.value)}
	{#if row}
		{@render row(cbGroup as TCheckboxGroup, item)}
	{:else}
		<div class="component-row">
			<label>
				<input
					type="checkbox"
					value={item.value}
					checked={cbGroup?.has(item.value)}
					onchange={(e) => cbGroup?.toggleState(item.value)}
				/>
				{item.label}
			</label>
		</div>
	{/if}
{/each}
