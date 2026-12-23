import { SvelteSet } from 'svelte/reactivity';

export class CheckboxGroup<T extends string = string> {
	readonly options: readonly T[];
	readonly selected = new SvelteSet<T>();
	private readonly initial: readonly T[];

	constructor(options: readonly T[], initialSelected: readonly T[] = []) {
		this.options = options;
		this.initial = [...initialSelected];
		this.reset();
	}

	get count(): number {
		return this.selected.size;
	}

	get isEmpty(): boolean {
		return this.selected.size === 0;
	}

	get isAllSelected(): boolean {
		return this.options.length > 0 && this.selected.size === this.options.length;
	}

	get array(): T[] {
		return [...this.selected];
	}

	has(value: T): boolean {
		return this.selected.has(value);
	}

	isOnly(value: T): boolean {
		return this.selected.size === 1 && this.selected.has(value);
	}

	add(value: T): void {
		this.selected.add(value);
	}

	delete(value: T): boolean {
		return this.selected.delete(value);
	}

	toggle(value: T, force?: boolean): void {
		const shouldSelect = force ?? !this.selected.has(value);
		if (shouldSelect) {
			this.selected.add(value);
		} else {
			this.selected.delete(value);
		}
	}

	setChecked(value: T, checked: boolean): void {
		this.toggle(value, checked);
	}

	selectAll(): void {
		for (const opt of this.options) {
			this.selected.add(opt);
		}
	}

	clear(): void {
		this.selected.clear();
	}

	reset(): void {
		this.selected.clear();
		for (const item of this.initial) {
			this.selected.add(item);
		}
	}

	join(separator = ' '): string {
		return [...this.selected].join(separator);
	}
	joinOpt(separator = ' '): string {
		return [...this.options].join(separator);
	}
}
