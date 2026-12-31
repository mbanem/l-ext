// src/lib/global-flags.ts
export const flagKeys = {
	postgresFound: 'l-ext.postgresFound',
	packagesInstalled: 'l-ext.packagesInstalled',
	schemaVerified: 'l-ext.schemaVerified',
	lastWorkspacePath: 'l-ext.lastWorkspacePath',
} as const;

export type FlagKey = (typeof flagKeys)[keyof typeof flagKeys];

export type GlobalStateSchema = {
	[flagKeys.postgresFound]: boolean;
	[flagKeys.packagesInstalled]: boolean;
	[flagKeys.schemaVerified]: boolean;
	[flagKeys.lastWorkspacePath]: string;
};

// Single source of truth for default values (also drives getAllFlags)
export const DEFAULT_FLAGS: GlobalStateSchema = {
	[flagKeys.postgresFound]: false,
	[flagKeys.packagesInstalled]: false,
	[flagKeys.schemaVerified]: false,
	[flagKeys.lastWorkspacePath]: '',
};

// Shared message shape sent from Extension Host -> Webview
export type HostMessage = {
	command: string;
	flags: GlobalStateSchema;
	payload?: unknown;
};
