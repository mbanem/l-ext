// src/webview-ui/src/lib/utils/flags.svelte.ts
import { DEFAULT_FLAGS, flagKeys, type GlobalStateSchema, type HostMessage } from '../../../../lib/global-flags';

export { flagKeys };

export const appFlags = $state<GlobalStateSchema>({ ...DEFAULT_FLAGS });

export function syncFlagsFromMessage(msg: Partial<HostMessage>): void {
	if (msg.flags) {
		Object.assign(appFlags, msg.flags);
	}
}
