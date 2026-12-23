<script module lang="ts">
	import { CheckboxGroup } from '$lib/utils/checkbox-group.svelte.js';
	export { CheckboxGroup } from '$lib/utils/checkbox-group.svelte.js';
	// checkbox/radio group expects string for label and for value,
	// but when only one is specified it uses it for both
	export function normalizeOption(item: TCROptionItem): { label: string; value: string } {
		return typeof item === 'string' ? { label: item, value: item } : item;
	}
</script>

<script lang="ts">
	type TCROptionItem = string | { label: string; value: string };

	type Props = {
		options: readonly TCROptionItem[];
		initial?: readonly string[];
		cbGroup?: CheckboxGroup<string>;
		class?: string;
		style?: string;
	};

	let {
		options,
		initial = [],
		cbGroup = $bindable(
			new CheckboxGroup(
				options.map((item) => normalizeOption(item).value),
				initial
			)
		),
		class: className = '',
		style = '',
	}: Props = $props();

	const normalized = $derived(options.map(normalizeOption));
</script>

<div class="checkbox-list {className}" {style}>
	{#each normalized as item (item.value)}
		<label>
			<input
				type="checkbox"
				value={item.value}
				checked={cbGroup.has(item.value)}
				onchange={(e) => cbGroup.setChecked(item.value, e.currentTarget.checked)}
			/>
			<span>{item.label}</span>
		</label>
	{/each}
</div>

<style lang="scss">
	.checkbox-list {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		input {
			cursor: pointer;
		}
	}

	label {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		cursor: pointer;
	}
</style>
