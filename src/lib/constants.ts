// src/lib/constants.ts
export const DB_KEYS = ['provider', 'user', 'password', 'host', 'port', 'database'] as const;

export const CStick = {
	top: 'top',
	above: 'above',
	right: 'right',
	below: 'below',
	down: 'down',
	left: 'left',
} as const;

// holding app flags in context.globalState -- some of user selection
// like not to display some information pages or app coonfiguration
// settings in form of Record<string, unknown>
export const APP_SETTINGS_KEY = 'CRUD_Settings';
// all the keys should be define here in a structure
export const flagKeys = {
	postgresFound: 'l-ext.postgresFound',
	packagesInstalled: 'l-ext.packagesInstalled',
	schemaVerified: 'l-ext.schemaVerified',
	lastWorkspacePath: 'l-ext.lastWorkspacePath',
} as const;

export type FlagKey = (typeof flagKeys)[keyof typeof flagKeys];
