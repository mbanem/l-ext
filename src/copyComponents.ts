// src/copyComponents.ts
import * as vscode from 'vscode';
import * as path from 'path';
import { paths, isFile, isFolder, channel, readFileContent, writeFileContent } from './extension';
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
	//  console.log('[copyComponents] copySelectedComponents entry')
	// components are not selected
	if (!crComponents?.length) {
		return;
	}

	// Create directory if it doesn't exist
	try {
		// user disk
		if (!(await isFolder(paths.components))) {
			await vscode.workspace.fs.createDirectory(paths.components);
			channel.append(`[copyComponents] Created directory: ${paths.components}`);
		}
	} catch (err: unknown) {
		const msg = err instanceof Error ? err.message : String(err);
		console.error('Error creating components directory:', msg);
	}

	// extension paths get comopnents from templates/components folder
	const sourceUri = vscode.Uri.joinPath(context.extensionUri, 'templates', 'components');

	const copied: string[] = [];
	const failed: string[] = [];
	const existed: string[] = [];

	for (const compName of crComponents) {
		const compUri = vscode.Uri.joinPath(paths.components, `${compName}.svelte`);
		if (await isFile(compUri)) {
			existed.push(compName);
			continue;
		}
		const sourceFileUri = vscode.Uri.joinPath(sourceUri, `${compName}.svelte`); // TODO extension path not user app path

		try {
			const content = (await readFileContent(sourceFileUri)) as string;
			channel.append(`read ${sourceFileUri.fsPath} length ${content.length}`);
			await writeFileContent(compUri, content);
			copied.push(compName);
		} catch (err: any) {
			console.error(`Failed to copy ${compName}.svelte:`, err);
			failed.push(compName);
		}
	}

	if (copied.length > 0) {
		//    console.log('[copyComponents] copied', copied.length)
		channel.append(`✅ Copied ${copied.join(',')} component(s) to src/lib/components`);
	}

	if (failed.length > 0) {
		//    console.log('[copyComponents] failed', failed.length)
		channel.append(`⚠️ Failed to copy: ${failed.join(', ')}`);
	}
	if (existed.length > 0) {
		//    console.log('[copyComponents] Already existed', existed.length)
		channel.append(`⚠️ Already existed: ${existed.join(', ')}`);
	}
}
