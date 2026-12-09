<script lang="ts">
	import { vscode } from '$lib/utils/helpers.browser';
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	// import HoveringDetails from '$lib/components/HoverableDetails.svelte';
	// import ConfigRequired from '$lib/components/ConfigRequired.svelte';

	import Tooltip from '$lib/utils/reactive-tooltip';
	import { anyMissing } from '$lib/utils/helpers.browser';
	import {
		type MessageContainer,
		setContainer,
		autoScrollBottom,
		messageToContainer,
	} from '$lib/utils/message-container';

	let container = $state<MessageContainer>({
		node_modules: [],
		devDependencies: [],
		dependencies: [],
		'Prisma ORM': [],
	});
	setContainer(container);

	type TProps = {
		toggleInstalling: (tf: boolean) => void;
	};
	let { toggleInstalling }: TProps = $props();

	const prismaInitialized = 'Prisma ORM initialized.';
	const LIST_NAMES = ['devDependencies', 'dependencies', 'Prisma ORM', 'node_modules'] as const;
	type ListName = (typeof LIST_NAMES)[number];

	let tooltipTimeout: ReturnType<typeof setTimeout> | null = null;
	let tooltip: Tooltip = new Tooltip();
	let installPackagesEl: HTMLButtonElement;
	let dbParamsMissingEl: HTMLDivElement;
	let dbParamsValidEl: HTMLDivElement;
	let validateDbParamsEl: HTMLDivElement;
	let useOnlyBuiltDependencies = $state(true); // Default: safe for most users

	let verifyDbParamsEl = $state<HTMLButtonElement>();

	let currentTask = $state('currentTask initial text');
	let progressStep = $state(1);
	let progressMsg = $state('progressMsg initial text');
	let progressPercents = $state<number>(0);
	let validationMessage = $state('');
	let statusMessage = $state('Ready to install Prisma');
	let paramsAreValid = $state(false);
	let arrDBParamsStatus: string[] = $state([]);
	let existingDbParts = $state('');
	let isInstalling = $state(false);

	let configRequired = $state(false);
	let isOpen = $state(false);

	let cbGroup: string[] = $state([]);
	// Automatically clean up the state: if Database is unchecked, uncheck Role too
	$effect(() => {
		if (!cbGroup.includes('Database') && cbGroup.includes('Role')) {
			cbGroup = cbGroup.filter((p) => p !== 'Role');
		}
	});

	let isDropDisabled = $derived(cbGroup.length === 0);

	// Track each <details> open state explicitly so "collapse all" / "expand all" stays in sync
	let openStates = $state<Record<ListName, boolean>>({
		devDependencies: container.devDependencies.length > 0,
		dependencies: container.dependencies.length > 0,
		'Prisma ORM': container['Prisma ORM'].length > 0,
		node_modules: container.node_modules.length > 0,
	});

	let allExpanded = $derived(Object.values(openStates).every(Boolean));
	let toggled = $state(0);
	function toggleAllDetails() {
		toggled++;
		const nextOpen = !allExpanded;
		for (const name of LIST_NAMES) {
			openStates[name] = nextOpen;
		}
	}

	type DbEls = Record<string, HTMLInputElement | null>;
	const dbState = $state<{ db: DbParams; els: DbEls }>({
		db: {
			name: 'dbrony',
			owner: 'rony',
			password: 'rony',
			host: 'localhost',
			port: 5432,
			adminName: 'mili',
			adminPwd: 'kiki',
		},
		els: {
			name: null,
			owner: null,
			password: null,
			host: null,
			port: null,
			adminName: null,
			adminPwd: null,
		},
	});
	const inputBoxes = {
		name: ['Database Name', 'text'],
		owner: ['Database Owner', 'text'],
		password: ["Owner's Password", 'password'],
		host: ['Host Name', 'text'],
		port: ['Communication Port', 'number'],
		adminName: ['Database Role (Admin Name)', 'text'],
		adminPwd: ['Database Role Password', 'password'],
	};
	let dbParamsMissing = $derived(anyMissing(dbState.db));
	function markEmptyDbParamFields() {
		// validationMessage = ''
		// dropMessage = ''
		for (const key of Object.keys(dbState.els)) {
			const el = dbState.els[`${key}El`] as HTMLInputElement;
			if (el) {
				if (String(el.value).trim() === '') {
					el.style.backgroundColor = 'rgb(244, 205, 205)';
				} else {
					el.style.backgroundColor = '';
				}
			}
		}
	}

	function emptyField(e: KeyboardEvent) {
		const el = e.target as HTMLInputElement;
		el.style.backgroundColor = el.value === '' ? '#f4cdcd' : '';
	}

	async function handleMouseLeave() {
		// 1. Cancel the pending tooltip show immediately
		if (tooltipTimeout) {
			clearTimeout(tooltipTimeout);
			tooltipTimeout = null;
		}

		// 2. Hide the tooltip
		await tooltip.hide();
	}
	async function showMandatoryEntries(e: MouseEvent) {
		// if (paramsAreValid) return;
		// 1. Clear any existing timeout (prevents rapid hover in/out from stacking timers)
		if (tooltipTimeout) {
			clearTimeout(tooltipTimeout);
		}

		// 2. Set a new timeout for the delay
		tooltipTimeout = setTimeout(async () => {
			// Optional: Double-check that the timeout wasn't somehow cleared
			// right before this executed (good defensive practice)
			if (tooltipTimeout) {
				await showTTMandatory(e);
			}
		}, 400);
	}
	async function showTTMandatory(e: MouseEvent) {
		if (dbParamsMissing) {
			tooltip.show(installPackagesEl, dbParamsMissingEl, -1, 'below', { color: 'tomato' }, validateMsgClosed);

			markEmptyDbParamFields();
			// open db parameters block for user for db admin credentials
			isOpen = true;
		} else if (paramsAreValid) {
			tooltip.show(installPackagesEl, dbParamsValidEl, -1, 'below');
			isOpen = false;
		} else {
			if (!paramsAreValid) {
				tooltip.show(installPackagesEl, validateDbParamsEl, -1, 'below');
				isOpen = true;
			} else {
				isOpen = false;
			}
		}
		// } else if (e.type === 'mouseleave') {
		//   e.preventDefault()
		//   tt.hideTooltip()
		// }
	}

	const db_ = $state<DbParams>({
		name: dbState.db.name,
		owner: dbState.db.owner,
		password: dbState.db.password,
		host: dbState.db.host ?? 'localhost',
		adminName: dbState.db.adminName,
		adminPwd: dbState.db.adminPwd,
		port: dbState.db.port ?? 5432, // JSON.parse abandone the rest if this is a number
	});

	function verifyDbParamsWithPostgres(e: MouseEvent) {
		e.preventDefault();
		const db_: DbParams = {
			name: dbState.db.name,
			owner: dbState.db.owner,
			password: dbState.db.password,
			host: dbState.db.host ?? 'localhost',
			adminName: dbState.db.adminName,
			adminPwd: dbState.db.adminPwd,
			port: dbState.db.port ?? 5432, // JSON.parse abandone the rest if this is a number
		};
		// console.log({
		//   command: 'checkDbParams',
		//   dbParams: $state.snapshot(db_),
		// })
		vscode.postMessage({
			command: 'checkDbParams',
			dbParams: db_,
		});
	}
	function validateMsgClosed() {
		// console.log('[OrmOne] tooltipOnClose CALLED')
		isOpen = false;
	}
	function startPrismaInstall() {
		// if (dbParamsMissing) {
		// 	isOpen = true;
		// 	console.log(`[ormOne] startPrismaInstall dbParams missing`);
		// 	return;
		// }
		isInstalling = true;
		toggleInstalling(isInstalling);
		if (isOpen) {
			isOpen = false;
		}

		progressPercents = 0;
		statusMessage = 'Starting installation...';
		// console.log('[OrmOne] postCommand installPrisma', db_);
		currentTask = 'posting installPrisma to ormOne';
		vscode.postMessage({
			command: 'installPrisma',
			useOnlyBuiltDependencies,
			dbParams: $state.snapshot(db_), // remove deep reactivity from the object
		});
		// vscode.postMessage({ command: 'approveAllBuildPackages' });
	}

	function showValidationMessage() {
		// if (!validationMessage) {
		// 	return;
		// }
		// console.log('[OrmOne] showValidationMessage', validationMessage)
		const el = dbState.els['adminName'] as HTMLInputElement;
		// verifyDbParamsEl as HTMLElement,
		tooltip.show(
			verifyDbParamsEl as HTMLElement,
			validationMessage,
			0,
			'above',
			{
				color: 'navy',
				backgroundColor: 'aliceblue', // '#d79e9e'
			},
			() => {
				if (paramsAreValid) {
					isOpen = false;
				}
			}
		);
	}
	function dropSelected() {
		// TODO how we drop db objects
		// console.log('[OrmOne] dropSelected msg')
		existingDbParts = '';
		paramsAreValid = true;
		// ttValidate.hide()
		// if (dropMessage && deleteSelectedEl) {
		// const tt = new CRTooltip()
		//   tt.showw(deleteSelectedEl, dropMessage, 0, 'left', {
		//     backgroundColor: 'cornsilk',
		//     color: 'navy',
		//   })
		// }
		// let dropSelected: string[] = []
		// function part(cb: string) {
		//   switch (String(cb)) {
		//     case 'Role':
		//       dropSelected.push('role')
		//       break
		//     case 'Database':
		//       dropSelected.push('db')
		//       break
		//   }
		// }
		// for (const cb of selected) {
		//   part(String(cb))
		// }
		// console.log(dropSelected)
		// if (dropSelected.includes('role') && !dropSelected.includes('db')) {
		// const tt = new CRTooltip()
		//   tt.show(
		//     deleteSelectedEl as HTMLButtonElement,
		//     dbDepondOnRoleEl,
		//     3000,
		//     'left',
		//     {
		//       color: 'navy',
		//       backgroundColor: 'cornsilk',
		//     },
		//   )
		//   return
		// }
		// sort ascending so Database wiil come first
		let toDrop = [...cbGroup].sort((a, b) => a.localeCompare(b)).join(',');

		// console.log(
		//   '[OrmOne] postMessage dropDbObjects',
		//   toDrop,
		//   db_,
		//   JSON.stringify(db_),
		// )
		vscode.postMessage({
			command: 'dropDbObjects',
			dropSelected: toDrop,
			dbParams: $state.snapshot(db_), // remove reactivity from the object
		});
	}
	const inputStyle = `
    display: block;
    width: 18rem;
    height: 1.5rem !important;
    margin: 4px 1rem 2px 0;
    padding: 6px 0.5rem 8px 1rem;
    border-radius: 3px;
		border: 1px solid lightgray;
    outline: none;
    `;
	// const tasks = [
	// 	'Installing packages',
	// 	'reconfiguring',
	// 	'validating Prisma schema',
	// 	'validation DATABASE_URL',
	// 	'opening schema in Editor',
	// 	'opening DATABASE_URL in Editor',
	// 	'parsing schema.prisma',
	// 	'Initiating Prism ORM',
	// 	'migrating Models',
	// 	'creating Role',
	// 	'creating database',
	// ];
	// const pmsg = ['several', 'words as', 'samples', 'to present', 'progress0', 'messages'];
	// progressMsg = 'Keep it constant';
	// let ix = 0;
	// let msgIx = 0;

	// NOTE animation visual test
	// async function installing() {
	// progressPercents = 0;
	// ix = 0;
	// msgIx = 0;
	// isInstalling = !isInstalling;
	// currentTask = tasks[ix++];

	// while (isInstalling && progressPercents && progressPercents < 100) {
	// 	progressPercents++;

	// 	if (progressPercents % 10 === 0 && ix < tasks.length) {
	// 		currentTask = tasks[ix++];
	// 	}

	// 	if (progressPercents % 3 === 0) {
	// 		progressMsg = pmsg[msgIx++ % pmsg.length];
	// 	}

	// 	await sleep(100);
	// }
	// }
	// ----------------- test isInstalling end---------------------
	onMount(() => {
		vscode.postMessage({
			command: 'checkOnPendingFile',
		});

		const handler = (event: MessageEvent) => {
			const msg = event.data;
			switch (msg.command) {
				case 'installStart':
					//// console.log('[OrmOne] got message prismaInistallStart')
					currentTask = 'installing PNPM packages...';
					break;

				case 'prismaInstallStatus':
					const result = msg.payload as { stderr: string; error: string; stdout: string };
					tooltip.show(verifyDbParamsEl as HTMLButtonElement, result.stderr || result.stdout, 0, 'below', {
						color: 'darkred',
						backgroundColor: '#fff0f0',
						border: '1px solid crimson',
					});
					break;

				case 'prismaInstallSuccess':
					// wait for msg.payload that starts with 'Prisma initialized.'
					isInstalling = false;
					progressPercents = 100;
					statusMessage = msg.payload;
					progressMsg = '';
					currentTask = msg.payload;
					break;

				case 'pending-found':
					currentTask = msg.command;
					progressMsg = msg.progress;
					break;

				case 'openFilesInEditor':
					currentTask = msg.payload;
					break;

				case 'Category':
					currentTask = msg.payload;
					progressStep = 100 / msg.numberOfPackages;
					progressPercents = 0;
					break;

				case 'progress':
					// we render all messages into a <div container to examine possible classification
					// prismaProgressMsgEl.innerText += '\n' + msg.rawline;
					progressMsg = msg.payload;
					if (progressPercents + progressStep <= 100) progressPercents += progressStep;
					// messageToContainer
					break;

				case 'prismaInit':
					currentTask = msg.payload;
					progressPercents = 0;
					break;

				case 'prismaMigrate':
				case 'prismaGenerate':
					currentTask = msg.command;
					progressMsg = msg.payload;
					break;

				case 'prismaInstallError':
					isInstalling = false;
					statusMessage = msg.payload + ' - ' + msg.error;
					tooltip.show({ x: 100, y: 100 }, msg.payload, 0, 'right', { color: 'crimson', backgroundColor: '#ebc7c7' });
					break;

				case 'dbParamsStatus':
					validationMessage = msg.payload;
					paramsAreValid = validationMessage.includes('Params are Valid');
					// console.log('[OrmOne] paramsAreValid', paramsAreValid)
					arrDBParamsStatus = validationMessage.split('\n').filter(Boolean);
					// console.log('[OrmOne] paramsAreValid', arrDBParamsStatus)

					existingDbParts = arrDBParamsStatus
						.map((line) => (line.includes('Role') ? 'Role' : line.includes('Database') ? 'Database' : ''))
						.filter(Boolean)
						.join(', ');

					// console.log('[OrmOne] arrDBParamsStatus', arrDBParamsStatus)
					showValidationMessage();
					// console.log('[OrmOne] endsWith', msg.dbParamsStatus)
					break;

				case 'deleteDbObjectssResult':
					tooltip.show(
						verifyDbParamsEl as HTMLElement,
						msg.payload,
						0,
						'above',
						{
							color: 'navy',
							backgroundColor: 'aliceblue',
						},
						() => {
							if (msg.payload.includes('Successfully')) {
								isOpen = false;
							}
						}
					);
					break;

				default:
					break;
			}
		};
		window.addEventListener('message', handler);

		// Return cleanup function run on destroy
		return () => {
			window.removeEventListener('message', handler);
		};
	});

	let renderContainer = $derived(container['node_modules'].length > 0);
	// function closeTheApp() {
	// 	//// console.log(
	// 	//   '[OrmOne] closetheApp',
	// 	//   vscode ? 'vscode is defined' : 'vscode is undefined',
	// 	// )
	// 	vscode.postMessage({
	// 		command: 'close',
	// 		payload: 'close the extension',
	// 	});
	// }
	function testIsInstalling() {
		isInstalling = !isInstalling;
		toggleInstalling(isInstalling);
	}
</script>

{#if isInstalling || progressPercents}
	<div class="message-container">
		<p style="padding:0;margin:0;grid-column:span 3;">
			{progressPercents}% — {statusMessage}
			<progress value={progressPercents} max="100" style="width: 100%;"></progress>
		</p>
		{#key currentTask}
			<div class="current-task">
				<span class:green-spinner={!currentTask.includes(prismaInitialized)}></span>
				<p style="display:inline-block;" transition:fade={{ duration: 250 }}>
					<span style="color:var(--green-type)">{currentTask} {progressMsg}</span>
				</p>
			</div>
		{/key}
	</div>
{/if}
<!-- <pre style="z-index:200;border:2px solid yellow;">
DB params from input boxes
{JSON.stringify(db_, null, 2)}
</pre> -->
<div class="db-params-block">
	<details bind:open={isOpen} class:hidden={isInstalling} style="z-index:2;cursor:pointer;">
		<summary class="summary">Parameters for Creating Database </summary>
		<div
			class="db-params-wrapper"
			style="border: 1px solid gray;width:19.4rem;padding:1rem 0.5rem;
			border-radius: 6px;margin-top:0.1rem;
			color: var(--candidate-color);
			background-color: var(--candidate-bg-color);"
		>
			{#each Object.entries(inputBoxes) as [k, v] (k)}
				<label>
					{v[0]}
					<input
						type={v[1]}
						bind:value={dbState.db[k]}
						bind:this={dbState.els[`${k}El`]}
						onblur={markEmptyDbParamFields}
						onkeyup={emptyField}
						style={inputStyle}
					/>
				</label>
			{/each}
			<div class="button-wrapper">
				{#if existingDbParts && !paramsAreValid}
					{@render shouldDeleteDbObjects()}
				{/if}
				<button
					bind:this={verifyDbParamsEl}
					onclick={verifyDbParamsWithPostgres}
					style="position:relative;margin:5px 0 0 0;width:98%;padding:6px 0.5rem;text-align:center;color:sienna;cursor:pointer;"
				>
					Verify Params with Postgres
				</button>
			</div>
		</div>
	</details>
</div>

<button
	class="button-install"
	class:hidden={isInstalling}
	bind:this={installPackagesEl}
	onclick={startPrismaInstall}
	onmouseenter={showMandatoryEntries}
	onmouseleave={handleMouseLeave}
	disabled={dbParamsMissing || isInstalling}
>
	<span class:spinner={isInstalling}></span>
	Install Packages
</button>

{#snippet detailsSummary(listName: ListName)}
	<details bind:open={openStates[listName]} style="z-index:2; cursor:pointer;">
		<summary class="summary">{listName}</summary>
		<!-- Pass the array length to the action to trigger 'update' on every change -->
		<div
			class="details-wrapper"
			use:autoScrollBottom={container[listName].length}
			role="dialog"
			aria-label="installed npm packages"
		>
			{#each container[listName] as [text, id] (id)}
				<p>{text}</p>
			{/each}
		</div>
	</details>
{/snippet}

<div class="containers-grid" class:hidden={!isInstalling}>
	<div class="toggle-row">
		<button type="button" class="toggle-details" onclick={toggleAllDetails}>
			{allExpanded ? 'collapse all' : 'expand all'}
		</button>
	</div>
	{#if renderContainer}
		{@render detailsSummary('devDependencies')}
		{@render detailsSummary('dependencies')}
		{@render detailsSummary('Prisma ORM')}
		{@render detailsSummary('node_modules')}
	{/if}
</div>

{#snippet shouldDeleteDbObjects()}
	<div class="button-wrapper">
		<div class="db-params-status">
			<div class="db-objects-list">
				{#each arrDBParamsStatus as line, i (`${i}-${line}`)}
					{@const part = line.split(/\s+/)[0].trim() || ''}
					{#if line.includes('exists')}
						<label class="db-object-row" for={part}>
							<input
								id={part}
								type="checkbox"
								value={part}
								name="cbGroup"
								disabled={part === 'Role' && !cbGroup.includes('Database')}
								bind:group={cbGroup}
							/>
							<span class="db-object-text">{line}</span>
						</label>
					{/if}
				{/each}
			</div>
			<button class="drop-db-objects" onclick={dropSelected} disabled={isDropDisabled}> drop selected </button>
		</div>
	</div>
{/snippet}

<!-- Tooltip -->
<div class="hidden">
	<div
		class="dbparams-incomplete"
		bind:this={dbParamsMissingEl}
		style="opacity:0; pointer-events:none; position:absolute;"
	>
		<p>Without Credentials for Managing DB</p>
		<p>Role and DB cannot be created and</p>
		<p>Prisma ORM will be left inoperational</p>
	</div>
	<!-- <div class="cannot-remove-role" bind:this={dbDepondOnRoleEl} style="opacity:0;">
			<p>Database is owned by this role</p>
			<p>so role cannot be removed</p>
			<p>before all its objects are</p>
		</div> -->
	<div class="mandatory-entries" bind:this={validateDbParamsEl} style="opacity:0;">
		<p>All DB Params are specified</p>
		<p>Click 'Verify Params with Postgres'</p>
		<p>to see if that can be done and if not</p>
		<p>modify some Params and repeat</p>
	</div>
	<div class="dbparams-are-valid" bind:this={dbParamsValidEl} style="opacity:0;">
		<p>All DB Params are valid</p>
		<p>You can start installtion'</p>
	</div>
</div>

<!-- <div class="test-buttons-row">
	<button onclick={testIsInstalling}>toggle isInstalling</button>
	<button onclick={() => (paramsAreValid = !paramsAreValid)}>toggle paramsAreValid</button>
	<button onclick={() => (configRequired = !configRequired)}>toggle config required</button>
</div> -->

<style lang="scss">
	.mandatory-entries,
	.dbparams-are-valid,
	.dbparams-incomplete,
	.cannot-remove-role {
		position: absolute;
		top: 0;
		left: 0;
		pointer-events: none; // <-- Prevents invisible tooltip templates from stealing clicks!
		@include container(
			$caption: 'Verify DB Parameters',
			$color: var(--candidate-color),
			$background-color: var(--candidate-bg-color)
		);
		height: auto;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-color);
		padding: 0.5rem 1rem;
		border: 1px solid var(--border-color);
		border-radius: 6px;
		font-size: 13px;
		z-index: 4;
		p {
			color: inherit;
			background-color: inherit;
			padding: 3px 0;
			margin: 0;
		}
	}
	.dbparams-are-valid {
		@include container($caption: 'Start Installation', $caption-color: forestgreen);
	}
	.dbparams-incomplete {
		@include container($caption: 'DB Credentials Incomplete', $caption-color: tomato);
	}
	.cannot-remove-role {
		@include container($caption: 'Not Allowed', $caption-color: tomato, $caption-background-color: cornsilk);
	}
	button.drop-db-objects {
		display: flex;
		justify-content: end;
		margin-right: 1rem;
		outline: none;
		border: 1px solid gray;
		border-radius: 5px;
		font-weight: 400;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-color);
		width: max-content;
		padding: 2px 1rem 2px 1rem;
		cursor: pointer;
		&:focus {
			color: var(--candidate-color-focus);
			background-color: var(--candidate-bg-color-focus);
		}
	}
	/* currentTask,  */
	.message-container {
		position: absolute;
		top: -4rem;
		left: 0.5rem;
		.current-task {
			margin-top: 0.5rem;
		}
	}
	.containers-grid {
		// position:relative;
		display: grid;
		grid-template-columns: 24rem 24rem;
		gap: 1rem;
		margin-top: 6rem;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-color);
		// width: 30rem;

		.toggle-row {
			grid-column: 1 / -1;
			display: flex;
			height: 1rem;
			justify-content: flex-end;
			padding-right: 10px;
			color: inherit;
			background-color: inherit;
		}

		details {
			color: inherit;
			background-color: inherit;
			width: inherit;

			summary {
				font-size: 15px;
				color: inherit;
				background-color: inherit;
				border: 1px solid skyblue;
				border-radius: 5px;
				padding: 1px 1.5rem;
				width: inherit;
			}
			.details-wrapper {
				margin: 2px 0 1rem 0;
				padding: 2px 1rem;
				border: 1px solid lightgray;
				border-radius: 4px;
				color: inherit;
				background-color: inherit;
				height: clamp(3rem, 5rem, 8rem);
				overflow-y: auto;
				width: inherit;

				/* 1. Firefox support */
				scrollbar-width: thin;
				scrollbar-color: var(--candidate-color) var(--candidate-bg-color);

				/* 2. Chrome, Edge, Safari (WebKit) support */
				&::-webkit-scrollbar {
					width: 8px;
				}

				&::-webkit-scrollbar-track {
					background: var(--candidate-bg-color);
					border-radius: 4px;
				}

				&::-webkit-scrollbar-thumb {
					background-color: var(--candidate-color);
					border-radius: 4px;
					border: 2px solid var(--candidate-bg-color);
				}
				p {
					color: inherit;
					background-color: inherit;
					padding: 0;
					margin: 0;
				}
			}
		}
		details.hidden {
			display: none;
		}
		.toggle-details {
			background: transparent;
			border: none;
			color: inherit;
			font-size: 0.875rem;
			padding: 0;
			cursor: pointer;

			&:hover {
				text-decoration: var(--candidate-color);
			}
		}

		div:not(.toggle-row) {
			position: relative;
			color: inherit;
			background-color: inherit;
		}
	}

	/* ------------- OrmOne.svelte CSS */
	.db-params-block {
		position: absolute;
		top: 1rem;
		left: 0.5rem;
		display: grid;
		grid-template-columns: 26rem 14rem 5rem;
		grid-auto-rows: 2rem;
		align-items: self-start;
		background-color: transparent;
		padding: 0;
		gap: 1rem;
	}
	.button-install {
		position: absolute;
		top: 1rem;
		left: 24rem;
		display: inline-block;
		outline: none;
		margin-left: 2rem;
		border: 1px solid gray;
		border-radius: 5px;
		padding: 3px 1rem;
		font-size: 14px !important;
		text-align: center;
		font-weight: 400;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-color);
		cursor: pointer;
		outline: 1px solid transparent;
		&:hover {
			padding: 3px 1rem;
			outline: var(--candidate-color) solid 1px;
		}
		&:disabled {
		}
	}

	.button-close {
		display: inline-block;
		outline: none;
		border: 1px solid gray;
		padding: 3px 1rem;
		border-radius: 5px;
		font-weight: 400;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-color);
		cursor: pointer;
	}

	// .test-buttons-row {
	// 	position: absolute;
	// 	top: 80vh;
	// 	left: 5rem;
	// }
	.db-params-wrapper {
		position: absolute;
		top: 1rem;
		left: 0;
		@include container($caption: 'Database Parameters');
		margin: 0;
		padding: 1rem;
		label {
			width: 10rem;
			padding: 0;
			margin: 4px 1rem 8px 0 !important;
			color: var(--candidate-color);
			&:first-child {
				margin-left: 1rem !important;
			}
		}

		input[type='text'],
		input[type='number'] {
			display: block;
			width: 18rem;
			height: 2rem !important;
			font-size: 15px;
			margin: 8px 0 10px 0;
			padding: 6px 1rem 8px 1rem;
			border-radius: 4px;
			outline: none;
		}
	}

	.summary {
		/* position relative for list if db objects to delete  */
		// position: relative;
		/* list-style: none; */
		width: 19.5rem;
		border: 1px solid gray;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-color);
		border-radius: 6px;
		height: 1.6rem;
		padding-left: 0.5rem;
		line-height: 1.5rem;
		cursor: pointer;
		z-index: 1;
	}
	.details {
		position: relative;
		z-index: 1;
		border: 1px solid gray;
		width: 19rem;
		font-size: 13px;
		font-weight: 400;
		border-radius: 6px;
		padding: 0 0.5rem;
		overflow: hidden;
		transition: all 0.2s ease;
	}

	.button-wrapper {
		position: relative;
		.db-params-status {
			position: absolute;
			top: -5rem;
			left: 0;
			color: var(--candidate-color);
			background-color: var(--candidate-bg-color);
			display: flex;
			flex-direction: column;
			justify-content: flex-start;
			border: 1px solid gray;
			border-radius: 3px;
			padding: 0.5rem 0;
			width: 99%;
			cursor: pointer;
			z-index: 3;

			.db-objects-list {
				z-index: 3;
				display: flex;
				flex-direction: column;
				gap: 0.4rem;
				padding-left: 1rem; // Single indent for every row
				padding-right: 0.75rem;

				.db-object-row {
					display: flex;
					align-items: center;
					gap: 8px;
					margin: 0 !important;
					padding: 0 !important;
					width: 18rem;
					font-size: 14px;
					cursor: pointer;

					input[type='checkbox'] {
						flex: 0 0 14px;
						width: 14px;
						height: 14px;
						margin: 0 !important;
						padding: 0 !important;
					}

					.db-object-text {
						margin: 0 !important;
						padding: 0 !important;
						color: var(--candidate-color);
					}
				}
			}

			button.drop-db-objects {
				align-self: flex-end;
				margin-top: 0.5rem;
				margin-right: 1rem;
				outline: none;
				border: 1px solid gray;
				border-radius: 5px;
				font-weight: 400;
				color: var(--candidate-color);
				background-color: var(--candidate-bg-color);
				width: max-content;
				padding: 2px 1rem;
				cursor: pointer;

				&:disabled {
					color: gray;
					cursor: not-allowed;
					opacity: 0.65;
				}

				&:focus {
					color: var(--candidate-color-focus);
					background-color: var(--candidate-bg-color-focus);
				}
			}
		}
	}

	.hidden {
		display: none;
	}
</style>
