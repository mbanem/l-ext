import * as vscode from 'vscode';
import * as path from 'path';

type FCFile = string | vscode.Uri;
type FCFiles = FCFile | readonly FCFile[];

// dual file/file path
type FCEntry = {
	uri: vscode.Uri;
	fileName: string;
};

export class FC {
	private static _enabled = false;
	// basename as a key and value as file dual type
	private static _files = new Map<string, FCEntry>();
	private static root: vscode.Uri;

	static get enabled(): boolean {
		return FC._enabled;
	}

	static set enabled(value: boolean) {
		FC._enabled = value;
	}

	static initialize(root: vscode.Uri) {
		this.root = root;
	}
	// -------- file representations --------
	static get uris(): ReadonlySet<vscode.Uri> {
		// return uris
		return new Set([...FC._files.values()].map((f) => f.uri));
	}

	static get fileNames(): ReadonlySet<string> {
		// return filenames
		return new Set([...FC._files.values()].map((f) => f.fileName));
	}

	// -------- register files --------
	static set files(files: FCFiles) {
		const items = Array.isArray(files) ? files : [files];

		for (const file of items) {
			const uri = typeof file === 'string' ? vscode.Uri.joinPath(this.root, file) : file;

			const entry: FCEntry = {
				uri,
				fileName: path.basename(uri.fsPath),
			};
			const fileName = path.basename(uri.fsPath);
			// map uses filename as a key and a value is filename dual type
			FC._files.set(fileName, entry);
		}
		FC._enabled = true;
	}

	// -------- enable and register --------
	// TODO what if FC.files is not empty
	static set allowe(files: FCFiles) {
		FC.files = files;
		FC.enabled = true;
	}

	// -------- lookup --------

	static isAllowed(uri: FCFile): boolean {
		if (!FC._enabled) {
			return false;
		}

		return (
			FC._files.has(uri as string) ||
			[...FC._files.values()].some((f) => f.fileName === path.basename((uri as vscode.Uri).fsPath))
		);
	}

	// -------- clear --------

	static remove(uri: FCFile): string | null {
		if (uri instanceof String) {
			FC._files.delete(uri as string);
			return uri as string;
		} else {
			const fileName = path.basename((uri as vscode.Uri).fsPath);
			FC._files.delete(fileName);
			return fileName;
		}
		return null;
	}
	static clear(): void {
		FC._files.clear();
		FC._enabled = false;
	}
}
