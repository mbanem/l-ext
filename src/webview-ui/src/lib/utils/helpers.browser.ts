export const handleTryCatch = (err: unknown, info?: string) => {
	const msg = err instanceof Error ? err.message : String(err);
	console.log(info, msg);
};

export function modelNamesSet(models: Models): Set<string> {
	let set = new Set<string>();
	Object.entries(models).forEach(([modelName]) => {
		set.add(modelName);
	});
	return set;
}

export function modelsWithPermissions(models: Models) {
	return Object.entries(models)
		.filter(([_, model]) => Boolean(model.permissions?.trim()))
		.map(([name]) => name)
		.join(', ');
}

export type RoutePermissions = { permissions: string; routeName: string };
export type ModelOrRoutePermissions = Record<ModelName, Model | RoutePermissions>;

export function exportedModels(models: Models, modelNames: string[]): ModelOrRoutePermissions {
	const includedSet = new Set(modelNames);

	return Object.fromEntries(
		Object.entries(models).map(([name, model]) => {
			if (includedSet.has(name)) {
				return [name, model];
			}

			const routePerm: RoutePermissions = {
				permissions: model.permissions ?? '',
				routeName: model.routeName ?? name.toLowerCase(),
			};

			return [name, routePerm];
		})
	);
}

export function anyMissing(anObject: Record<string, any>): boolean {
	// Matches empty string, whitespace-only, '0', 'null', or 'undefined'
	const missingRegex = /^(\s*|0|null|undefined)$/;

	return Object.values(anObject).some((val) => missingRegex.test(String(val)));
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
export const capitalize = (str: string) => {
	const spaceUpper = (su: string) => {
		// getting _string so return ' String' with a leading space
		return ` ${su[1]?.toUpperCase()}`;
	};
	let s = str[0]?.toUpperCase() + str.slice(1);
	return (
		s
			.replace(/\b[a-z](?=[a-z]{2})/g, (char) => char.toUpperCase())
			// snake_string_format replace _ with space
			.replace(/(_\w)/, spaceUpper)
	);
};

export const sixHash = () => {
	const a = (Math.random() * 46656) | 0;
	const b = (Math.random() * 46656) | 0;
	return a.toString(36).slice(-3) + b.toString(36).slice(-3);
};

// export const vscode =
// 	// @ts-expect-error
// 	typeof acquireVsCodeApi !== 'undefined'
// 		? // @ts-expect-error
// 			acquireVsCodeApi()
// 		: {
// 				postMessage: (msg: any) => {
// 					console.log(`[DEV] ${msg.command} in progress...`);
// 					setTimeout(() => {
// 						console.log(`${msg.command} is done`, msg.payload ?? 'with no payload');
// 					}, 3000);
// 				},
// 			};
// src/webview-ui/src/lib/utils/helpers.browser.ts

type VsCodeApi = {
	postMessage(msg: any): void;
	getState(): any;
	setState(state: any): void;
};

// We cache the API instance to prevent the "acquireVsCodeApi can only be called once" error
// during Vite HMR or multiple imports.
let cachedApi: VsCodeApi | null = null;

export function getVSCodeApi(): VsCodeApi {
	if (cachedApi) {
		return cachedApi;
	}

	// @ts-expect-error - acquireVsCodeApi is injected globally by VSCode
	if (typeof acquireVsCodeApi !== 'undefined') {
		// @ts-expect-error
		cachedApi = acquireVsCodeApi();
	} else {
		// --- BROWSER MOCK ENVIRONMENT ---
		cachedApi = {
			postMessage: (msg: any) => {
				console.log(`[DEV Mock] ➡️ Sending to extension:`, msg);

				// Simulate the extension processing the request and replying
				setTimeout(() => {
					console.log(`[DEV Mock] ⬅️ Extension replied to: ${msg.command}`);

					// Dispatch a 'message' event so your Svelte components
					// can actually test their window.addEventListener('message') logic!
					window.dispatchEvent(
						new MessageEvent('message', {
							data: {
								command: `${msg.command}_response`,
								payload: `Mock data for ${msg.command}`,
							},
						})
					);
				}, 500);
			},
			getState: () => {
				console.log('[DEV Mock] getState() called');
				return null; // Or return some mock state object
			},
			setState: (state: any) => {
				console.log('[DEV Mock] setState() called with:', state);
			},
		};
	}

	return cachedApi as VsCodeApi;
}

// Export the instance directly for easy importing
export const vscode = getVSCodeApi();
