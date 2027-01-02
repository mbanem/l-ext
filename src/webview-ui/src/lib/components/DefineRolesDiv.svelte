<script lang="ts">
	const log = console.log;
	let roles_ = ['User', 'Customer', 'Manager', 'CEO'];
	let roles = new Set(['User', 'ADMIN', 'MODERATOR', 'VISITOR', ...roles_]);
	export function capitalize(str: string): string {
		return str.toLowerCase().replace(/(^|\s)\p{L}/gu, (char) => char.toUpperCase());
	}
	export function toggleUpperLower(str: string): string {
		return str === str.toUpperCase() ? capitalize(str) : str.toUpperCase();
	}
	function cap(e: MouseEvent) {
		log('cap entry point');
		const el = e.target as HTMLDivElement;
		el.innerText = toggleUpperLower(el.innerText);
		// e.target.innerText = capitalize(e.target.innerText)
	}
	log(roles);
	log(toggleUpperLower('élève and über'));
</script>

<div class="wrapper">
	{#each roles as role}
		<div class="row">
			<input type="checkbox" value={role} />
			<div onclick={cap} class="role-name" contenteditable="true">{role}</div>
		</div>
	{/each}
</div>

<style lang="scss">
	.wrapper {
		border: 1px solid gray;
		border-radius: 6px;
		width: max-content;
		padding: 0.5rem 10px 0.5rem 5px;
		.row {
			display: flex;
			padding: 0;
			margin: 0;
			height: 1.3rem;
			align-items: center;
			.role-name {
				display: inline-block;
				width: 6rem;
				padding: 0;
				margin: 0;
			}
			p {
				padding: 0;
				margin: 0;
			}
		}
	}
</style>
