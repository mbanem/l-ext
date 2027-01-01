import * as vscode from 'vscode';
import * as path from 'path';
import { inspect } from 'util';
import { displayWebview } from './webview.js';
import { parsePrismaSchema } from './webview-ui/src/lib/utils/parse-prisma-schema.js';
import { FC } from './webview-ui/src/lib/utils/FC.js';
import { generateParts } from './partsGenerator.js';
import { checkPostgresStatus } from './postgres-rediness.js';
import { APP_SETTINGS_KEY } from './lib/constants';

export let paths: TPaths;
let appName = ''; // set inside getWorkspaceRootUri func

let panel: vscode.WebviewPanel | undefined = undefined;
let wView: vscode.Webview | undefined = undefined;
let PostgresFound = false;
export function isPostgresFound() {
	return PostgresFound;
}
type TPostgresStatus = {
	cliInstalled: boolean;
	psqlPath: string | null;
	version: string | undefined;
	serverReachable: boolean;
	platform: NodeJS.Platform; // 'win32' | 'darwin' | 'linux'
};
type TString = string | string[];
type TUri = vscode.Uri | vscode.Uri[];
type TFC = {
	enabled: boolean;
	fileNames: Set<string>;
	uris: Set<vscode.Uri>;
	files: (uris: TString | TUri) => void;
	enableFiles: (enabled: boolean, uris: TString | TUri) => void;
};

let models: Models | undefined = undefined;
let enums: TEnums | undefined = undefined;
let structureData: { [k: string]: SelectedModel | TEnums } | undefined = undefined;
export function holdModelsAndEums(arg_models: Models, arg_enums: TEnums) {
	models = arg_models;
	show(`enums ${JSON.stringify(arg_enums, null, 2)}`);
	enums = arg_enums;
}
function prepareStructureData(payload: Payload) {
	const payloads = payload.models;
	if (!payloads) {
		return;
	}
	structureData = Object.fromEntries(
		Object.entries(payloads).map(([name, model]): [ModelName, SelectedModel] => {
			// distinguish schema models from extra models
			if (models?.[name]) {
				models[name].permissions = model.permissions;
				models[name].routeName = model.routeName;
				return [name, models[name]];
			} else {
				return [name, model];
			}
		})
	);
	structureData['enums'] = enums as TEnums;
	// show(`prepareStructureData ${JSON.stringify(structureData, null, 2)}`);
}

export const channel = vscode.window.createOutputChannel('CRUD Support');
export const show = (msg: string | string[], asline: boolean = true) => {
	if (asline) {
		channel.appendLine(Array.isArray(msg) ? msg.join('\n') : msg);
	} else {
		channel.append(Array.isArray(msg) ? msg.join('\n') : msg);
	}
	channel.show();
};
export const error = (msg: string) => {
	vscode.window.showErrorMessage(msg);
	channel.appendLine(`ERROR: ${msg}`);
};
export const info = (msg: string) => {
	vscode.window.showInformationMessage(msg);
};
export async function isFile(targetUri: vscode.Uri): Promise<boolean> {
	try {
		const stat = await vscode.workspace.fs.stat(targetUri);
		// Use bitwise AND (&) because symbolic links combine FileType flags
		return (stat.type & vscode.FileType.File) !== 0;
	} catch {}
	return false;
}
export async function isFolder(targetUri: vscode.Uri): Promise<boolean> {
	try {
		const stat = await vscode.workspace.fs.stat(targetUri);
		// Use bitwise AND (&) because symbolic links combine FileType flags
		return (stat.type & vscode.FileType.Directory) !== 0;
	} catch {}
	return false;
}

export async function readFileContent(uri: vscode.Uri): Promise<string | null> {
	try {
		const fileBuffer = await vscode.workspace.fs.readFile(uri);
		return Buffer.from(fileBuffer).toString('utf-8');
	} catch {
		return null;
	}
}

export async function writeFileContent(uri: vscode.Uri, content: string): Promise<boolean> {
	try {
		const fileBuffer = Buffer.from(content, 'utf-8');
		await vscode.workspace.fs.writeFile(uri, fileBuffer);
		return true;
	} catch (err) {
		console.error(`Failed to write file to ${uri.toString()}`, err);
		return false;
	}
}

async function scanComponents(context: vscode.ExtensionContext): Promise<string[]> {
	const dir = vscode.Uri.joinPath(context.extensionUri, 'templates', 'components');

	let entries: [string, vscode.FileType][];
	try {
		entries = await vscode.workspace.fs.readDirectory(dir);
	} catch (e) {
		// folder missing (e.g. not packaged in the VSIX)
		return [];
	}

	return entries
		.filter(([name, type]) => type === vscode.FileType.File && name.endsWith('.svelte'))
		.map(([name]) => name.replace('.svelte', ''))
		.sort();
}
// send ab array of video names w/o .mp4 extension and a webviewUri
// containing the NAME placeholder for replacing with name from array
export async function getVideoUris(
	context: vscode.ExtensionContext
): Promise<{ videoNames: string[]; webviewUri: string | undefined }> {
	const videoUris: Record<string, string> = {};
	const dir = vscode.Uri.joinPath(context.extensionUri, 'out', 'webview-assets');
	let entries: [string, vscode.FileType][];
	try {
		entries = await vscode.workspace.fs.readDirectory(dir);
	} catch (e) {
		// folder missing (e.g. not packaged in the VSIX)
		return { videoNames: [], webviewUri: undefined };
	}
	const videoNames = entries
		.filter(([name, type]) => type === vscode.FileType.File && name.endsWith('.mp4'))
		.map(([name]) => name.slice(0, -4))
		.sort();

	const regex = new RegExp(`${videoNames[0]}`, 'g');
	const diskUri = vscode.Uri.joinPath(dir, `${videoNames[0]}.mp4`);

	const wwuri = (wView as vscode.Webview).asWebviewUri(diskUri);
	const webviewUri = wwuri.toString().replace(regex, 'NAME');
	return { videoNames, webviewUri };
}

export const sleep = async (ms: number) => {
	return new Promise((resolve) => {
		setTimeout(() => {
			// ms here is a dummy but required by
			// resolve to send out some value
			resolve(ms);
		}, ms);
	});
};
// Factory function
export class CommandResultTracker<TF extends boolean = false> implements TCommandResult<TF> {
	// 🚀 Native private field declaration
	success: TF;
	code = -1;
	stdout = '';
	stderr = '';
	command = '';
	args: string[] = [];
	error?: Error;

	constructor(initialSuccess: TF) {
		this.success = initialSuccess;
	}

	setSuccess(value: TF) {
		this.success = value;
		if (value === (true as unknown as TF)) {
			this.stderr = '';
			this.error = undefined;
		}
		return this;
	}

	*[Symbol.iterator](): Generator<TCommandResult<TF>, void, unknown> {
		yield {
			success: this.success, // Calls the public getter safely
			code: this.code,
			stdout: this.stdout,
			stderr: this.stderr,
			command: this.command,
			args: this.args,
			error: this.error,
		};
	}
	[inspect.custom](depth: number, options: any, inspectFn: typeof inspect) {
		return {
			success: this.success, // Explicitly pull the getter value
			code: this.code,
			stdout: this.stdout,
			stderr: this.stderr,
			command: this.command,
			args: this.args,
			error: this.error,
		};
	}
}

export const waitForNewFile = async (filePath: string, timeoutMs: number): Promise<boolean> => {
	const uri = vscode.Uri.file(filePath);

	// 1. Initial check using await: if file already exists, return true immediately
	try {
		await vscode.workspace.fs.stat(uri);
		return true;
	} catch {
		// File does not exist yet; proceed to setup the watcher
	}

	// 2. Setup the FileSystemWatcher using a Promise wrapper
	return new Promise<boolean>((resolve) => {
		const relativePattern = new vscode.RelativePattern(path.dirname(filePath), path.basename(filePath));

		const watcher = vscode.workspace.createFileSystemWatcher(relativePattern);

		// Safety timeout to prevent the promise from hanging forever
		const timer = setTimeout(() => {
			watcher.dispose();
			resolve(false);
		}, timeoutMs);

		// Watcher event triggers instantly when the file is created
		watcher.onDidCreate(() => {
			clearTimeout(timer);
			watcher.dispose();
			resolve(true);
		});
	});
};

function getAppSettings(context: vscode.ExtensionContext): Record<string, unknown> {
	const result: Record<string, unknown> = {};
	for (const key of context.globalState.keys()) {
		result[key] = context.globalState.get(key);
	}
	return result;
}

async function getWorkspaceRootUri(): Promise<vscode.Uri | undefined> {
	const folders = vscode.workspace.workspaceFolders;

	if (!folders || folders.length === 0) {
		vscode.window.showWarningMessage('Please open a workspace folder before running CRUD Support.');
		return undefined;
	}

	// A single-folder workspace is unambiguous.
	if (folders.length === 1) {
		appName = folders[0].name;
		return folders[0].uri;
	}

	// In a multi-root workspace, prefer the folder containing
	// the currently active editor.
	const activeEditor = vscode.window.activeTextEditor;

	if (activeEditor) {
		const activeFolder = vscode.workspace.getWorkspaceFolder(activeEditor.document.uri);

		if (activeFolder) {
			appName = activeFolder.name;
			return activeFolder.uri;
		}
	}

	// No active editor, or the editor is not inside a workspace:
	// let the user choose the intended application folder.
	const selected = await vscode.window.showQuickPick(
		folders.map((folder) => ({
			label: folder.name,
			description: folder.uri.fsPath,
			uri: folder.uri,
		})),
		{
			placeHolder: 'Select the application workspace folder',
		}
	);

	if (!selected) {
		return undefined;
	}

	appName = selected.label;
	return selected.uri;
}

export async function activate(context: vscode.ExtensionContext) {
	try {
		show(`CRUD l-ext -- activated`);
		// inDevelopmentMode = context.extensionMode === ExtensionMode.Development
		if (panel) {
			context.subscriptions.push(panel);
		}

		context.subscriptions.push(
			vscode.commands.registerCommand('l-ext.crudTest', async () => {
				// show('l-ext.crudTest REGISTERED');
				// reuse an existing panel
				if (panel) {
					show('[CRUD] Existing panel found');
					panel.reveal(vscode.ViewColumn.One);
					return;
				}

				const stat = (await checkPostgresStatus()) as TPostgresStatus;
				if (stat.cliInstalled && stat.serverReachable) {
					PostgresFound = true;
				}

				const root = (await getWorkspaceRootUri()) as vscode.Uri;
				FC.initialize(root);

				if (!root) {
					show('[CRUD] Returning because root is undefined');
					return;
				}

				panel = vscode.window.createWebviewPanel(
					'crCrudSupport', // Internal unique identifier string
					'CRUD Support', // Title visible to the user on the tab
					vscode.ViewColumn.One, // Target editor column position
					{
						enableScripts: true, // Allows JS execution inside HTML
						retainContextWhenHidden: true, // Preserves state when tab loses focus

						localResourceRoots: [
							// Restricts local file loading areas
							// Allow the extension's entire compiled output folder (Scripts + CSS + Videos)
							vscode.Uri.joinPath(context.extensionUri, 'out'),
							vscode.Uri.joinPath(context.extensionUri, 'src', 'webview-ui', 'public'),
							// Critically allow the end-user's opened workspace directory so webview can parse their schema
							...(vscode.workspace.workspaceFolders ? vscode.workspace.workspaceFolders.map((f) => f.uri) : []),
						],
						portMapping: [{ webviewPort: 5174, extensionHostPort: 5174 }],
					}
				);

				wView = panel.webview;
				// Register lifecycle immediately after creation
				panel.onDidDispose(() => {
					panel = undefined; // Safely clears the reference so it can be re-created later
				});

				paths = {
					root: root,
					env: vscode.Uri.joinPath(root, '.env'),
					pending: vscode.Uri.joinPath(root, 'prisma', 'pending.txt'),
					schema: vscode.Uri.joinPath(root, 'prisma', 'schema.prisma'),
					migrations: vscode.Uri.joinPath(root, 'prisma', 'migrations'),
					notVerified: vscode.Uri.joinPath(root, 'prisma', 'pendingVerify.txt'),
					components: vscode.Uri.joinPath(root, 'src', 'lib', 'components'),
					utils: vscode.Uri.joinPath(root, 'src', 'lib', 'utils'),
					styles: vscode.Uri.joinPath(root, 'src', 'lib', 'sryles'),
				} as TPaths;

				if (!paths) {
					throw new Error('Failed to assembly all the paths');
				}

				// set initial page based on progression state
				let initialPage = 'OrmOne' as PageKey;
				if (
					(paths.schema && !(await isFile(paths.schema))) ||
					(await isFile(paths.pending)) ||
					(await isFile(paths.notVerified))
				) {
					show('[extension] no schema or some pending exists start with OrmOne');
				} else if (await isFolder(paths.migrations)) {
					initialPage = 'OrmThree';
				}

				show(`Initial page is ${initialPage}`);
				// if /prisma/schema.prisma  and /prisma/migrations
				// call for OrmThree
				const { videoNames, webviewUri } = await getVideoUris(context); // TODO remove this test
				if (webviewUri === undefined) {
					show(`no video file names and a webviewUri`);
				}

				if (!(await displayWebview(context, panel!, initialPage as PageKey)).success) {
					show('[extension] closing displayWebview OrmOne return result.success false');
					return;
				}

				panel!.onDidDispose(() => {
					panel = undefined;
				});

				const messageHandler = panel!.webview.onDidReceiveMessage(async (msg) => {
					switch (msg.command) {
						case 'updateSettings': {
							const current = getAppSettings(context);
							const updated = { ...current, ...msg.settings };
							await context.globalState.update(APP_SETTINGS_KEY, updated);
							if (msg.return) {
								panel!.webview.postMessage({
									command: 'CRUD_Settings',
									settings: updated,
									PostgresFound,
								});
							}
							break;
						}
						case 'resetAllSettings': {
							await context.globalState.update(APP_SETTINGS_KEY, undefined);
							await context.globalState.update(APP_SETTINGS_KEY, msg.settings);
							break;
						}
						case 'ready':
							let schema = ''; // cleare aftrer parsing
							show('[extension] OrmThree is waiting for "objectsToOrmThree"');

							// if ormOne was not in progress then models are undefined
							// and has to be parsed
							try {
								if (models === undefined && enums === undefined) {
									show('[extension] reading schema.prisma');
									schema = (await readFileContent(paths.schema)) as string;
									if (!schema) {
										show('[extension] cannot read schema.prisma');
										vscode.window.showInformationMessage(`${paths.schema} not found, cannot continue`);
										panel!.dispose();
									}
									show('[extension] calling parsePrismaSchema');
									const { models, enums } = await parsePrismaSchema(schema);
									if (!models || Object.keys(models).length === 0) {
										show(`parsePrismaSchema failed`);
										throw new Error('parsePrismaSchema failed');
									}
									holdModelsAndEums(models, enums);
								}
								// show(`enums ${JSON.stringify(enums, null, 2)}`, false);
								const videoUris = await getVideoUris(context);
								const components = await scanComponents(context);
								panel!.webview.postMessage({
									command: 'objectsToOrmThree',
									payload: {
										models,
										enums,
										appName,
										videoNames,
										webviewUri,
										components,
									},
								});
								FC.allowe = [paths.schema, paths.env];
							} catch (err: unknown) {
								const msg = err instanceof Error ? err.message : String(err);
								show(`[extension] parsePrismaSchema err ${msg}`);
							}

							// schema = ''; // free up memory by clearing schema string after parsing
							break;

						case 'structureData': {
							show('[extension] structureData command sent from OrmThree');
							const payload = msg.payload;
							channel.append(payload);
							// channel.append(`${JSON.stringify(payload, null, 2)}`);
							channel.show();
							await prepareStructureData(payload);
							// show(`to StructurePayload ${JSON.stringify(payload.models, null, 2)}`);
							// generateParts(context, channel, paths, JSON.parse(payload));
							// show(`[extension]  sending crudSuportDone ${JSON.stringify(payload.models, null, 2)}`);
							panel!.webview.postMessage({
								command: 'showPage',
								page: 'AppStructure',
							});
							break;
						}
						case 'GetAppConfigData':
							show(`[extension] got GetAppConfigData ${msg.payload}`);
							setTimeout(() => {
								show(`sending structureData ${JSON.stringify(structureData)}`);
								panel!.webview.postMessage({
									command: 'AppConfigData',
									payload: structureData,
									// data: JSON.stringify(structureData),
								});
							}, 500);

							break;
						case 'ShowInfo':
							show(`[extension] ShowInfo payload ${JSON.stringify(msg.payload)}`);
							break;
						case 'close':
							show('[extension]  extension is closing, panel!.dispose()');
							messageHandler.dispose();
							panel!.dispose();
							break;
					}
				});
			})
		);
	} catch (err: unknown) {
		const msg = err instanceof Error ? err.message : String(err);
		show('Extension failed to activate. Check output logs. ${msg}');
	}
}
export function deactivate() {}
