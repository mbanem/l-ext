// src/lib/messages.svelte.ts
export interface AppMessage {
	id: string;
	text: string;
	// type?: 'info' | 'error' | 'success';
}

class MessageStore {
	list = $state<AppMessage[]>([]);

	// addMessage(text: string, type: AppMessage['type'] = 'info') {
	addMessage(text: string) {
		this.list.push({
			id: crypto.randomUUID(),
			text,
			// type,
		});
	}

	clear() {
		this.list = [];
	}
}

// the writter couls import addMessage only, while the renderer
// should import the message coontainer instannce
export const messages = new MessageStore();
// export const addMessage = (text: string, type?: AppMessage['type']) => messages.addMessage(text, type);
// export const addMessage = (text: string) => messages.addMessage(text);
