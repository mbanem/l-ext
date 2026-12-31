import * as vscode from 'vscode';
import * as path from 'path';
import { Client, type QueryResult } from 'pg';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { runCommandStream } from './run-command-stream.js';
import {
	CommandResultTracker,
	holdModelsAndEums,
	isFile,
	readFileContent,
	show,
	isPostgresFound,
} from './extension.js';
import { parsePrismaSchema } from './webview-ui/src/lib/utils/parse-prisma-schema.js';
import { anyMissing } from './webview-ui/src/lib/utils/helpers.browser.js';
import { FC } from './webview-ui/src/lib/utils/FC.js';
import { handleTryCatch } from './copyComponents.js';

let PostgresFound = isPostgresFound();
const execFileAsync = promisify(execFile);
const multiline = false; // to be multi=line set it ti false
// Module-level reference in ormOne.ts (or pass as a parameter)
let activePanel: vscode.WebviewPanel | undefined;

// ====================== Types ======================
interface DbParams {
	name: string;
	owner: string;
	password: string;
	host?: string;
	port?: number | string;
	adminName?: string;
	adminPwd?: string;
}

type DBUrl = {
	provider: string;
	user: string;
	password: string;
	host: string;
	port: string | number;
	database: string;
};
type ClientConfig = {
	user: string;
	password: string;
	host: string;
	port: string | number;
	database: string;
};
interface DropTarget {
	admin: string;
	password: string;
	db?: string;
	role?: string;
	host?: string;
	port?: number;
}

type TPrismaCommandArgs = {
	init: string[];
	migrate: string[];
	generate: string[];
};

// Module-scoped state initialized when setupOrmOneMessageHandler runs
let paths: TPaths;
let webview: vscode.Webview;

// important for restarting on phase two to avoid creating role and db
let pendingFound = false;
let dbMigrated = false;
let models: Models | undefined = undefined;
let enums: TEnums | undefined = undefined;
// function allowedFCFiles(spot: string) {
// 	show(`${spot}: FC.enabled ${FC.enabled}`);
// }
// ====================== Uri File Helpers ======================
async function readUriText(uri: vscode.Uri): Promise<string> {
	try {
		const bytes = await vscode.workspace.fs.readFile(uri);
		return Buffer.from(bytes).toString('utf-8');
	} catch (err: unknown) {
		const msg = err instanceof Error ? err.message : String(err);
		show(`readUriText ${uri.fsPath} -- ${msg}`);
		return '';
	}
}
// setupOrmOneMessageHandler

async function writeUriText(uri: vscode.Uri, text: string): Promise<void> {
	// Ensure parent directory exists (e.g., prisma/ before prisma init finishes)
	const parentDir = vscode.Uri.joinPath(uri, '..');
	await vscode.workspace.fs.createDirectory(parentDir);
	await vscode.workspace.fs.writeFile(uri, Buffer.from(text, 'utf-8'));
}

async function deleteUriIfExists(uri: vscode.Uri): Promise<void> {
	// show(`deleteUriIfExists ${uri.fsPath}`);
	try {
		await vscode.workspace.fs.delete(uri, { useTrash: false });
	} catch {
		// Ignore if file was already deleted
	}
}
const progress = 'progress';
function post(command: string, payload: string | number | boolean, rest?: string | number) {
	if (rest) {
		show(`post ${command} ${payload} `);
		webview.postMessage({
			command,
			payload,
			rest,
			PostgresFound,
		});
	} else {
		show(`post ${command} ${payload}`);

		webview.postMessage({
			command,
			payload,
			PostgresFound,
		});
	}
}
// ====================== Main Entry ======================
export async function setupOrmOneMessageHandler(
	context: vscode.ExtensionContext,
	panel: vscode.WebviewPanel,
	paths_: TPaths
): Promise<CommandResultTracker<boolean>> {
	// show(`[ormOne] setupOrmOneMessageHandler entry point`);
	activePanel = panel as vscode.WebviewPanel;
	paths = paths_;
	webview = panel.webview;
	const result = new CommandResultTracker<boolean>(true);

	// Track exact URI strings ('schema' | 'env') saved by the user

	// Helper to dispose all wizard listeners cleanly in one place
	const disposeWizardListeners = () => {
		// show(`disposeWizardListeners`);
		saveListener.dispose();
		// closeListener.dispose();
		messageListener.dispose();
	};

	// ---------- 1. Save Listener (schema.prisma + .env) ----------
	const savedTargets = new Set<string>();
	const schemaUriStr = paths.schema.toString();
	const envUriStr = paths.env.toString();

	const saveListener = vscode.workspace.onDidSaveTextDocument(async (document: vscode.TextDocument) => {
		try {
			// allowedFCFiles('didSave');
			const fileName = path.basename(document.fileName);
			show(`${fileName} is saving`);
			// if (!FC.isAllowed(document.uri)) {
			// 	show(`${fileName} is not allowed in FC`);
			// 	show(`doc.uri ${document.uri}`);
			// 	show(`schema.uri ${paths.schema}`);
			// 	show(`anv.uri ${paths.env}`);
			// 	return;
			// }

			const docUriStr = document.uri.toString();

			// Ignore saves to unrelated files in the workspace
			if (docUriStr !== schemaUriStr && docUriStr !== envUriStr) {
				show(`${fileName} is not schema nor .env`);
				return;
			}
			show(`onSaveDoc docUriStr -- ${docUriStr}`);
			// Track which files have been saved
			if (docUriStr === schemaUriStr) {
				show(`[ormOne] schema saved target ${schemaUriStr}`);
				savedTargets.add('schema');
			}
			if (docUriStr === envUriStr) {
				show(`env saved target ${envUriStr}`);
				savedTargets.add('env');
			}

			// Wait until the user has saved BOTH schema.prisma and .env at least once
			if (savedTargets.size < 2) {
				show(`not yet both files are saved ${[...savedTargets].join(' ')}`);
				return;
			}

			// Both are saved, run validation
			const { modelsOK, connOK } = await areSchemaAndEnvOK();
			show(`[ormOne] areSchemaAndEnvOK returned ${modelsOK} ${connOK}`);

			if (modelsOK && connOK) {
				show(`[ormOne] both docs are OK`);
				// --- SUCCESS PATH ---
				const migrateRes = await prismaMigrateAndGenerate();
				if (!migrateRes.success) {
					console.error('[ormOne] prismaMigrateAndGenerate failed', migrateRes);
					post(
						'prismaInstallError',
						'Prisma migrate/generate failed. Check your schema and database connection.',
						migrateRes.stderr || migrateRes.error?.message
					);
					return; // Keep listeners active so user can fix and retry
				}
				show('[ormOne] prismaMigrateAndGenerate succeeded');
				post('SwitchToModelsHandler', 'Switching to Models Handler page...');
				await new Promise((resolve) => setTimeout(resolve, 300));
				post('showPage', 'OrmThree', 'ormOne');

				await deleteUriIfExists(paths.pending);
				await deleteUriIfExists(paths.notVerified);

				// Clean up listeners and allowed files ONLY on success
				disposeWizardListeners();
				// FC.remove('schema.prisma');
				// FC.remove('.env');
			} else {
				// allowedFCFiles('prismaErr');
				// --- FAILURE PATH ---
				const problems: string[] = [];
				let targetUriToFix: vscode.Uri = paths.schema;

				if (!connOK) {
					problems.push('.env DATABASE_URL is invalid.');
					// openFilesInEditorTabs([paths.env]);
					// targetUriToFix = paths.env;
				}
				if (!modelsOK) {
					// openFilesInEditorTabs([paths.schema]);
					// targetUriToFix = paths.schema;
					problems.push('schema.prisma has no valid models.');
				}

				await vscode.window.showWarningMessage(
					problems.join(' '),
					{
						modal: true,
						detail: 'Oen and fix the file and save it again.',
					},
					'OK'
				);

				// Make the invalid document dirty by appending a space at the END (safe)
				const openDoc = vscode.workspace.textDocuments.find((doc) => doc.uri.toString() === targetUriToFix.toString());
				if (openDoc) {
					const edit = new vscode.WorkspaceEdit();
					const lastLine = openDoc.lineAt(openDoc.lineCount - 1);
					const position = new vscode.Position(lastLine.range.end.line, lastLine.range.end.character);
					edit.insert(openDoc.uri, position, ' ');
					await vscode.workspace.applyEdit(edit);
				}

				// NOTE: We deliberately DO NOT call FC.remove() here.
				// We must keep the file "allowed" so the next save triggers this listener again.
			}
		} catch (err: unknown) {
			const msg = err instanceof Error ? err.message : String(err);
			show(`onSaveDoc catch ${msg}`);
		}
	});

	// ---------- 2. Close Listener (catches user closing tab before fixing) ----------
	// const closeListener = vscode.workspace.onDidCloseTextDocument(async (document) => {
	// 	show(`[ormOne] onCloseDoc `);
	// 	return;
	// 	try {
	// 		const docUriStr = document.uri.toString();
	// 		if (docUriStr !== schemaUriStr && docUriStr !== envUriStr) {
	// 			return;
	// 		}

	// 		const { modelsOK, connOK } = await areSchemaAndEnvOK();
	// 		const isSchema = docUriStr === schemaUriStr;
	// 		const isFileValid = isSchema ? modelsOK : connOK;

	// 		if (isFileValid) {
	// 			savedTargets.add(isSchema ? 'schema' : 'env');
	// 		}

	// 		if (savedTargets.has('schema') && savedTargets.has('env') && modelsOK && connOK) {
	// 			webview.postMessage({
	// 				command: 'showPage',
	// 				page: 'OrmThree',
	// 				from: 'ormOne',
	// 			});
	// 			await deleteUriIfExists(paths.pending);
	// 			await deleteUriIfExists(paths.notVerified);
	// 			disposeWizardListeners();
	// 			return;
	// 		}

	// 		// If the user closed schema.prisma or .env while it is still invalid, offer to reopen it
	// 		if (!isFileValid) {
	// 			const label = isSchema ? 'schema.prisma' : '.env DATABASE_URL';
	// 			const answer = await vscode.window.showWarningMessage(
	// 				`${label} is not valid yet.`,
	// 				{
	// 					modal: true,
	// 					detail: 'Would you like to reopen it to finish configuration?',
	// 				},
	// 				'Open It',
	// 				'Cancel'
	// 			);

	// 			if (answer === 'Open It') {
	// 				const targetUri = (isSchema ? paths.schema : paths.env) as vscode.Uri;
	// 				// function expects an array or uris so make it an array
	// 				FC.allowe = targetUri;
	// 				show(`[ormOne] onDidCloseTextDocument opening ${targetUri.fsPath}`);
	// 				const openRes = await openFilesInEditorTabs([targetUri]);
	// 				FC.clear();
	// 				if (!openRes.success) {
	// 					console.error('[ormOne] openinEditor failed', openRes);
	// 				}
	// 			} else {
	// 				await createPendingVerify();
	// 			}
	// 		}
	// 	} catch (err: unknown) {
	// 		const msg = err instanceof Error ? err.message : String(err);
	// 		throw new Error(`onCloseDoc ${msg}`);
	// 	}
	// });

	// ---------- 3. Webview Message Listener ----------
	const messageListener = webview.onDidReceiveMessage(async (msg) => {
		switch (msg.command) {
			case 'checkOnPendingFile':
				show(`[ormOne] case checkOnPendingFile`);
				await handleCheckOnPendingFile();
				break;
			case 'clearPendingState':
				await deleteUriIfExists(paths.pending);
				await deleteUriIfExists(paths.notVerified);
				show(`pending and notVerified files deleted`);
				break;
			case 'installPrisma': {
				// show(`[ormOne] calling installPrisma`);
				const result = await handleInstallPrisma(msg);
				show(`[ormOne] after installPrisma ${result.success}`);
				if (!result.success) {
					show(`prisma install failed throw an error`);
					throw new Error('Prisma install failed');
				}
				// post('prismaInstallStatus', 'Prisma successfully installed');
				// this post is handed by App.svelte as it has its command label
				post('showConfigRequired', 'post-command openSchemaEnvInEditor');

				break;
			}
			case 'resumeOnConfigRequired': {
				// FC.allowe = [paths.schema, paths.env];
				const openResult = await openSchemaAndEnvFiles();
				// show(`[ormOne] after openSchemaAndEnvFiles enabledWizard ${FC.enabled.toString()}`);
				// FC.allowe = [paths.schema, paths.env];
				// allowedFCFiles('webview');
				// FC.clear();
				if (!openResult.success) {
					show(`[ormOne] openinEditor failed ${JSON.stringify(openResult)}`);
					console.error('[ormOne] openinEditor failed', openResult);
					// TODO those could not be missing as prisma init would make them if missing so stop the processing
				}
				show(`openSchemaAndEnvFiles in progress`);
				break;
			}

			case 'checkDbParams': {
				// show(`[ormOne] case checkDbParams`);
				// local scope
				const dbParams: DbParams = msg.dbParams as DbParams;
				const res = await getDbParamsStatus(dbParams);
				post('dbParamsStatus', res.stdout || res.error?.message || '');
				// show(`[ormOne] post dbParamsStatus to OrmOne`);
				break;
			}

			case 'dropDbObjects': {
				// show(`[ormOne] case dropDbObjects`);
				const db_: DbParams = msg.dbParams;
				const answer = await vscode.window.showWarningMessage(
					`You are about to drop ${msg.dropSelected}`,
					{
						modal: true,
						detail: 'This action is not recoverable.',
					},
					'Yes'
				);

				let returnMsg = 'Operation cancelled.';
				if (answer === 'Yes') {
					returnMsg = await dropDatabaseAndRole({
						admin: db_.adminName || '',
						password: db_.adminPwd || '',
						db: msg.dropSelected.includes('Database') ? db_.name : undefined,
						role: msg.dropSelected.includes('Role') ? db_.owner : undefined,
						host: db_.host,
						port: Number(db_.port) || 5432,
					});
				}

				post('deleteDbObjectssResult', returnMsg);
				break;
			}

			case 'approveBuildPackage':
				// show(`[ormOne] case approveBuildPackage`);
				await runCommandStream('pnpm', ['approve-builds', msg.package], {
					cwd: paths.root.fsPath,
				});
				break;

			case 'approveAllBuildPackages':
				// show(`[ormOne] case approveAllBuildPackages`);
				await runCommandStream('pnpm', ['approve-builds'], {
					cwd: paths.root.fsPath,
				});
				break;

			case 'close':
				// show(`[ormOne] case close`);
				disposeWizardListeners();
				panel.dispose();
				break;
		}
	});
	show(`[ormOne] UPDATED setupOrmOneMessageHandler listeners set OK`);
	// Ensure all listeners are cleaned up if the user closes the Webview tab via the 'X' button
	panel.onDidDispose(() => {
		disposeWizardListeners();
	});

	// context.subscriptions.push(saveListener, closeListener, messageListener);
	context.subscriptions.push(saveListener, messageListener);
	show(`NEW setupOrmOneMessageHandler result ${JSON.stringify(result)}`);
	return result;
}

// ====================== Handlers ======================
// when user stops installation in order to handle schema and connection string
// we start from here
async function handleCheckOnPendingFile() {
	let dbMigrated = false;
	let rOK = false;
	let dOK = false;
	// show(`[ormOne] handleCheckOnPendingFile entry point`);
	// NOTE pendingFound is a global variable
	pendingFound = await isFile(paths.pending); // || (await isFile(paths.notVerified));
	show(`[ormOne] check on pending file exists? ${pendingFound}`);
	if (pendingFound) {
		show(`pending file exists check for role and db`);
		// const { roleOK, dbOK } = await isDBMigrated();
		// rOK = roleOK;
		// dOK = dbOK;

		// dbMigrated = rOK && dOK;
		// show(`db migrated? ${dbMigrated}`);
		// if (dbMigrated) {
		// 	// NOTE Role and DB should already be created so call OrmThree to ask extension
		// 	// for models and enums
		show(`pending found and db already migrated call OrmThree`);
		post('showPage', 'OrmThree', 'pending found');
		show(`post show OrmThree command to App.svelte -- when to delete pending file`);
		// } else {
		// 	show(`Catch Could not query Postgres for role and db`);
		// 	post('pendingFound-noRoleDB', 'Shoulld start InstalPacjages');
		// 	throw new Error('Could not query Postgres for role and db');
		// }
		// must be first .env then schema as the windows would be split, which made two docs
		// and closing duplicate fires onsave so onDidSaveTextDocument calls parsePrismaSchema
		// on Prisma generated sample if it was the first document and we got no models
		// FC.allowe = [paths.schema, paths.env];
		show(`calling openSchemaAndEnvFiles`);
		const result = await openSchemaAndEnvFiles();
		// FC.clear();
		if (!result.success) {
			show(`openSchemaAndEnvFiles failed ${JSON.stringify(result)}`);
			console.error('[ormOne] openinEditor failed', result);
		} else {
			show('pending-found -- editor should load schema nad env');
			post('pending-found', 'loading schema nad env next');
		}
	}
	return { roleOK: rOK, dbOK: dOK };
}

async function ensureSvelteKitSynced(root: vscode.Uri): Promise<void> {
	// show(`[ormOne] ensureSvelteKitSynced: ${root.fsPath}`);

	try {
		const result = await execFileAsync('pnpm', ['exec', 'svelte-kit', 'sync'], {
			cwd: root.fsPath,
			timeout: 30_000,
		});

		// show('[ormOne] SvelteKit sync succeeded.');
		// if (result.stdout) {
		// 	show(result.stdout);
		// }
		// if (result.stderr) {
		// 	show(result.stderr);
		// }
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		show(`[ormOne] ensureSvelteKitSynced failed: ${message}`);
		throw err;
	}
}

async function handleInstallPrisma(msg: any): Promise<CommandResultTracker<boolean>> {
	const result = new CommandResultTracker<boolean>(true);

	try {
		const dbParams: DbParams | null = msg.dbParams ? msg.dbParams : null;

		if (!dbParams || anyMissing(dbParams)) {
			throw new Error('Missing required database parameters');
		}
		dbParams.port = Number((dbParams as any).dbPort || dbParams.port) || 5432;

		// 1. Install packages
		post('installStart', 'Installing packages...');

		const installResult = await installPackages();
		if (!installResult.success) {
			// show(['installPackages', 'error', installResult.stderr, JSON.stringify(installResult.error, null, 2)]);
			throw new Error(installResult.error?.message || 'Package installation failed');
		}
		// else {
		// 	show(`installPackages succeeded`);
		// }
		await ensureSvelteKitSynced(paths.root);
		// 2. Run prisma init
		post('prismaInit', 'Initiating Prisma ORM...');
		// show(`[ormOnoe] before runPrismaInit paths.root.fsPath ${paths.root.fsPath}`);

		const initResult = await runPrismaInit();
		if (!initResult.success) {
			// show(['runPrismaInit', 'error', initResult.stderr, JSON.stringify(initResult.error, null, 2)]);
			throw new Error(initResult.error?.message || 'prisma init failed');
		}
		// else {
		// 	show(`runPrismaInit succeeded`);
		// }

		// show(`before cleanupPrismaSkillFolders`);
		// Clean up Prisma CLI generated AI skill folders so they don't clutter the user's repo
		post(progress, 'clearing prisma skill folders');
		await cleanupPrismaSkillFolders();

		// show(`before configureEnvFile`);
		// 3. Configure .env
		post(progress, 'configuring .env file with DATABASE_URL');
		await configureEnvFile(dbParams);

		// 4. Create Role + Database (if admin credentials provided)
		if (dbParams.adminName && dbParams.adminPwd) {
			post(progress, `creating Role ${dbParams.owner} and DB ${dbParams.name}`);
			const dbResult = await createRoleAndDatabase(dbParams);
			if (!dbResult.success) {
				// show(['installPackages', 'error', dbResult.stderr, JSON.stringify(dbResult.error, null, 2)]);
				post('prismaInstallError', 'Failed to create PostgreSQL role/database', dbResult.error?.message);
				// TODO should we throw an error, return dbResult or ignore?
			}
			// else {
			// 	show(`[ormOne] createRoleAndDatabase succeeded`);
			// }
		}
		// show(`[ormOne] postMessage to OrmOne openFilesInEditor`);
		// 5. Open schema.prisma and .env in Editor tabs & write pending marker
		post('openFilesInEditor', 'Opening schema.prisma and .env DATABASE_URL in Editor...');

		// show(`[ormOne] info panel display: next is openinEditor`);
		// from this point of installation we ask for handling two files
		// schema.prisma and database_url from .env file
		// show(`[ormOne] openinEditor OK now createPendingFile`);
		post(progress, `creating pending file`);
		await createPendingFile();
		// 		const answer = await vscode.window.showInformationMessage(
		// 			`Configuration Required`,
		// 			{
		// 				modal: true,
		// 				detail: `
		// The extension will now open two new Editor panes for Prisma schema
		// and DATABASE_URL and will shrink main panel to make room for them.
		// Finalize schema and connection string and after saving them the app
		// will continue, or click the How To button above for manual handling.
		// `,
		// 			},
		// 			'OK'
		// 		);

		// FC.allowe = [paths.schema, paths.env];
		// const openResult = await openSchemaAndEnvFiles();
		// FC.clear()
		// if (!openResult.success) {
		// 	console.error('[ormOne] openinEditor failed', openResult);
		// 	// TODO those could not be missing as prisma init would make them if missing so stop the processing
		// } else {
		// 	show(`[ormOne] openinEditor OK now createPendingFile`);
		// }
		// if user close in order to prepare schema and connection string
		// on restart extension should know to start with opening files in editor

		// post('prismaInstallSuccess', 'Prisma ORM initialized. Please review schema.prisma and .env');

		show(`[ormOne] handleInstallPrisma exit success is true`);
		result.setSuccess(true);
		result.stdout = 'Prisma installed successfully';
	} catch (err: any) {
		const message = err instanceof Error ? err.message : String(err);
		console.error('[ormOne] handleInstallPrisma error:', message);
		show([`[ormOne] error`, message]);
		post('prismaInstallError', 'Installation failed', message);

		result.setSuccess(false);
		result.stderr = message;
	}
	show(`[ormOne] handleInstallPrisma exit ${result.success}`);

	return result;
}

async function prismaMigrateAndGenerate(): Promise<CommandResultTracker<boolean>> {
	try {
		// show(`[ormOne] prismaMigrateAndGenerate entry`);
		const args = getPrismaCommandArgs();
		post('prismaMigrate', 'schema.prisma is valid. Migrating schema models to database...');
		// show(`[ormOne] prismaMigrate`);
		let result = await executeCommand('pnpm', args.migrate);

		if (result.success) {
			post('prismaGenerate', 'schema.prisma is valid. Generating supporting modules...');
			// show(`[ormOne] Prisma init command  pnpm {JSON.stringify(args.init)}, Working directory ${paths.root.fsPath}]`);
			result = await executeCommand('pnpm', args.generate);
			// show(`[ormOne] prisma generate`);
		}

		if (!result.success) {
			show(`[ormOne] prisma migrate and generate failed`);
			post('prismaInstallError', 'prisma migrate and generate failed');
		}
		return result;
	} catch (err: unknown) {
		const msg = err instanceof Error ? err.message : String(err);
		post('prismaInstallError', 'prisma Migrate and Generate failed:', msg);
		const fail = new CommandResultTracker<boolean>(false);
		fail.error = err instanceof Error ? err : new Error(msg);
		return fail;
	}
}

// ====================== CLI & Package Helpers ======================

// function getPrismaCommandArgs(): TPrismaCommandArgs {
//   return {
//     init: ['dlx', 'prisma@7', 'init', '--no-skills', '--datasource-provider', 'postgresql'],
//     migrate: ['prisma', 'migrate', 'dev', '--name', 'init'],
//     generate: ['prisma', 'generate'],
//   }
// }
// function getPrismaCommandArgs(): TPrismaCommandArgs {
//   return {
//     init: [
//       'exec',
//       'prisma',
//       'init',
//       '--datasource-provider',
//       'postgresql',
//     ],

//     migrate: [
//       'exec',
//       'prisma',
//       'migrate',
//       'dev',
//       '--name',
//       'init',
//     ],

//     generate: [
//       'exec',
//       'prisma',
//       'generate',
//     ],
//   }
// }

function getPrismaCommandArgs(): TPrismaCommandArgs {
	return {
		init: ['dlx', 'prisma@7', 'init', '--datasource-provider', 'postgresql', '--with-model', '--no-skills'],

		migrate: ['exec', 'prisma', 'migrate', 'dev', '--name', 'init'],

		generate: ['exec', 'prisma', 'generate'],
	};
}
const devPackages = Array.from(
	new Set([
		'@fontsource/fira-mono',
		'@neoconfetti/svelte',
		'@sveltejs/adapter-auto',
		'@sveltejs/enhanced-img',
		'@sveltejs/kit',
		'@eslint/compat',
		'@eslint/js',
		'@sveltejs/vite-plugin-svelte',
		'@tsconfig/svelte',
		'@types/bcrypt',
		'@types/eslint',
		'@types/node',
		'@types/pg',
		'@types/vscode',
		'@typescript-eslint/eslint-plugin',
		'@typescript-eslint/parser',
		'concurrently',
		'esbuild',
		'eslint',
		'eslint-config-prettier',
		'eslint-plugin-svelte',
		'globals',
		'postcss',
		'postcss-load-config',
		'prettier',
		'prettier-plugin-svelte',
		'sass',
		'sass-embedded',
		'svelte',
		'svelte-check',
		'svelte-preprocess',
		'ts-node',
		'tslib',
		'typescript',
		'typescript-eslint',
		'vite',
		'vite-plugin-sass-dts',
		'typescript@^6.0.3',
		'@prisma/adapter-pg@7',
		'@prisma/client@7',
		'@prisma/config@7',
		'@prisma/engines@7',
		'@prisma/internals@7',
		'prisma@7',
	])
);

const packages = Array.from(
	new Set(['@prisma/adapter-pg@7', '@prisma/client@7', '@prisma/internals@7', 'bcrypt', 'dotenv', 'pg'])
);
// List the packages that require native/postinstall scripts
const allowedBuildPackages = ['@parcel/watcher', '@prisma/engines', 'prisma', 'svelte-preprocess', 'bcrypt', 'esbuild'];
const allowBuildFlags = allowedBuildPackages.map((pkg) => `--allow-build=${pkg}`);

async function installPackages(): Promise<CommandResultTracker<boolean>> {
	let result = new CommandResultTracker<boolean>(false);
	show(`[ormOne] installPackages entry point`);
	// await runCommandStream('pnpm', ['approve-builds'], {
	// 	cwd: paths.root.fsPath,
	// });
	for (const addPackages of [['prepare'], ['add', '-D', ...allowBuildFlags, ...devPackages], ['add', ...packages]]) {
		const pkgsType = addPackages[1] === '-D' ? 'devDependencies' : 'dependencies';
		if (addPackages[0] !== 'prepare') {
			post('Category', `installing ${pkgsType}`, addPackages.length);
			show(`${pkgsType} ${addPackages.length}`);
		}
		result.command = `installing ${addPackages[2]}`;
		// TODO see if it is of ny use as it list cpmmand add -D all package names
		// to be installed not the action output of that process
		result = await runCommandStream('pnpm', [...addPackages], {
			// IMPORTANT: Child processes require a native OS string path, not a vscode.Uri
			cwd: paths.root.fsPath,
			timeoutMs: 10 * 60 * 1000,
			onProgress: (p) => {
				// show(`RL ${p.rawLine}`);
				// let computedPercent = p.percent || '';
				// if (typeof computedPercent !== 'number' || isNaN(computedPercent)) {
				// 	computedPercent = ''; // Safe fallback progress indicator
				// }
				post(
					progress,
					p.done ? 'Finalizing package installation...' : `Installing ${pkgsType} packages...`,
					`${pkgsType} ${p.rawLine}`
				);
				show(p.rawLine);
			},
			onStdout: (text) => {
				show(`onStdout ${text}`);
				post('executing', 'pnpm', text);
			},
			onStderr: async (text) => {
				show(`[ornOne] onStderr: ${text}`);
				if (text.includes('pnpm approve-builds')) {
					await runCommandStream('pnpm', ['approve-builds'], {
						cwd: paths.root.fsPath,
					});
				}
				post('executing', 'pnpm', text);
			},
		});
		if (!result.success) {
			show(['[ormOne] installPackages failed', JSON.stringify(result, null, 2)]);
			return result;
		}
	}
	return result;
}

async function executeCommand(engine: string, args: string[]): Promise<CommandResultTracker<boolean>> {
	const result = new CommandResultTracker<boolean>(false);

	try {
		post('executing', engine, args.join(', '));
		const { stdout, stderr } = await execFileAsync(engine, args, {
			cwd: paths.root.fsPath,
			timeout: 30000,
		});

		result.stdout = stdout || '';
		result.stderr = stderr || '';

		if (stdout) {
			show(`stdout: ${stdout}`);
		}

		// if (stderr) {
		// 	console.warn('[ormOne] command stderr:', stderr);
		// 	show(`[ornOne] executeCommand stderr: ${stdout}`);
		// }

		post('executing', engine, [stdout, stderr].filter(Boolean).join('\n') || 'Done');

		// execFileAsync resolved: process exited successfully.
		result.setSuccess(true);
	} catch (error: any) {
		result.setSuccess(false);

		result.stdout = error.stdout || '';
		result.stderr = error.stderr || error.message || 'Command execution failed';
		result.error = error instanceof Error ? error : new Error(result.stderr);

		show(`[ornOne] executeCommand  failed ${result.stderr}`);
	}

	return result;
}

async function runPrismaInit(): Promise<CommandResultTracker<boolean>> {
	const result = new CommandResultTracker<boolean>(true);

	try {
		// show(`[ornOne] runPrismaInit entry point`);

		const args = getPrismaCommandArgs();
		post('category', 'prismainit');
		// show(`[onrOne] Prisma init command  pnpm ${JSON.stringify(args.init)} Working directory ${paths.root.fsPath}`);
		const cmdRes = await executeCommand('pnpm', args.init);

		// show(`[ormOne] runPrismaInit  ${JSON.stringify(cmdRes)}`);

		return cmdRes;
	} catch (err: unknown) {
		result.command = 'prisma init';
		if (err instanceof Error) {
			result.error = err;
		} else {
			result.stderr = String(err);
		}
		post('prismaInstallError', 'prisma init failed');
		result.setSuccess(false);
		show(`runPrismaInit ${String(err)}`);
		handleTryCatch(err, 'runPrismaInit');
	}
	return result;
}
async function cleanupPrismaSkillFolders(): Promise<void> {
	const unwanted = ['.agents', '.claude', '.windsurf', 'skills-lock.json'];
	for (const name of unwanted) {
		const target = vscode.Uri.joinPath(paths.root, name);
		try {
			await vscode.workspace.fs.delete(target, { recursive: true, useTrash: false });
		} catch {
			// Ignore if Prisma did not generate that folder
		}
	}
	// show(`[ormOne] deleted .agent .clauds .windsurf .skills-lock.json`);
}

// ====================== PostgreSQL Helpers ======================
export async function getPGClient(): Promise<Client | null> {
	show(`[ormOne] getPGClient entry point`);
	const envContent = (await readFileContent(paths.env)) as string;
	show(`[ormOne] read env.length ${envContent.length}`);
	const regex =
		/^\s*DATABASE_URL\s*=\s*["']?[^:]*:\/\/(?<user>[^:]*):(?<password>[^@]*)@(?<host>[^:]*):(?<port>[^/]*)\/(?<database>[^?"'\s]*)/m;
	const match = envContent.match(regex);
	if (!match) {
		show(`[ormOne] regex is null`);
		return null;
	}
	let db = match.groups;
	if (db) {
		show(`[ormOne] new Clinet params ${JSON.stringify(db)}`);
		try {
			const client = new Client({
				host: db.host || '127.0.0.1',
				port: Number(db.port) || 5432,
				user: db.user,
				password: db.password,
				database: db.database,
			});
			show(`Client obj created (${client.host}:${client.port}/${client.database})`);

			// await client.connect();
			try {
				await client.connect();
			} catch (err: any) {
				const code = err?.code;
				const message = String(err?.message ?? '');
				if (code === '28000' || /role ".+" does not exist/i.test(message)) {
					// Role is missing (or authorization failed)
					show(`Database role "${db.user}" was not found.`);
				}
				if (code === '28P01') {
					show(`Authentication failed for role "${db.user}".`);
				}
				if (code === '3D000') {
					show(`Database "${db.database}" does not exist.`);
				}
			}
			show('Client connected!');
		} catch (err) {
			show(`Client failed: ${err instanceof Error ? err.message : String(err)}`);
		}
	}
	return null;
}
async function isDBMigrated(): Promise<{ roleOK: boolean; dbOK: boolean }> {
	let roleOK = false;
	let dbOK = false;
	try {
		show(`[ormOne] isDBMigrated entry point`);
		const client = (await getPGClient()) as Client;
		// const dbName = db.database;
		// db.database = 'posthres';
		// const client = new Client(db);
		await client.connect();
		show(`[ormOne] isDBMigrated client.connect OK`);
		let res = await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [client.user]);
		roleOK = (res && res.rowCount && res.rowCount > 0) as boolean;
		res = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [client.database]);
		dbOK = (res && res.rowCount && res.rowCount > 0) as boolean;

		await client.end();
		show(`[ormOne] isDBMigrated client.end OK ${roleOK} ${dbOK}`);
		return { roleOK, dbOK };
	} catch (err) {
		const msg = err instanceof Error ? err.message : String(err);
		show(`[ormOne] isDBMigrated catch Cannot query Postgres for role and db ${msg}`);
		// throw new Error('Cannot query Postgres for role and db');
	}
	return { roleOK, dbOK };
}

async function getDbParamsStatus(db: DbParams): Promise<CommandResultTracker<boolean>> {
	const result = new CommandResultTracker<boolean>(true);

	let validCount = 0;
	if (!db.adminName || !db.adminPwd) {
		result.setSuccess(false);
		show(`[ormOne] getDbParamsStatus admin name.pwd missing`);
		result.error = new Error('Admin credentials are required');
		return result;
	}
	validCount++;
	result.stdout = 'Admin credentials are OK';

	const client = new Client({
		host: db.host || 'localhost',
		port: Number(db.port) || 5432,
		user: db.adminName,
		password: db.adminPwd,
		database: 'postgres',
	});

	try {
		await client.connect();

		const roleCheck = await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [db.owner]);
		result.stdout += `\nRole ${db.owner} ` + (roleCheck.rowCount === 0 ? (validCount++, 'can be created') : 'exists');

		const dbCheck = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [db.name]);
		result.stdout += `\nDatabase ${db.name} ` + (dbCheck.rowCount === 0 ? (validCount++, 'can be created') : 'exists');

		await client.end();
		if (validCount === 3) {
			dbMigrated = true;
			result.stdout += '\nParams are Valid';
		}
	} catch (err: any) {
		result.setSuccess(false);
		result.error = err instanceof Error ? err : new Error(String(err));
		show(`[ormOne] getDbParamsStatus catch ${result.error}`);
	}

	return result;
}

async function createRoleAndDatabase(db: DbParams): Promise<CommandResultTracker<boolean>> {
	const result = new CommandResultTracker<boolean>(true);

	if (!db.adminName || !db.adminPwd) {
		result.setSuccess(false);
		result.error = new Error('Admin credentials are required');
		return result;
	}

	// Validate identifiers to prevent SQL injection in DDL statements
	const safeIdent = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
	if (!safeIdent.test(db.owner) || !safeIdent.test(db.name)) {
		result.setSuccess(false);
		result.error = new Error('Role and database names must be valid SQL identifiers.');
		return result;
	}

	post('createRoleAndDb', `Creating role ${db.owner} and database ${db.name}`);

	const client = new Client({
		host: db.host || 'localhost',
		port: Number(db.port) || 5432,
		user: db.adminName,
		password: db.adminPwd,
		database: 'postgres',
	});

	try {
		await client.connect();

		const roleCheck = await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [db.owner]);
		if (roleCheck.rowCount === 0) {
			// Escape single quotes in password literal safely
			const escapedPwd = db.password.replace(/'/g, "''");
			await client.query(`CREATE ROLE "${db.owner}" LOGIN PASSWORD '${escapedPwd}' CREATEDB`);
		}

		const dbCheck = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [db.name]);
		if (dbCheck.rowCount === 0) {
			await client.query(`CREATE DATABASE "${db.name}" OWNER "${db.owner}"`);
		}

		await client.end();
	} catch (err: any) {
		result.setSuccess(false);
		result.error = err instanceof Error ? err : new Error(String(err));
	}

	return result;
}

async function dropDatabaseAndRole(target: DropTarget): Promise<string> {
	const { db, role, admin, password, host = 'localhost', port = 5432 } = target;

	const safeName = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
	if ((db && !safeName.test(db)) || (role && !safeName.test(role))) {
		throw new Error('Invalid database or role name');
	}

	const env = {
		...process.env,
		PGPASSWORD: password,
	};

	const commonArgs = ['-h', host, '-p', String(port), '-U', admin, '-d', 'postgres'];

	let returnMsg = 'Successfully dropped ';
	try {
		if (db) {
			await execFileAsync(
				'psql',
				[
					...commonArgs,
					'-c',
					`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${db}' AND pid <> pg_backend_pid();`,
				],
				{ env }
			);

			await execFileAsync('dropdb', ['--if-exists', '-h', host, '-p', String(port), '-U', admin, db], { env });
			returnMsg += `Database ${db}`;
		}

		if (role) {
			await execFileAsync('psql', [...commonArgs, '-c', `DROP ROLE IF EXISTS "${role}";`], { env });
			returnMsg += (db ? ' and ' : '') + `role ${role}`;
		}
	} catch (err: unknown) {
		const msg = err instanceof Error ? err.message : String(err);
		console.error('[ormOne] Failed to drop database/role:', msg);
		returnMsg = `Failed to drop database/role: ${msg}`;
	}

	return returnMsg;
}

// ====================== .env, Editor Tabs & Validation ======================

async function configureEnvFile(db: DbParams): Promise<void> {
	const connectionString = `DATABASE_URL="postgresql://${db.owner}:${db.password}@${db.host || 'localhost'}:${db.port || 5432}/${db.name}?schema=public"`;

	let content = await readUriText(paths.env);

	if (/^DATABASE_URL=/m.test(content)) {
		content = content.replace(/^DATABASE_URL=.*$/m, connectionString);
	} else {
		// TODO check if necessary to preserver user-defined content
		content += `${content.endsWith('\n') || content === '' ? '' : '\n'}${connectionString}\n`;
	}

	await writeUriText(paths.env, content);
}

async function createPendingFile(): Promise<void> {
	const text = `This file indicates that the second part of Prisma ORM installation is pending.
Delete this file after finishing the installation manually if needed.`;
	await writeUriText(paths.pending, text);
	// show(`createPendingFile exit`);
}

async function createPendingSchemaVerified(): Promise<void> {
	const text = `Verification is pending until next extension start.
schema.prisma and/or DATABASE_URL from .env file are not verified.
User did not prepare schema.prisma yet and cancelled installation.`;
	await writeUriText(paths.notVerified, text);
}

async function scrollToBottom(editor: vscode.TextEditor): Promise<void> {
	const lastLineIndex = editor.document.lineCount - 1;
	const lastLine = editor.document.lineAt(lastLineIndex);

	// Create a range at the very end of the last line
	const endRange = new vscode.Range(lastLine.range.start, lastLine.range.start);

	editor.revealRange(endRange, vscode.TextEditorRevealType.Default);
}
function fname(uri: vscode.Uri) {
	return path.basename(uri.fsPath);
}
async function openSchemaAndEnvFiles(): Promise<CommandResultTracker<boolean>> {
	show(`openSchemaAndEnvFiles entry point`);
	// allowedFCFiles('openFiles');
	const result = new CommandResultTracker<boolean>(false);
	// if (!FC.enabled) {
	// 	show(`openSchemaAndEnvFiles FS not enabled`);
	// 	return result;
	// }
	result.setSuccess(true);
	try {
		// NOTE: Prevent duplicate schema.prisma document issues
		// FC.enabled = false;

		// 1. Open schema.prisma in ViewColumn.Beside (usually ViewColumn.Two)
		const schemaDoc = await vscode.workspace.openTextDocument(paths.schema);
		show(`openTextDocument schema wait to show`);
		await vscode.window.showTextDocument(schemaDoc, {
			viewColumn: vscode.ViewColumn.Beside,
			preserveFocus: false,
			preview: false, // Keeps schema.prisma pinned as a permanent tab
		});

		// --- MAKE schema.prisma DIRTY ---
		const schemaEdit = new vscode.WorkspaceEdit();
		const schemaLastLine = schemaDoc.lineAt(schemaDoc.lineCount - 1);
		const schemaPosition = new vscode.Position(schemaLastLine.range.end.line, schemaLastLine.range.end.character);
		schemaEdit.insert(schemaDoc.uri, schemaPosition, ' '); // Appends a single space
		await vscode.workspace.applyEdit(schemaEdit);

		// 2. Split the editor downwards to create a bottom pane
		await vscode.commands.executeCommand('workbench.action.splitEditorDown');

		// 3. Open .env in the new bottom pane
		const envDoc = await vscode.workspace.openTextDocument(paths.env);
		const envEditor = await vscode.window.showTextDocument(envDoc, {
			viewColumn: vscode.ViewColumn.Active,
			preserveFocus: false,
			preview: false,
		});

		// --- MAKE .env DIRTY ---
		const envEdit = new vscode.WorkspaceEdit();
		const envLastLine = envDoc.lineAt(envDoc.lineCount - 1);
		const envPosition = new vscode.Position(envLastLine.range.end.line, envLastLine.range.end.character);
		envEdit.insert(envDoc.uri, envPosition, ' '); // Appends a single space
		await vscode.workspace.applyEdit(envEdit);

		// 4. Close others acting only on this window so others is a splitted file
		await vscode.commands.executeCommand('workbench.action.closeOtherEditors');

		// 5. Scroll directly to the DATABASE_URL line so it is centered in the thin pane
		const text = envDoc.getText();
		const matchIndex = text.indexOf('DATABASE_URL');
		if (matchIndex !== -1) {
			const pos = envDoc.positionAt(matchIndex);
			envEditor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
		} else {
			show(`could not find DATABASE_URL in .env`);
		}

		// 6. Shrink the bottom (.env) pane height to its minimum (~3-4 lines)
		for (let i = 0; i < 3; i++) {
			await vscode.commands.executeCommand('workbench.action.decreaseViewHeight');
		}
		await scrollToBottom(envEditor);

		// 7. Focus the Webview panel (ViewColumn.One) to shrink its width
		if (activePanel) {
			activePanel.reveal(vscode.ViewColumn.One, false);

			// Small delay to ensure VS Code registers the focus change to the webview group
			await new Promise((resolve) => setTimeout(resolve, 50));
			await vscode.commands.executeCommand('workbench.action.focusFirstEditorGroup');
			await new Promise((resolve) => setTimeout(resolve, 50));

			// Shrink OrmOne panel width to make more room for schema and env panes
			for (let i = 0; i < 6; i++) {
				await vscode.commands.executeCommand('workbench.action.decreaseViewWidth');
			}
		}

		// 8. Return focus back to schema.prisma (which is in ViewColumn.Beside / Two)
		await vscode.commands.executeCommand('workbench.action.focusSecondEditorGroup');
	} catch (err: unknown) {
		const msg = err instanceof Error ? err.message : String(err);
		show(`openSchenaAndEnvFiles catch err ${msg}`);
		vscode.window.showErrorMessage(`Failed to open files: ${msg}`);
		result.setSuccess(false);
		result.error = err as Error;
		result.stderr = msg;
	}
	// allowedFCFiles('openFiles');
	// FC.enabled = true; // Re-enable for allowed documents registered in FC
	show(`end of openSchenaAndEnvFiles ${JSON.stringify(result)}`);
	return result;
}

async function focusEditor(uri: vscode.Uri) {
	// show(`focusEditor ${fname(uri)}`);
	const document = await vscode.workspace.openTextDocument(uri);
	await vscode.window.showTextDocument(document, {
		preview: false,
		preserveFocus: false,
	});
}

function enableWizard(uris: vscode.Uri[]) {
	// FC.clear();
	// FC.enabled = true;
	// for (const uri of uris) {
	// 	show(`[ormOne] enableWizard ${fname(uri)}`);
	// FC.allowe = uris;
	// }
}

// this is the last step before opening OrmThree page for handling Models
// and selecting type of security,  authentication and UI custom controls
// for the app

// NOTE when schema nd env are specified .envmust be the first then schema as the
// window would be split, which made two Prisma generated sample schema docs
// and dismissing duplicate fires onsave so onDidSaveTextDocument calls parsePrismaSchema
// on Prisma generated sample if it was the first document and we got no models

async function openFilesInEditorTabs(uris: vscode.Uri[]): Promise<CommandResultTracker<boolean>> {
	// (`openinEditor entry ${uris.length} ${uris[0].fsPath}`);
	const result = new CommandResultTracker<boolean>(true);
	// if (!FC.enabled) {
	// 	show(`[ormOne] openinEditor wizard is disabled 0 ${uris[0].fsPath}`);
	// 	if (uris.length > 1) {
	// 		show(`[ormOne] openinEditor wizard is disabled 1 ${uris[1].fsPath}`);
	// 	}
	// 	return result;
	// }

	let editor: vscode.TextEditor | undefined = undefined;
	try {
		for (const uri of uris) {
			const filename = fname(uris[0]);
			// show(`[ormOne] !FC.isAllowed(filename) ${filename}`);
			// if (!FC.isAllowed(filename)) {
			// 	show(`[ormOne] openinEditor file not allowed ${filename}`);
			// 	result.setSuccess(false);
			// 	return result;
			// }
			result.setSuccess(true);
			// (`openinEditor ${filename}`);
			// TODO examine if connection string should be opened below and make it
			// lower to make more room for schema and what about the main page?
			// should we shrink it to just tab after short amont of time

			if (filename === 'schema.prisma') {
				// (`open schema.prisma with showTextDocument`);
				editor = await vscode.window.showTextDocument(uri, {
					preview: false,
					preserveFocus: false,
					viewColumn: vscode.ViewColumn.Beside,
				});
			}
			// else {
			// 	show(`non-schema showTextDocument ${filename}`);
			// 	if (filename === '.env') {
			// 		// split the wiew horizontally and put .env below the schema
			// 		await vscode.commands.executeCommand('workbench.action.splitEditorDown');
			// 	}
			// 	const envDoc = await vscode.workspace.openTextDocument(uri);
			// 	const envEditor = await vscode.window.showTextDocument(envDoc, {
			// 		viewColumn: vscode.ViewColumn.Active,
			// 		preserveFocus: false,
			// 		preview: false,
			// 	});
			// 	if (filename === '.env') {
			// 		show(`closeOtherEditors handle .env short pane`);
			// 		// 4. Close the duplicate schema.prisma tab that splitEditorDown created in the bottom pane
			// 		await vscode.commands.executeCommand('workbench.action.closeOtherEditors');

			// 		// 5. Scroll directly to the DATABASE_URL line so it is centered in the thin pane
			// 		const text = envDoc.getText();
			// 		const matchIndex = text.indexOf('DATABASE_URL');
			// 		if (matchIndex !== -1) {
			// 			const pos = envDoc.positionAt(matchIndex);
			// 			envEditor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
			// 		}

			// 		// 6. Shrink the bottom (.env) pane height to its minimum (~3-4 lines)
			// 		for (let i = 0; i < 3; i++) {
			// 			await vscode.commands.executeCommand('workbench.action.decreaseViewHeight');
			// 		}
			// 	}
			// 	// 7. Return focus back up to schema.prisma
			// 	// await vscode.commands.executeCommand('workbench.action.focusFirstEditorGroup');
			// }

			if (!editor) {
				show(`no editor created for a uri`);
				result.setSuccess(false);
				result.command = uri.toString();
				return result;
			}

			// (`[ormOne] make file dirty to be saved -- begin`);
			// Nudge the editor buffer slightly so VS Code marks it ready for user edits/saves
			await editor.edit((eb) => eb.insert(new vscode.Position(0, 0), ' '), {
				undoStopBefore: false,
				undoStopAfter: false,
			});
			await new Promise((r) => setTimeout(r, 100));
			await editor.edit((eb) => eb.delete(new vscode.Range(0, 0, 0, 1)), {
				undoStopBefore: false,
				undoStopAfter: true,
			});
			await new Promise((r) => setTimeout(r, 30));
			editor.revealRange(new vscode.Range(0, 0, 0, 0), vscode.TextEditorRevealType.AtTop);
			show(`[ormOne] make file dirty to be saved -- end`);
		}

		// (`[ormOne] openinEditor set focus on ${fname(uris[0])}`);
		focusEditor(uris[0]); // schema or a single opened file
		result.command = JSON.stringify(uris.map((u) => u.toString()));
	} catch (err: unknown) {
		const msg = err instanceof Error ? err.message : String(err);
		result.stderr = msg;
		result.setSuccess(false);
		show(`[ormOne] openinEditor catch ${msg}`);
	}
	show(`openinEditor exit ${result.success}`);
	return result;
}

// function isConnectionStringOK(url: string): boolean {
// 	// Supports optional single or double quotes around the connection URL
// 	const regex = /^\s*DATABASE_URL\s*=\s*.+/m;
// 	const match = url.match(regex);

// 	return MATCH ? true : false;
// }
function isConnectionStringOK(url: string): boolean {
	// Supports optional single or double quotes around the connection URL
	const regex =
		/^\s*DATABASE_URL=["']?(?<provider>[^:]+):\/\/(?<user>[^:]+):(?<password>[^@]+)@(?<host>[^:]+):(?<port>[^/]+)\/(?<database>[^?"'\s]+)/m;

	const match = url.match(regex);
	if (!match || !match.groups) {
		show(`no match or match.groups`);
		return false;
	}

	for (const v of Object.values(match.groups as Partial<DBUrl>) as string[]) {
		if (!v || v.trim() === '') {
			show(`some of values are empty string`);
			return false;
		}
	}
	return true;
}
// type TDBResult = { success: boolean; attr: string; message: string | number | TDBAttrs };
// export function validateDatabaseUrl(envContent: string): TDBResult {
// 	const lineMatch = envContent.match(/^\s*DATABASE_URL\s*=?\s*(.*)$/m);
// 	if (!lineMatch) {
// 		return {
// 			success: false,
// 			attr: 'DATABASE_URL missing',
// 			message: 'Not found in .env file',
// 		};
// 	}
// 	const regex =
// 		/^\s*DATABASE_URL\s*=\s*["']?(?<provider>[^:]*):\/\/(?<user>[^:]*):(?<password>[^@]*)@(?<host>[^:]*):(?<port>[^/]*)\/(?<database>[^?"'\s]*)/m;
// 	const match = envContent.match(regex);

// 	// ⚠️ GUARD: without this, a totally malformed URL makes match null,
// 	// and every key gets reported as "empty" — misleading the user.
// 	if (!match?.groups) {
// 		return {
// 			success: false,
// 			attr: 'Invalid DATABASE_URL format',
// 			message: 'Expected: provider://user:password@host:port/database',
// 		};
// 	}
// 	const DB_KEYS = ['provider', 'user', 'password', 'host', 'port', 'database'] as const;
// 	const emptyKeys = DB_KEYS.filter((k) => !match.groups![k]?.trim());
// 	if (emptyKeys.length > 0) {
// 		return {
// 			success: false,
// 			attr: 'Incomplete DATABASE_URL',
// 			message: `Cannot be empty:\n${emptyKeys.map((k) => '  • ' + k).join('\n')}`,
// 		};
// 	}

// 	// (typo fixed: was 'DATAVASE_URL')
// 	return { success: true, attr: 'DATABASE_URL valid', message: match.groups as TDBAttrs };
// }
async function areSchemaAndEnvOK(): Promise<{ modelsOK: boolean; connOK: boolean }> {
	try {
		show(`[ormOne] areSchemaAndEnvOK entry check`);
		const schemaContent = await readUriText(paths.schema);
		show(`schemaContent length ${schemaContent.length}`);
		show(schemaContent, multiline); // true
		const envContent = await readUriText(paths.env);

		const { models, enums } = await parsePrismaSchema(schemaContent);
		show(`models ${Object.keys(models).join(', ')}`);
		// show(`[ormOne] schemaParsed successfully`);
		// const tdbResult = validateDatabaseUrl(envContent);

		show(envContent, multiline);
		const connOK = isConnectionStringOK(envContent);
		const modelsOK = Object.keys(models).length > 0;
		// (`[ormOne] validation model/connect ${modelsOK} ${connOK}`);

		if (modelsOK && connOK) {
			// (`[ormOne] sending models/enums to extension.ts`);
			holdModelsAndEums(models, enums);
			// FC.remove('schema.prisma');
			// FC.remove('.env');
		} else {
			show(`failed to send models ${JSON.stringify(models)}`);
			// 			const modelErr = modelsOK ? '' : 'Schema.prisma validation failed';
			// 			const connErr = connOK
			// 				? ''
			// 				: `DATABASE_URL validation failed
			// ${tdbResult.attr}
			// ${tdbResult.message}
			// `;
			// 			await vscode.window.showInformationMessage(
			// 				`Validation Failed`,
			// 				{
			// 					modal: true,
			// 					detail: `${modelErr}
			// ${connErr}
			// `,
			// 				},
			// 				'OK'
			// 			);
		}
		return { modelsOK, connOK };
	} catch (err: unknown) {
		const msg = err instanceof Error ? err.message : String(err);
		show(`areSchemaAndEnvOK catch ${msg}`);
	}
	return { modelsOK: false, connOK: false };
}
