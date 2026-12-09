<script lang="ts">
	import { vscode } from '$lib/utils/helpers.browser';

	type TProps = {
		toggleAboutPage: () => void;
	};
	let { toggleAboutPage }: TProps = $props();
	function resumeOnConfigRequired() {
		vscode.postMessage({
			command: 'resumeOnConfigRequired',
			message: 'after OrmOne show ConfigRequired',
		});
		toggleAboutPage();
	}
	function setHideGuide(toShow: boolean) {
		vscode.postMessage({
			command: 'updateSettings',
			settings: { showConfigRequired: toShow },
			toShow: toShow,
		});
	}
</script>

<div class="main">
	<div class="title">Before the Next Step</div>
	The extension will load into VSCode Editor panes contents from
	<span style="color:navy">/prisma/schema.prisma</span> created by
	<span style="color:brown">prisma init</span>
	command and from
	<span style="color:navy">.env</span>
	file in which
	<small>
		<span style="color:navy">DATABASE_URL</span>
	</small>
	is set with <span style="color:brown">Database Parameters</span> you specified at the start page. The new panes will
	be stack on the right and the main panel will shrink to make more room for them.
	<div class="title">What Should be Done Next</div>
	If schema could not be ready yet the extension could be closed and restarted again when it became ready. The extension keeps&nbsp;<span
		style="color:brown"
	>
		/prisma/installORMPartTwoPending.txt
	</span>
	file as a remainder flag that the schema was not ready yet and will in such a case on restart load in Editor the sample
	schema created by prisma and .env file -- waiting for them to be finalized. The extension will monitor when contents are
	saved, verify them and proceed to the next step when valid. Otherwise will ask for selecting a way of how to proceed.
	<div class="title">On Manual Installation</div>
	If the installation is done without involvement of the extension. the pendning flag file should be deleted before restaring
	the extension, as otherwise the extension will assume that schema should be loaded and verfied on save and then if valid
	delete the pending file before proceeeding to the next step.<br />It pending file is not present on restart the
	extension will proceed immediatelly to the next step.
	<div class="buttons">
		<button onclick={() => setHideGuide(false)}>do not show again</button>
		<button onclick={() => setHideGuide(true)}>set show again</button>
		<button onclick={resumeOnConfigRequired} style="width:4rem;"> OK </button>
	</div>
</div>

<style lang="scss">
	.main {
		margin: 3rem auto;
		padding: 1rem;
		width: 70vw;

		border: 1px solid gray;
		border-radius: 10px;
	}
	.title {
		margin: 1rem 0.5rem;
		color: navy;
		font-size: 16px;
	}

	.buttons {
		display: flex;
		justify-content: flex-end;
		margin: 1rem 1rem 0 0;
		gap: 0.5rem;
		&:first-child {
			margin-left: auto;
		}
	}
</style>
