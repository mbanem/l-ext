export type LogLine = [text: string, id: string];
export type MessageContainer = {
	node_modules: LogLine[];
	devDependencies: LogLine[];
	dependencies: LogLine[];
	'Prisma ORM': LogLine[];
};
// Action to auto-scroll to the bottom when the list length changes
export function autoScrollBottom(node: HTMLElement, _length: number) {
	const scroll = () => {
		node.scrollTop = node.scrollHeight;
	};

	// Initial scroll on mount
	scroll();

	return {
		update() {
			// Defer scroll to ensure DOM has painted new elements and scrollHeight is accurate
			requestAnimationFrame(scroll);
		},
	};
}

let container: MessageContainer | undefined = undefined;

function isLogLine(arg: LogLine | LogLine[]): arg is LogLine {
	return arg.length === 2 && typeof arg[0] === 'string' && typeof arg[1] === 'string';
}

export function setContainer(cnt: MessageContainer) {
	container = cnt;
	messageToContainer('dependencies', ['bcrypt', 'bcryptkey']);
	messageToContainer('devDependencies', [
		['vite', 'viteKey'],
		['lint', 'lintkey'],
	]);
	messageToContainer('node_modules', [
		['pg', 'pgkey'],
		['prettier', 'prettierkey'],
		['typescript', 'typescriptkey'],
		['svelte', 'sveltekey'],
		['gideon', 'gideonkey'],
		['univeke', 'univekekey'],
		['output', 'outputkey'],
		['statistics', 'statistics'],
		['redene', 'redene'],
		['santopago', 'santopago'],
		['relentnes', 'relentnes'],
	]);
	messageToContainer('Prisma ORM', [
		['prisma/adapter', 'adapterkey'],
		['prisma/internals', 'internalskey'],
		['esbuild', 'esbuildkey'],
		['related', 'related'],
		['quantum', 'quantumkey'],
		['foreign', 'foreignkey'],
		['anoton', 'anotonkey'],
		['devere', 'deverekey'],
		['gideon', 'gideonkey'],
		['univeke', 'univekekey'],
		['output', 'outputkey'],
		['statistics', 'statistics'],
		['redene', 'redene'],
		['santopago', 'santopago'],
	]);
}

export function messageToContainer(category: keyof MessageContainer, entry: LogLine | LogLine[]): void {
	if (!container) {
		return;
	}
	if (isLogLine(entry)) {
		container[category].push(entry);
	} else {
		entry.forEach((item) => {
			// @ts-expect-error on already verified item
			container[category].push(item);
		});
	}
}
