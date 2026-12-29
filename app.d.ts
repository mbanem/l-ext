// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
// import * as Types from '$lib/types/types';
// import { SvelteMap as SvelteMap_ } from 'svelte/reactivity';
declare global {
	export interface String {
		capitalize(): string;
	}
	export interface Number {
		// gets (callback) that recives currrent index
		times(callback: (index: number) => void): void;
	}
	var log: typeof console.log;

	export type TCheckboxGroup<T extends string = string> =
		import('$lib/utils/checkbox-group.svelte.js').CheckboxGroup<T>;
	export type TLabelValueSelected = { label: string; value: string; selected?: boolean };
	export type TCROptionItem = string | TLabelValueSelected;

	export const DB_KEYS = ['provider', 'user', 'password', 'host', 'port', 'database'] as const;
	export type TDB_KEYS = typeof DB_KEYS;
	export type RecordFromKeys<T extends readonly PropertyKey[], V> = Record<T[number], V>;
	export type TDBAttrs = Record<(typeof DB_KEYS)[number], string>;

	export type TAppSettings = Record<string, boolean>;
	export type SvelteMap<K, V> = SvelteMap_<K, V>;
	export { SvelteMap_ as SvelteMap };
	export type Field = {
		name: string;
		type: string;
		isArray: boolean;
		isOptional: boolean;
		isDataEntry: boolean;
		attrs?: string;
		permissions?: string;
	};
	// no name; it should be part of Models with their name as a key
	export type Model = {
		fields: Field[];
		attrs?: string[];
		// permissions in model not necessary in UI but server should stuff
		// them in models when def selected  models from UI
		permissions?: string;
		// ModelsHandler set it as lowercased modelName as default
		// in routName input boxes
		routeName?: string;
	};
	// checkbox and radio group component items label text and checkbox/radio value
	// export type TCROptionItem = string | { label: string; value: string };
	export type TAppSettings = Record<string, boolean>;
	export type RouteName = string;
	export type ModelName = string;
	export type EnumName = string;
	export type Models = Record<string, Model>;
	export type SelectedModel =
		| {
				routeName: string;
				permissions: string;
		  }
		| Model;
	export type SelectedModels = SvelteMap<RouteName, SelectedModel>;
	export type Components = string[];
	export type Payload = Record<string, SelectedModels | Models | Components | string>; // { route: string | null } = { route: null };
	export type TEnum = Record<string, string>;
	export type TEnums = Record<string, TEnum>;
	export type TCallbackFunc = (() => void) | undefined;
	export type TPaths = {
		root: vscode.Uri;
		env: vscode.Uri;
		pending: vscode.Uri;
		schema: vscode.Uri;
		migrations: vscode.Uri;
		notVerified: vscode.Uri;
		components: vscode.Uri;
	};
	export type DbParams = Record<string, string | number>;
	export type DbEls = Record<string, HTMLElement | undefined>;

	// props for creating +page.svelte/+page.server.ts route pager
	export type TCreatePageProps = {
		routeName: string;
		model: Model;
	};
	export type PageKey = 'OrmOne' | 'OrmThree';
	export type TResult = { success: boolean; error?: string };
	export type TCommandResult<TF extends boolean = false> = {
		success: TF;
		code: number;
		stdout: string;
		stderr: string;
		command: string;
		args: string[];
		error?: Error;
	};

	export const CStick = {
		top: 'top',
		above: 'above',
		right: 'right',
		below: 'below',
		down: 'down',
		left: 'left',
	} as const;
	export type TStick = (typeof CStick)[keyof typeof CStick];
	// export type DependencyType = 'dependencies' | 'devDependencies'
	namespace App {
		// interface Error {}
		// interface Locals {
		// 	user: Types.UserPartial;
		// }
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
