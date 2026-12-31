// src/state-manager.ts
import * as vscode from 'vscode';
import { DEFAULT_FLAGS, type FlagKey, type GlobalStateSchema, type HostMessage } from './lib/global-flags';

let extContext: vscode.ExtensionContext | undefined;

export function initStateManager(context: vscode.ExtensionContext): void {
	extContext = context;
}

function getContext(): vscode.ExtensionContext {
	if (!extContext) {
		throw new Error('StateManager not initialized. Call initStateManager(context) in activate().');
	}
	return extContext;
}

export function getFlag<K extends FlagKey>(key: K): GlobalStateSchema[K] {
	return getContext().globalState.get<GlobalStateSchema[K]>(key, DEFAULT_FLAGS[key]);
}

export function setFlag<K extends FlagKey>(key: K, value: GlobalStateSchema[K]): Thenable<void> {
	return getContext().globalState.update(key, value);
}

// Builds a complete, typed snapshot of every flag in globalState
export function getAllFlags(): GlobalStateSchema {
	const snapshot = { ...DEFAULT_FLAGS };
	for (const key of Object.keys(DEFAULT_FLAGS) as FlagKey[]) {
		(snapshot as Record<FlagKey, unknown>)[key] = getFlag(key);
	}
	return snapshot;
}

// Helper that automatically attaches `flags` to every outgoing postMessage
export function postToWebview(panel: vscode.WebviewPanel, command: string, payload?: unknown): Thenable<boolean> {
	const message: HostMessage = {
		command,
		flags: getAllFlags(),
		payload,
	};
	return panel.webview.postMessage(message);
}
