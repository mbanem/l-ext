<script lang="ts">
	// import { tick } from 'svelte';
	// import {SvelteSet}from 'svelte/reactivity'
	import { autoScrollBottom } from '$lib/utils/client-helpers.js';
	type TCallbackFunc = () => void; // Placeholder if not imported

	type RoleItem = {
		id: number;
		name: string;
		checked: boolean;
	};

	type TProps = {
		schemaRoles?: string[];
		selectedRoles?: string[];
		toggleRoles?: TCallbackFunc;
	};

	let CB = $state<string[]>([]);

	// 1. Set defaults directly in $props. Do not overwrite props later.
	let { schemaRoles = $bindable(['ADMIN']), selectedRoles = $bindable([]), toggleRoles }: TProps = $props();

	let roleContainerEl: HTMLDivElement;
	let initialization = $state(true);
	let rowAdded = $state(false);
	const moreRoles = $state<string[]>(['User', 'ADMIN', 'MODERATOR', 'VISITOR', 'CFO', 'CEO', 'Manager', 'Security']);

	function cap(str: string) {
		if (str.length < 4) {
			return str.toUpperCase();
		}
		return capitalize(str);
	}
	// 2. Derived list of all unique roles (case-insensitive)
	const roles = $derived.by(() => {
		const schemas = new Set(schemaRoles.map((role) => role.toLowerCase()));
		const newRoles = moreRoles.filter((role) => !schemas.has(role.toLowerCase()));

		return [...schemas, ...newRoles].map((item) => cap(item));
	});
	let nextId = 1;
	// let values = $state<string[]>([]);
	// 3. roleItems is the single source of truth for the UI state
	let roleItems = $state<RoleItem[]>([]);

	function setFocusOnNewRole() {
		const els = roleContainerEl.querySelectorAll<HTMLInputElement>('input[type="text"]');
		const el = els[els.length - 1]; // or Array.from(els).at(-1)
		if (!el) return;
		// el.focus();
		el.select();
	}
	// 4. Sync new roles from `roles` into `roleItems` without losing existing UI state (like `checked` or edited names)
	$effect(() => {
		const existingNames = new Set(roleItems.map((r) => r.name.toLowerCase()));
		for (const roleName of roles) {
			if (!existingNames.has(roleName.toLowerCase()) && (rowAdded || initialization)) {
				const lastId = nextId++;
				roleItems.push({
					id: lastId,
					name: roleName,
					checked: selectedRoles.some((sr) => sr.toLowerCase() === roleName.toLowerCase()),
				});
				rowAdded = false;
			}
		}
		initialization = false;
	});

	// 5. Automatically sync `roleItems` checked state back to the bindable `selectedRoles` prop
	$effect(() => {
		selectedRoles = roleItems.filter((r) => r.checked).map((r) => r.name);
	});

	export function capitalize(str: string): string {
		return str.toLowerCase().replace(/(^|\s)\p{L}/gu, (char) => char.toUpperCase());
	}

	export function toggleUpperLower(str: string): string {
		return str === str.toUpperCase() ? cap(str) : str.toUpperCase();
	}

	function toggleCase(e: MouseEvent) {
		const el = e.target as HTMLInputElement;
		const value = el.value.trim();
		if (!value) return;
		if (value.toLowerCase() === 'new role') {
			el.select();
			return;
		}
		el.value = toggleUpperLower(el.value);
	}

	// 6. Check for duplicates against the live UI state, excluding the item currently being edited
	function isDuplicate(roleName: string, excludeId?: number): boolean {
		const lower = roleName.toLowerCase();
		for (const role of roleItems) {
			if (role.id !== excludeId && role.name.toLowerCase() === lower) {
				return true;
			}
		}
		return false;
	}
	function isTextSelected(e: MouseEvent) {
		const el = e.target as HTMLInputElement;
		const hasSelection = el.selectionStart !== el.selectionEnd;

		if (hasSelection) {
			e.preventDefault();
			// return;
		}
		toggleCase(e);
	}
	function handleBlur(e: FocusEvent, item: RoleItem) {
		const el = e.target as HTMLInputElement;
		const newName = el.value.trim(); // Use .value, not .innerText

		const cb = el.previousElementSibling as HTMLInputElement;
		if (!newName) {
			console.log('onblur no name');
			// Optional: handle empty names (e.g., revert or delete)
			cb.disabled = true;
			cb.checked = false;
			cb.style.cursor = 'not-allowed';
			return;
		}
		cb.disabled = false;
		cb.style.cursor = 'default';

		if (isDuplicate(newName, item.id)) {
			console.log('onblur duplicate');
			// Revert to the last valid name and refocus
			el.value = item.name;
			return;
		}
		console.log('onblur OK item?', item);
		item.name = cap(newName);
	}

	// 7. Simply push to moreRoles. The $effect will automatically detect the new role and add it to roleItems.
	function addRole() {
		rowAdded = true;
		const newRoleName = '';
		if (!isDuplicate(newRoleName)) {
			moreRoles.push(newRoleName);
			setTimeout(() => {
				setFocusOnNewRole();
			}, 200);
		}
	}
</script>

<div class="main">
	<p>
		The page received Application Roles from schema.prisma and expanded it with several others. You should define the
		roles you want to assign to users of this application to establish better access control to its resources.
	</p>
</div>
<div class="wrapper" use:autoScrollBottom={roleItems.length}>
	<div class="roles" bind:this={roleContainerEl}>
		{#each roleItems as item (item.id)}
			<div class="row">
				<input type="checkbox" checked={item.checked} class:not-allowed={!item.name} disabled={!item.name} />
				<input
					id="item.id"
					type="text"
					value={item.name}
					onmousedown={isTextSelected}
					onblur={(e) => handleBlur(e, item)}
				/>
			</div>
		{/each}
	</div>

	<div class="role-info">
		<div class="uppercase-capitalize">
			Select what roles to include in the application. The names could turn all uppercase or be capitalized by clicking
			them. <br />
			The schema.prisma roles are selected by default.
		</div>
		<div class="buttons-row">
			<button onclick={addRole}>add role</button>
			<button onclick={toggleRoles} class="done-button">done</button>
		</div>
	</div>
	<!-- <div class="done-row"><button onclick={toggleRoles} class="done-button">done</button></div> -->
</div>

<style lang="scss">
	.uppercase-capitalize {
		position: fixed;
		width: 11.9rem !important;
		padding-left: 1rem;
	}
	.main {
		position: relative;
		// width: max-content;
		margin: 0 auto;
		margin-top: 1rem;
		width: 26rem;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-color);
		padding: 0.5rem 1rem;
		border: 1px solid lightgray;
		border-radius: 8px;
		// padding: 0.5rem 1rem;
		p {
			text-align: justify;
			width: 100%; //calc(100% + 3rem);
			// padding: 0.5rem 1rem;
		}
	}
	.wrapper {
		margin: 1rem auto;
		display: grid;
		grid-template-columns: 12.5rem 14rem;
		border: 1px solid gray;
		border-radius: 6px;
		width: fit-content;
		font-size: 16px;
		padding: 0.5rem;
		gap: 0.5rem;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-color);

		height: 16rem;
		max-height: 16rem;
		overflow-y: auto;

		.header {
			position: absolute;
			top: -5rem;
			left: 0; //-2.5rem;
			text-align: justify;
			width: 100%; //calc(100% + 3rem);
			border: 1px solid lightgray;
			border-radius: 8px;
			padding: 0.5rem 0;
			z-index: 10;
		}
	}
	.roles {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		// overflow-y: auto;

		.row {
			display: flex;
			align-items: center;
			gap: 0.35rem;
			height: 1.4rem;

			input[type='text'] {
				display: inline-block;
				width: 10.5rem;
				min-height: 1.25rem;
				padding: 0.1rem 0.5rem;
				line-height: 1.1rem;
				font-size: 15px;
				color: navy;
				border: 1px solid lightgray;
				border-radius: 4px;
				white-space: nowrap;
				overflow: hidden;
			}
		}
	}
	// .done-row {
	// 	grid-column: span 2;
	// 	text-align: center;
	// }
	.role-info {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 0.25rem 0.5rem;
		font-size: 16px;
		color: var(--candidate-color);
		line-height: 1.3rem;
		text-align: justify;

		p {
			margin: 0;
			padding: 0 0.43rem;
		}

		button {
			align-self: flex-end;
			margin-top: 1rem;
			white-space: nowrap;
			cursor: pointer;
			padding: 2px 1rem;
		}
	}
	.page-info {
		margin: 0 auto;
	}
	.done-button {
		padding: 2px 1rem;
		cursor: pointer;
	}
	.not-allowed {
		cursor: not-allowed;
	}
	.buttons-row {
		display: flex;
		justify-content: flex-end;
		gap: 10px;
		margin-top: auto;
		align-items: center;
	}
</style>
