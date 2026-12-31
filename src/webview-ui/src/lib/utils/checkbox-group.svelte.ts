// Its instance holds all checkbox values as keys and
// kepps their status exposing some methods and properties
// for managing the selected list of checkboxes
import { SvelteSet } from 'svelte/reactivity';

export class CheckboxGroup<T extends string = string> {
	readonly options: readonly T[];
	readonly selected = new SvelteSet<T>();
	private readonly initial: readonly T[];

	constructor(options: readonly T[], initialSelected: readonly T[] = []) {
		this.options = options;
		this.initial = [...initialSelected];
		this.resetToInitial();
	}

	get countSelected(): number {
		return this.selected.size;
	}

	get noSelected(): boolean {
		return this.selected.size === 0;
	}

	get isAllSelected(): boolean {
		return this.options.length > 0 && this.selected.size === this.options.length;
	}

	get array(): T[] {
		return [...this.selected];
	}

	get checked(): T[] {
		return [...this.selected];
	}

	has(checkbox: T): boolean {
		return this.selected.has(checkbox);
	}

	isOnly(checkbox: T): boolean {
		return this.selected.size === 1 && this.selected.has(checkbox);
	}

	addOne(checkbox: T): void {
		this.selected.add(checkbox);
	}

	addManu(checkboxes: T[]): void {
		for (const checkbox of checkboxes) {
			this.selected.add(checkbox);
		}
	}
	delete(checkbox: T): boolean {
		return this.selected.delete(checkbox);
	}

	toggleState(checkbox: T): void {
		if (this.selected.has(checkbox)) {
			this.selected.delete(checkbox);
		} else {
			this.selected.add(checkbox);
		}
	}

	setChecked(checkbox: T) {
		this.selected.add(checkbox);
	}
	setState(checkbox: T, checked: boolean): void {
		if (checked) {
			this.selected.delete(checkbox);
		} else {
			this.selected.add(checkbox);
		}
	}

	setSelectAll(): void {
		for (const opt of this.options) {
			this.selected.add(opt);
		}
	}

	clear(): void {
		this.selected.clear();
	}

	resetToInitial(): void {
		this.selected.clear();
		for (const item of this.initial) {
			this.selected.add(item);
		}
	}

	joinSelected(separator = ' '): string {
		return [...this.selected].join(separator);
	}
	joinOptions(separator = ' '): string {
		return [...this.options].join(separator);
	}
}
