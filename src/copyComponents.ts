// src/copyComponents.ts
import * as vscode from 'vscode';
import { isFile, isFolder, channel, readFileContent, writeFileContent, show } from './extension';
import { createHash } from 'node:crypto';

export async function sha256File(uri: vscode.Uri): Promise<string> {
	const content = (await readFileContent(uri)) as string;
	return createHash('sha256').update(content).digest('hex');
}
export const handleTryCatch = (err: unknown, info?: string) => {
	const msg = err instanceof Error ? err.message : String(err);
	console.log(info, msg);
};
export async function copySelectedComponents(
	// we imported vscode and couoldmake new context but it will
	// be different so we need to stick with the existing one
	context: vscode.ExtensionContext,
	paths: TPaths,
	crComponents: string[]
): Promise<void> {
	const extensionUri = context.extensionUri;
	show('[copyComponents] copySelectedComponents entry');
	// components are not selected
	if (!crComponents?.length) {
		return;
	}

	// Create directory if it doesn't exist
	try {
		// user disk
		if (!(await isFolder(paths.components))) {
			show(`create ${paths.components.fsPath}`);
			await vscode.workspace.fs.createDirectory(paths.components);
			channel.appendLine(`[copyComponents] Created directory: ${paths.components.fsPath}`);
		}
	} catch (err: unknown) {
		const msg = err instanceof Error ? err.message : String(err);
		channel.appendLine(`Error creating components directory: $(msg)`);
	}

	// extension paths get comopnents from templates/components folder
	// const sourceUri = vscode.Uri.joinPath(context.extensionUri, 'templates', 'components');
	// const sourceUri = vscode.Uri.joinPath(context.extensionUri, 'src', 'templates', 'components');
	const sourceUri = vscode.Uri.joinPath(context.extensionUri, 'templates', 'components');
	show(`sourceUri ${sourceUri.fsPath}`);

	const copied: string[] = [];
	const failed: string[] = [];
	const existed: string[] = [];
	const updated: string[] = [];

	for (const targetName of crComponents) {
		const targetUri = vscode.Uri.joinPath(paths.components, `${targetName}.svelte`);
		const targetHash = await sha256File(targetUri);

		// const sourceFileUri = vscode.Uri.joinPath(sourceUri, `${targetName}`);
		const sourceFileUri = vscode.Uri.joinPath(sourceUri, `${targetName}.svelte`);

		try {
			// let content = (await readFileContent(sourceFileUri)) as string;
			// if (!content) {
			// 	show(`no content form ${sourceFileUri.fsPath}`);
			let content = (await readFileContent(sourceFileUri)) as string;
			if (!content) {
				show(`no content from ${sourceFileUri.fsPath}`);
				continue;
			}
			const sourceHash = await sha256File(sourceFileUri);
			if (targetHash !== sourceHash) {
				show(`read content length ${content.length}`);
				await writeFileContent(targetUri, content);
				updated.push(targetName);
			} else {
				existed.push(targetName);
			}
		} catch (err: any) {
			const msg = err instanceof Error ? err.message : String(err);
			console.error(`Failed to copy ${targetName}: ${msg}`);
			failed.push(targetName);
		}
	}

	if (copied.length > 0) {
		//    console.log('[copyComponents] copied', copied.length)
		show(`✅ Copied ${copied.join(',')} component(s) to src/lib/components`);
	}

	if (failed.length > 0) {
		//    console.log('[copyComponents] failed', failed.length)
		show(`⚠️ Failed to copy: ${failed.join(', ')}`);
	}
	if (existed.length > 0) {
		//    console.log('[copyComponents] Already existed', existed.length)
		show(`⚠️ Already existed: ${existed.join(', ')}`);
	}
}
