export class RadioGroup<T extends string = string> {
	readonly options: readonly T[];
	selected = $state<T | undefined>(undefined);
	private readonly initial: T | undefined;

	constructor(options: readonly T[], initialValue?: T) {
		this.options = options;
		this.initial = initialValue;
		this.reset();
	}

	get hasSelection(): boolean {
		return this.selected !== undefined;
	}

	get isEmpty(): boolean {
		return this.selected === undefined;
	}

	is(value: T): boolean {
		return this.selected === value;
	}

	select(value: T): void {
		this.selected = value;
	}

	clear(): void {
		this.selected = undefined;
	}

	reset(): void {
		this.selected = this.initial;
	}
	joinValues(separator = ' '): string {
		return [...this.options].join(separator);
	}
}
