// l-ext/app.d.ts (No top-level imports — safe for BOTH extension host & webview!)
declare global {
	interface String {
		capitalize(): string;
	}

	interface Number {
		times(callback: (index: number) => void): void;
	}

	var log: typeof console.log;

	type TCheckboxGroup<T extends string = string> =
		import('./src/webview-ui/src/lib/utils/checkbox-group.svelte.js').CheckboxGroup<T>;
	type TLabelValueSelected = { label: string; value: string; selected?: boolean };
	type TCROptionItem = string | TLabelValueSelected;

	type TDB_KEYS = readonly ['provider', 'user', 'password', 'host', 'port', 'database'];
	type RecordFromKeys<T extends readonly PropertyKey[], V> = Record<T[number], V>;
	type TDBAttrs = Record<TDB_KEYS[number], string>;

	type TAppSettings = Record<string, boolean>;

	type Field = {
		name: string;
		type: string;
		isArray: boolean;
		isOptional: boolean;
		isDataEntry: boolean;
		attrs?: string;
		permissions?: string;
	};
	type EnumName = string;

	type ModelName = string;
	type Models = Record<string, Model>;

	type Model = {
		fields: Field[];
		attrs?: string[];
		permissions?: string;
		routeName?: string;
	};

	type RouteName = string;
	type RouteAndPermissions = { permissions: string; routeName: string };
	type SelectedModel = Model | RouteAndPermissions;
	type SelectedModels = Map<RouteName, SelectedModel>;
	type ModelOrRoutePermissions = Record<ModelName, Model | RouteAndPermissions>;
	type Components = string[];
	type Payload = Record<string, SelectedModels | Models | ModelOrRoutePermissions | Components | string>;
	type TEnum = Record<string, string>;
	type TEnums = Record<string, TEnum>;
	type TCallbackFunc = (() => void) | undefined;

	type TPaths = {
		root: import('vscode').Uri;
		env: import('vscode').Uri;
		pending: import('vscode').Uri;
		schema: import('vscode').Uri;
		migrations: import('vscode').Uri;
		notVerified: import('vscode').Uri;
		components: import('vscode').Uri;
	};

	type DbParams = Record<string, string | number>;
	type DbEls = Record<string, HTMLElement | undefined>;

	type TCreatePageProps = {
		routeName: string;
		model: Model;
	};
	type PageKey = 'OrmOne' | 'OrmThree' | 'AppStructure';
	type TResult = { success: boolean; error?: string };
	type TCommandResult<TF extends boolean = false> = {
		success: TF;
		code: number;
		stdout: string;
		stderr: string;
		command: string;
		args: string[];
		error?: Error;
	};

	type TStick = 'top' | 'above' | 'right' | 'below' | 'down' | 'left';
}

export {};
