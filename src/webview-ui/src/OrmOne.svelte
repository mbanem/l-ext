<script lang="ts">
	import { vscode } from '$lib/utils/helpers.browser';
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	// import HoveringDetails from '$lib/components/HoverableDetails.svelte';
	import ConfigRequired from '$lib/components/ConfigRequired.svelte';
	import Tooltip from '$lib/utils/reactive-tooltip';
	import { anyMissing, sleep, sixHash } from '$lib/utils/helpers.browser';

	// used everywhere but first hide() if visible then show with new argumrnte
	let tooltip: Tooltip = new Tooltip();
	let dbParamsMissingEl: HTMLDivElement;
	let dbParamsValidEl: HTMLDivElement;
	let validateDbParamsEl: HTMLDivElement;
	// let dbDepondOnRoleEl: HTMLDivElement;
	let installPackagesEl: HTMLButtonElement;
	// let rawLineEl: HTMLElement;
	// let deleteSelectedEl: HTMLButtonElement
	let cbGroup: string[] = $state([]);
	let verifyDbParamsEl = $state<HTMLButtonElement>();
	let validationMessage = $state('');
	let existingDbParts = $state('');
	let paramsAreValid = $state(false);
	// let dropMessage = $state('')
	let currentTask = $state('');
	let progressMsg = $state('');
	// const prismaInitialized = 'Prisma ORM initialized.';
	let arrDBParamsStatus: string[] = $state([]);
	// Vite will bundle/copy this asset automatically at build time

	const RX = /^Progress:|\.\.\.\/node_modules\/|dependencies:|devDependencies:|\+ /;
	// let currentDetailsEl: HTMLDetailsElement | undefined = $state()
	let rlCounter = $state(0);
	// let rawLinesEl: HTMLDetailsElement
	// let depEl: HTMLDetailsElement
	// let devDepEl: HTMLDetailsElement
	// let follow = $state('') // dependencies | devDependencies
	let useOnlyBuiltDependencies = $state(true); // Default: safe for most users
	// let approvalPackages = $state<string[]>([]);
	let progressPercents = $state<number | null>(0);
	let statusMessage = $state('Ready to install Prisma');
	let isInstalling = $state(false);
	let isOpen = $state(false);
	let logs: { type: 'stdout' | 'stderr'; text: string }[] = $state([]);
	// let progressLineEl: HTMLParagraphElement
	// let nodeModulesEl: HTMLDetailsElement
	// let checkThisEl: HTMLDetailsElement
	// let otherLinesEl: HTMLDetailsElement
	// let dbParamsBlockEl: HTMLDivElement

	let progressCollector = $state<Record<string, string[]>>({});
	// let continueButton: HTMLButtonElement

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
	let configRequired = $state(false);
	// Calls the predicate function. Svelte tracks all properties read inside anyMissing!
	let dbParamsMissing = $derived(anyMissing(dbState.db));

	// let pEl: HTMLParagraphElement
	// begin of parsing progress rawLine for kind ot output
	// what does this page do handler
	type TProps = {
		pageInfo: TCallbackFunc;
	};
	let { pageInfo = $bindable() }: TProps = $props();
	let isActive = $state(false);

	function handlePageInfo() {
		isActive = isActive ? false : true;
	}
	pageInfo = handlePageInfo as TCallbackFunc;
	// end of what does this page do handler

	// const inputStyle = `
	//   display: block;
	//   width: 18rem;
	//   height: 1.5rem !important;
	//   margin: 8px 1rem 10px 0;
	//   padding: 6px 0.5rem 8px 1rem;
	//   border-radius: 4px;
	//   outline: none;
	//   `;
	const db_ = $state<DbParams>({
		name: dbState.db.name,
		owner: dbState.db.owner,
		password: dbState.db.password,
		host: dbState.db.host ?? 'localhost',
		adminName: dbState.db.adminName,
		adminPwd: dbState.db.adminPwd,
		port: dbState.db.port ?? 5432, // JSON.parse abandone the rest if this is a number
	});
	function startPrismaInstall() {
		if (dbParamsMissing) {
			isOpen = true;
			console.log(`[ormOne] startPrismaInstall dbParams missing`);
			return;
		}
		isInstalling = true;
		if (isOpen) {
			isOpen = false;
		}

		progressPercents = 0;
		logs = [];
		statusMessage = 'Starting installation...';
		console.log('[OrmOne] postCommand installPrisma', db_);
		vscode.postMessage({
			command: 'installPrisma',
			useOnlyBuiltDependencies,
			dbParams: JSON.stringify(db_),
		});
		vscode.postMessage({ command: 'approveAllBuildPackages' });
	}

	// function approvePackage(e: MouseEvent, pkg: string) {
	// 	let button = e.target as HTMLButtonElement;
	// 	button.disabled = true;
	// 	button.style.cursor = 'not-allowed';
	// 	vscode.postMessage({ command: 'approveBuildPackage', package: pkg });
	// }

	// function approveAll() {
	// 	const container = document.querySelector('.approval-section') as HTMLDivElement;

	// 	if (container) {
	// 		// 1. Get the buttons directly with the correct TypeScript type
	// 		const buttons = container.getElementsByTagName('button');

	// 		// 2. Loop through the collection using Array.from()
	// 		Array.from(buttons).forEach((button) => {
	// 			button.disabled = true;
	// 			button.style.cursor = 'not-allowed';
	// 		});
	// 	}
	// 	vscode.postMessage({ command: 'approveAllBuildPackages' });
	// }
	function showValidationMessage() {
		if (!validationMessage) {
			return;
		}
		// console.log('[OrmOne] showValidationMessage', validationMessage)
		tooltip.show(verifyDbParamsEl as HTMLElement, validationMessage, 0, 'above', {
			color: 'navy',
			backgroundColor: 'aliceblue',
		});
	}
	function verifyDbParamsWithPostgres() {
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
		//   dbParams: JSON.stringify(db_),
		// })
		vscode.postMessage({
			command: 'checkDbParams',
			dbParams: JSON.stringify(db_),
		});
	}
	// function appendLine(el: HTMLDetailsElement, line: string) {
	//   if (currentDetailsEl) {
	//     currentDetailsEl.open = false
	//   }
	//   el.open = true
	//   // if (rawLinesEl.open) {
	//   //   rawLinesEl.open = false
	//   // }
	//   const pel = document.createElement('p')
	//   el.appendChild(pel)
	//   Object.assign(pel.style, { padding: 0, margin: 0 })
	//   pel.textContent = line
	// }

	function closeTheApp() {
		vscode.postMessage({
			command: 'close',
			payload: 'close the extension',
		});
	}
	// db params is open (isOpen is true)  and delete objects tooltip with close button
	// is shown, so when user close tooltip we collapse db params (isOpen set to false)

	function validateMsgClosed() {
		console.log('[OrmOne] tooltipOnClose CALLED');
		// isOpen = false
	}
	// let dbStatusMsg = $state('')
	onMount(() => {
		//// console.log('[OrmOne] to ormOne checkOnPendingFile')
		vscode.postMessage({
			command: 'checkOnPendingFile',
		});

		const handler = (event: MessageEvent) => {
			const msg = event.data;
			switch (msg.command) {
				case 'prismaInstallStart':
					//// console.log('[OrmOne] got message prismaInistallStart')
					currentTask = 'installing PNPM packages...';
					break;

				case 'prismaInstallStatus':
					const result = msg.result as { stderr: string; error: string; stdout: string };
					tooltip.show(verifyDbParamsEl as HTMLButtonElement, result.stderr || result.stdout, 0, 'below', {
						color: 'darkred',
						backgroundColor: '#fff0f0',
						border: '1px solid crimson',
					});
					break;
				case 'pending-found-editor-loaded=schema-env':
					configRequired = true;
					break;

				case 'dbParamsStatus':
					validationMessage = msg.dbParamsStatus;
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

				case 'deleteDbObjectsResult':
					const success = msg.message.startsWith('Successfully');
					tooltip.show(
						verifyDbParamsEl as HTMLButtonElement,
						msg.message,
						0,
						'below',
						success
							? {}
							: {
									color: 'darkred',
									backgroundColor: '#fff0f0',
									border: '1px solid crimson',
								}
					);
					break;

				case 'prismaPartOneDone':
					console.log('[OrmOne] got message', msg.command, msg.payloads);
					//// console.log('[OrmOne] postMessage prismaPartTwo')
					// vscode.postMessage({
					//   command: 'prismaPartTwo',
					//   payload: 'sent from OrmOne after receviing prismaPartOneDone',
					// })
					break;
				case 'prismaProgress':
					// Ensure we fallback gracefully if percent is missing
					progressPercents = typeof msg.percent === 'number' ? Math.round(msg.percent) : null;
					statusMessage = msg.message || 'Installing packages...';
					if (msg.rawLine) {
						const rl = msg.rawLine;
						// rawLineEl.innerHTML +=`${rl}
						// `;
						// pEl = document.createElement('p')
						// rawLinesEl.appendChild(pEl)
						// if (rl.includes('[WARN] Issues with peer dependencies found.')) {
						//   appendLine(checkThisEl, rl)
						// }
						++rlCounter;
						// if (rlCounter === 1) {
						//   rawLinesEl.open = true
						// }
						// Object.assign(pEl.style, { padding: 0, margin: 0 })
						// pEl.textContent = rl
						const m = RX.exec(rl);
						if (m) {
							//// console.log('M[0] RAW LINE', m[0] ?? 'NULL', rl)
							if (m[0] && !progressCollector[m[0]]) {
								progressCollector[m[0]] = [];
							}
							progressMsg = rl.slice(10).trim();
							progressCollector[m[0]].push(progressMsg);
						}
						p[m[0]] = rl.trim();
						switch (m[0]) {
							case 'Progress:':
								progressLineEl.innerText = rl;
								break;
							case '.../node_modules/':
								appendLine(nodeModulesEl, rl.slice(17));
								break;
							case 'dependencies:':
								follow = 'dependencies';
								// depEl.innerText = 'dependencies'
								break;
							case 'devDependencies:':
								follow = 'devDependencies';
								// devDepEl.innerText = 'devDependencies'
								break;
							case '+ ':
								if (follow === 'dependencies') {
									appendLine(depEl, rl);
								}
								if (follow === 'devDependencies') {
									appendLine(devDepEl, rl);
								}
								break;
							default:
								if (follow) {
									follow = '';
								}
								if (rl.includes('check')) {
									appendLine(checkThisEl, rl);
									checkThisEl.classList.remove('hidden');
								} else {
									appendLine(otherLinesEl, rl);
								}
								break;
						}
					}
					break;
				case 'prismaLog':
					logs = [...logs, { type: msg.type, text: msg.text }];
					// Optional: auto-scroll to bottom
					break;
				case 'prismaInstallError':
					isInstalling = false;
					statusMessage = msg.message + ' - ' + msg.error;
					console.log('[OrmOne] prismaInstallError msg', msg);
					break;
				// case 'prismaBuildApprovalNeeded': // TODO what with this
				// 	approvalPackages = msg.packages || [];
				// 	break;

				case 'prismaInstallSuccess':
					// wait for msg.message that starts with 'Prisma initialized.'
					isInstalling = false;
					progressPercents = 100;
					statusMessage = msg.message;
					progressMsg = '';
					console.log('[OrmOne] got prismaInstallSuccess msg', msg);
					currentTask = msg.message;
					break;

				case 'prismaInit':
					tooltip.show(
						installPackagesEl as HTMLButtonElement,
						'Packages installed successfully\nInitiating Prisma ORM...',
						0,
						'below'
					);
					currentTask = msg.message || 'Initiating Prisma ORM...';
					break; // <-- Added missing break!

				case 'createRoleAndDb':
				case 'openFilesInEditor':
				case 'prismaMigrate':
				case 'prismaGenerate':
					currentTask = JSON.stringify(msg.message);
					break;
				case 'SwitchToModelsHandler':
					currentTask = 'switching to Model Handler';
					break;

				case 'prismaPartOneFailed':
					console.log('[OrmOne] got installPrisma failed');
					// case 'verifyDbParamsEl':
					//   dropMessage = msg.message
					// const tt = new CRTooltip()
					//   tt.show(
					//     deleteSelectedEl as HTMLButtonElement,
					//     dropMessage,
					//     0,
					//     'above',
					//     {
					//       backgroundColor: 'cornsilk',
					//       color: 'navy',
					//     },
					//   )
					break;
			}
		};
		window.addEventListener('message', handler);

		// Return cleanup function run on destroy
		return () => {
			window.removeEventListener('message', handler);
		};
	});
	function markEmptyDbParamFields() {
		// console.log('[OrmOne] markEmptyDbParamFields')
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
	function showMandatoryEntries(e: MouseEvent) {
		// if (paramsAreValid) return;

		if (dbParamsMissing) {
			// console.log('[OrmmOne] showMandatoryEntries open dbParams')
			tooltip.show(e, dbParamsMissingEl, -1, 'below', { color: 'tomato' }, validateMsgClosed);

			markEmptyDbParamFields();
			// open db parameters block for user for db admin credentials
			isOpen = true;
		} else if (paramsAreValid) {
			tooltip.show(e, dbParamsValidEl, -1, 'below');
			isOpen = false;
		} else {
			if (!paramsAreValid) {
				// console.log('[OrmmOne] showMandatoryEntries open parms are walid')
				tooltip.show(e, validateDbParamsEl, -1, 'below');
				isOpen = true;
			} else {
				// console.log('[OrmmOne] showMandatoryEntries close dbParams')

				isOpen = false;
			}
		}
		// } else if (e.type === 'mouseleave') {
		//   e.preventDefault()
		//   tt.hideTooltip()
		// }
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
			dbParams: JSON.stringify(db_),
		});
	}

	function emptyField(e: KeyboardEvent) {
		// return dbState.db[`${k}`] === '';
		const el = e.target as HTMLInputElement;
		el.style.backgroundColor = el.value === '' ? '#f4cdcd' : '';
	}
	// TODO remove
	const tasks = [
		'Installing packages',
		'reconfiguring',
		'validating Prisma schema',
		'validation DATABASE_URL',
		'opening schema in Editor',
		'opening DATABASE_URL in Editor',
		'parsing schema.prisma',
		'Initiating Prism ORM',
		'migrating Models',
		'creating Role',
		'creating database',
	];
	const pmsg = ['several', 'words as', 'samples', 'to present', 'progress0', 'messages'];
	progressMsg = 'Keep it constant';
	let ix = 0;
	let msgIx = 0;

	async function installing() {
		progressPercents = 0;
		ix = 0;
		msgIx = 0;
		isInstalling = !isInstalling;
		currentTask = tasks[ix++];

		while (isInstalling && progressPercents && progressPercents < 100) {
			progressPercents++;

			if (progressPercents % 10 === 0 && ix < tasks.length) {
				currentTask = tasks[ix++];
			}

			if (progressPercents % 3 === 0) {
				progressMsg = pmsg[msgIx++ % pmsg.length];
			}

			await sleep(100);
		}
	}
</script>

<div class="main">
	{#snippet messageContainer()}
		<div class="message-container" class:installing={isInstalling}>
			<p style="padding:0;margin:0;position:relative;">
				<progress value={progressPercents} max="100" class="progress"></progress>
				{statusMessage}
				<span
					style="display:inline-block;position:absolute;top:-0.6em;left:4rem;color:lightgreen;font-size:15px;font-weight: 600;"
				>
					{progressPercents}%
				</span>
			</p>
		</div>
		<div class="current-task">
			<div class="fade-slot task-slot">
				{#key currentTask}
					<span transition:fade={{ duration: 350 }}>
						{currentTask}
					</span>
				{/key}
			</div>

			<div class="fade-slot msg-slot">
				{#key progressMsg}
					<span transition:fade={{ duration: 150 }}>
						{progressMsg}
					</span>
				{/key}
			</div>
		</div>
	{/snippet}
	{#if isInstalling || progressPercents}
		{@render messageContainer()}
	{/if}

	<div class="grid-container">
		<div class="test-buttons-row">
			<button onclick={installing}>toggle isInstalling</button>
			<button onclick={() => (paramsAreValid = !paramsAreValid)}>toggle paramsAreValid</button>
			<button onclick={() => (configRequired = !configRequired)}>toggle config required</button>
		</div>
		<div class="left-column">
			{#if configRequired}
				<div class="configuration-required">
					<ConfigRequired {closeTheApp} bind:configRequired></ConfigRequired>
				</div>
			{/if}
		</div>
		<div class="right-column">
			<div class="buttons-row">
				<button
					class="button-install"
					bind:this={installPackagesEl}
					onclick={startPrismaInstall}
					onmouseenter={showMandatoryEntries}
					onmouseleave={() => {
						tooltip.hide();
					}}
					disabled={dbParamsMissing || isInstalling}
				>
					<span class:spinner={isInstalling}></span>
					Install Packages
				</button>
				<button onclick={closeTheApp} class="button-close">close</button>
			</div>
		</div>
	</div>

	<!-- Parameters for Creating Database -->
	<div class="db-params-block" class:installing={isInstalling}>
		<details bind:open={isOpen} style="position:relative;z-index:2;cursor:pointer;">
			<summary class="summary" class:hidden={isInstalling}>Parameters for Creating Database </summary>
			<div class="dbname-block" class:progress-active={isInstalling || isOpen}>
				{#each Object.entries(inputBoxes) as [k, v] (k)}
					<label>
						{v[0]}
						<input
							type={v[1]}
							bind:value={dbState.db[k]}
							bind:this={dbState.els[`${k}El`]}
							onblur={markEmptyDbParamFields}
							onkeyup={emptyField}
						/>
					</label>
				{/each}
				<div class="button-wrapper">
					{#if existingDbParts && !paramsAreValid}
						{@render shouldDeleteDbObjects()}
					{/if}

					<!-- <button
            class="toggle-status-button"
            disabled={!validationMessage}
            style="padding:6px 0.6rem;text-align:center;color:sienna;"
          >
            Toggle Status
          </button> -->
					<button
						bind:this={verifyDbParamsEl}
						onclick={verifyDbParamsWithPostgres}
						style="position:relative;margin:5px 0 0 0;width:98%;padding:6px 0.5rem;text-align:center;color:sienna"
					>
						Verify Params with Postgres
					</button>
				</div>
			</div>
		</details>
	</div>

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
</div>

{#snippet pagePurpose()}
	<pre>
    
This page is shown as the Prisma ORM is not installed in this app.
You can proceed with the installation or close the extension and
do the installation yourself.

<span>In the screen First Part</span>

When clicking 'Create database' summary button it opens a panel
for getting the following parameters
  - database name
  - role name as a database owner
  - role's password for connecting and handling database
  - optional server name (default is localhost)
  - optional communication port (default is 5432)

<span>In the screen Second Part</span> 

The 'Install Prisma & Dependencies' button starts the process for
installing Prisma ORM, creating database with given parameters and 
installing the other necessary software packages utilizing current
Package Manager e.g. pnpm.

  </pre>
{/snippet}
{#if isActive}
	<div class="page-info" style="position:absolute;top:5px;left:0;z-index:200;">
		{@render pagePurpose()}
	</div>
{/if}

{#snippet shouldDeleteDbObjects()}
	<div class="db-params-status">
		{#each arrDBParamsStatus as line (sixHash())}
			{@const part = line.split(/\s+/)[0].trim() || ''}
			{#if line.includes('already exists')}
				<label for={part} style="padding:0;margin:0;cursor:pointer;">
					<input
						id={part}
						type="checkbox"
						value={part}
						name="cbGroup"
						disabled={part === 'Role' && !cbGroup.includes('Database')}
						style="display:inline-block;padding:0;margin:0;"
						bind:group={cbGroup}
					/>
					<p style="display:inine-block;padding:0;margin:0;">{line}</p>
				</label>
			{/if}
			<!-- <br /> -->
		{/each}
		<button
			onclick={dropSelected}
			style:color={cbGroup.length === 0 ? 'gray' : 'skyblue'}
			style="margin-left:8rem;"
			disabled={cbGroup.length === 0}
		>
			drop selected
		</button>
	</div>
{/snippet}

<style lang="scss">
	.main {
		position: relative;
		width: 100vw;
		height: 100vh;
		margin: 0;
		padding: 0;
	}
	.test-buttons-row {
		position: absolute;
		top: 24rem;
		left: 0;
	}
	.buttons-row {
		position: absolute;
		top: 20rem;
		left: 3rem;
	}

	.row-lines {
		@include border($padding: 0.5rem 1rem);
		max-height: 15rem;
		overflow-y: auto;
	}
	.page-info {
		@include page-info();
		margin-top: 1.5rem;
		z-index: 2027;
	}
	div,
	ul,
	p {
		background: var(--bg);
		color: var(--cr-text);
	}
	.message-container {
		border: 1px solid orange;
		position: absolute;
		top: 3rem;
		left: 1rem;
		margin: 5px 0 8px 1rem;
		grid-column: span 3;
		width: 39rem;

		p {
			font-size: 14px;
			color: var(--candidate-color);
		}
		display: none;
	}
	.message-container.installing {
		display: block;
	}
	.logs {
		margin-top: 20px;
		height: clamp(2rem, 5rem, 12rem);
		overflow-y: auto;
		background: #1e1e1e;
		padding: 10px;
		z-index: 4000;
	}
	pre {
		margin: 2px 0;
		font-size: 0.9em;
		white-space: pre-wrap;
		color: var(--pre-color);
		// color: var(--candidate-color);
		background-color: var(--candidate-bg-color);
	}
	.stderr {
		color: #ff6666;
	}
	button {
		@include button();
	}
	.spinner,
	.green-spinner {
		display: inline-block;
		width: 1em;
		height: 1em;
		border: 3px solid #a1c1eb;
		border-top-color: #1b4891;
		border-radius: 50%;
		animation: spin 900ms linear infinite;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	.db-params-block {
		position: absolute;
		top: 0;
		left: 0;
		display: grid;
		grid-template-columns: 26rem 13.2rem 5rem;
		grid-auto-rows: 0.6rem;
		align-items: self-start;
		background-color: transparent;
		padding: 0;
		gap: 1rem;
		z-index: 50;
	}
	.db-params-block.installing {
		display: none;
	}

	.buttons-row {
		display: flex;
		flex: 1;
		// grid-template-columns: 16rem 4rem;
		// gap: 1rem;
		// position: absolute;
		// top: 24rem;
		// left: 5rem;
		.button-install {
			display: flex;
			display: inline-block;
			outline: none;
			margin-left: 4rem;
			border: 1px solid gray;
			border-radius: 5px;
			padding: 3px 1rem;
			font-size: 14px !important;
			font-weight: 400;
			color: var(--candidate-color);
			background-color: var(--candidate-bg-color);
			width: max-content;
			cursor: pointer;
			outline: 1px solid transparent;
			/*transition: color 0.4s ease;*/
			&:hover {
				outline: var(--candidate-color) solid 1px;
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
			width: max-content;
			cursor: pointer;
		}
	}
	/*.toggle-status-button:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }*/
	.dependencies-label {
		display: inline-block;
		grid-column: span 3;
		margin-left: 0.5rem;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-color);
	}
	.node-modules {
		@include progress-field();
	}
	.raw-lines {
		position: relative;
		@include progress-field();
	}
	.other-progress-lines {
		@include progress-field();
	}
	.check-this {
		@include progress-field();
		:global(p) {
			color: var(--tomato-violet);
		}
	}
	.grid-container {
		position: absolute;
		top: 0;
		left: 1rem;
		// position: relative;
		// position: absolute;
		// top: 1.3rem;
		// left: 0;
		display: grid;
		grid-template-columns: repeat(2, 40vw);
		gap: 1rem;
		margin-top: 4rem;
		border: 4px solid yellow;

		.left-column {
			/* to make ConfigRequired out of document flow*/
			position: relative;
			border: 1px solid red; //gray;
			border-radius: 8px;
			font-size: 14px;
			color: var(--candidate-color);
			background-color: var(--candidate-bg-color);
			width: 39vw;
		}
		.configuration-required {
			position: absolute;
			top: 0;
			left: 0;
			z-index: 100;
		}
		.right-column {
			border: 1px solid green;
			width: 39vw;
			.dependencies-list {
				@include progress-field();
				height: clamp(2rem, 5rem, 10rem);
			}
		}
	}
	.progress-title {
		display: inline-block;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-title-color);
		font-weight: 600;
		width: 95%;
		& ~ p {
			padding-left: 0.5rem;
			font-weight: 400;
		}
	}
	.overflow-y {
		overflow-y: auto;
	}
	// .theme-container {
	//   height: 98vh;
	//   width: 98vw;
	//   // background-color: var(--bg);
	//   color: var(--text);
	//   margin: 0;
	//   padding: 0;
	//   transition: background 0.4s ease color 0.4s ease;
	// }
	.hidden {
		display: none;
	}

	// NOTE many css classes do not work so inline styles are often used
	.dbname-block {
		display: none;
		position: absolute;
		top: 2rem;
		left: 0;
		@include container($caption: 'Database Parameters');
		border: 1px solid gray;
		width: 19.4rem;
		padding: 0.5rem;
		border-radius: 6px;
		margin-top: 0.1rem;
		color: var(--candidate-color);
		background-color: var(--candidate-bg-color);

		label {
			display: block;
			width: 10rem;
			padding: 0;
			margin: 0 1rem 6px 0;
			color: var(--candidate-color);
		}

		input {
			display: block;
			width: 18rem;
			height: 1.5rem !important;
			margin: 8px 1rem 10px 0;
			padding: 6px 0.5rem 8px 1rem;
			border-radius: 4px;
			outline: none;
		}
	}
	.dbname-block.progress-active {
		display: block;
	}
	.summary {
		position: relative;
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
		z-index: 3000;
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
	// .disabled{
	//     opacity: 0.5;
	//     cursor: not-allowed;
	// }
	.button-wrapper {
		position: relative;
		// display: inline-block;
		.db-params-status {
			@include container($caption: 'Delete Selected DB Objacts', $border: 2px solid gray, $padding: 0.5rem 1rem);
			position: absolute;
			left: 0;
			bottom: 100%;
			margin-bottom: 8px;
			font-size: 14px;
			// color: var(--candidate-color);
			// background-color: var(--candidate-bg-color);
			p,
			input,
			span {
				display: inline-block;
				padding: 0;
				margin: 0;
				color: var(--candidate-color);
			}
			input {
			}
			// button {
			//   margin-left: 1rem;
			// }
		}
	}

	// .db-params-status{
	//   @include container($caption: 'Delete Selected DB Objects');
	//   position: absolute;
	//   left: 0;
	//   bottom: 100%; /* Align bottom edge of container to top edge of button */
	//   margin-bottom: 8px; /* Spacing above button */
	//   width: max-content;
	//   // padding: 0.5rem 1rem;
	//   font-size: 12px;
	//   white-space: nowrap;
	//   z-index: 10;
	//   p{
	//     padding:0 !important;
	//     margin:0 !important;
	//   }
	// }
	.current-task {
		display: flex;
		align-items: center;
		gap: 1.5rem;
		color: var(--green-type);
		font-size: 13px;
		margin-left: 1rem;
	}

	.fade-slot {
		display: grid;
		align-items: center;

		> span {
			grid-area: 1 / 1;
			white-space: nowrap;
		}
	}

	.task-slot {
		/* Reserves fixed space so progressMsg never shifts horizontally */
		min-width: 14rem;
	}

	.empty-field {
		background-color: #f4cdcd;
	}
	.hidden {
		display: none;
	}
</style>
