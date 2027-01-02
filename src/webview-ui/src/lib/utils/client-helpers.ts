// import { type TPosition } from '$lib/types/tooltip-args'
import { tick } from 'svelte';
export function autoScrollBottom(node: HTMLElement, _length: number) {
	const scroll = async () => {
		await tick();
		// console.log({
		// 	scrollHeight: node.scrollHeight,
		// 	clientHeight: node.clientHeight,
		// 	scrollTop: node.scrollTop
		// });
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
export const phoneFormat = 'in format xxx-xxx-xxxx, ext. xx';
export const VALID_EVENTS = [
	'Enter',
	'input',
	'change',
	'keyup',
	'keypress',
	'keydown',
	'blur',
	'focus',
	'paste',
	'mouseenter',
	'mouseleave',
] as const;
// created object should have the following properties
const attrNames = ['"name": ', '"type": ', '"isArray": ', '"isOptional": ', '"attrs": '];
// create an object with attrNames with attribute values
export function stringToFieldObject(line: string) {
	if (!line) {
		return null;
	}
	// non-boolean attributes must be quotted for JSON
	function w(ix: number, el: string | boolean): string | boolean {
		const q = [0, 1, 4].includes(ix) ? '"' : '';
		if (typeof el === 'string') {
			el = el.replace(/"/g, "'");
		}
		return `\t\t${attrNames[ix % 5]}${q}${el}${q},\n\t`;
	}
	const raw = attrArrayOptional(line.match(/\s*(\w+):?\s*(\w+)(\[\])?(\?)?\s*([@a-zA-Z0-9_():\[\]'", \t]*)?/)).reduce(
		(acc, el, ix) => {
			return ((acc as string) = (acc as string) + w(ix, el));
		},
		'\t{\n\t'
	);
	// return JSON.parse(raw.slice(0,-3)+'\n\t}')
	return JSON.parse((raw as string).slice(0, -3) + '\n\t}');
}

export function anyMissing(anObject: Record<string, any>): boolean {
	// Matches empty string, whitespace-only, '0', 'null', or 'undefined'
	const missingRegex = /^(\s*|0|null|undefined)$/;

	return Object.values(anObject).some((val) => missingRegex.test(String(val)));
}

export const sixHash = (line?: unknown) => {
	const a = (Math.random() * 46656) | 0;
	const b = (Math.random() * 46656) | 0;
	return a.toString(36).slice(-3) + b.toString(36).slice(-3);
};

export function isEmpty<T extends object>(obj: T) {
	console.log('isEmpty', JSON.stringify(obj));
	try {
		return Object.keys(obj).length === 0;
	} catch (err: unknown) {
		handleTryCatch(err, 'isEmpty');
	}
}

// returning tuple has the following type
export type TupleFieldAttrs = [string, string, boolean, boolean, string];
// returns an array of attribute values as quotted if non-booleans
export function attrArrayOptional(match: string[] | null): TupleFieldAttrs {
	if (!match) {
		return ['', '', false, false, ''];
	}
	// match is RegExpMatchArray object; we skip the first item with .slice(1,...)
	// as it holds the whole search string. We return an array of attributes
	return [...match.slice(1, 3), match[3] === '[]', match[4] === '?', match[5]] as TupleFieldAttrs;
}
export type TInputElState = {
	isFocused: boolean;
	isDirty: boolean;
	placeholder: string;
	reformat: string;
};

export function formatPhoneNumber(value: string, s: TInputElState): string {
	console.log('formatPhoneNumber', value);
	// just appended ', ext. ' from extansion
	if (value.endsWith('ext. ')) {
		console.log('save .ext ');
		return value;
	}
	console.log('no .ext ');
	let dialCode = '';
	const m = value.trim().match(/[^-\s ]+/g);
	if (m && m[0].startsWith('+')) {
		dialCode = m.splice(0, 1)[0].trim();
		value = m.join('');
	}

	const digits = value.replace(/\D/g, '');
	const mainDigits = digits.slice(0, 10);
	const extDigits = digits.slice(10, 15);

	let formatted = mainDigits;

	// Progressive formatting: append dash as soon as 3 or 6 digits are reached
	if (mainDigits.length >= 6) {
		formatted = `${mainDigits.slice(0, 3)}-${mainDigits.slice(3, 6)}-${mainDigits.slice(6)}`;
	} else if (mainDigits.length >= 3) {
		formatted = `${mainDigits.slice(0, 3)}-${mainDigits.slice(3)}`;
	}

	// Handle extension triggering
	if ((digits.length === 10 && value.includes(', ext. ')) || extDigits.length > 0) {
		formatted += `, ext. ${extDigits}`;
	}

	s.reformat = '';
	// has a trailing space if added ', ext. '
	return dialCode ? dialCode + ' ' + formatted : formatted;
	// return formatted
}
export function capitalize(str: string): string {
	return str.toLowerCase().replace(/(^|\s)\p{L}/gu, (char) => char.toUpperCase());
}
export function toggleUpperLower(str: string): string {
	return str === str.toUpperCase() ? capitalize(str) : str.toUpperCase();
}

// export const setTextColor = (varName: string, color: string) => {
//   try {
//     if (document) {
//       const root = document.querySelector(':root') as HTMLElement;
//       if (root) {
//         root.style.setProperty(varName, color);
//       }
//     }
//   } catch (err) {
//     console.log('setTextColor', err);
//   }
// };

export const setCssVarColor = (varName: string, color: string) => {
	if (document) {
		document.documentElement.style.setProperty(varName, color);
		// setTextColor('--MESSAGE-COLOR', color === 'red' ? 'pink' : color);
	}
};
/* radio and checkbox list can accept new entry if in the following format
    'Brasilian French-Roast Coffee Melitta': 'Melitta',
    'Milka Chocolate Lila': ['Lila', true],
*/
export function isValidListFormat(input: string): boolean {
	const pattern = /["'](.+)['"]\s*["'](.+)['"]\s*,?\s*(\w+)\]?/;
	// /^(?:'([^'\\]|\\.)*'|"([^"\\]|\\.)*")\s*:\s*(?:(?:'([^'\\]|\\.)*'|"([^"\\]|\\.)*")|\[\s*(?:'([^'\\]|\\.)*'|"([^"\\]|\\.)*")\s*,\s*(?:true|false)\s*\])$/;
	return pattern.test(input.trim().replace(/[\[\]:]/g, ''));
}
export function isTPosition(anchor: any): { x: number; y: number } | boolean {
	let res = true;
	if ((typeof anchor !== 'object' && !Array.isArray(anchor)) || Object.keys(anchor).length !== 2 || anchor === null) {
		return false;
	} else {
		let [a, b] = Array.isArray(anchor) ? anchor : [anchor.x, anchor.y];
		if (typeof a !== 'number' || Number.isNaN(a)) {
			res = false;
		}
		if (typeof b !== 'number' || Number.isNaN(b)) {
			res = false;
		}
		return res ? { x: a, y: b } : false;
	}
}
export function isTStick(stick: any) {
	if (stick === undefined) {
		return false;
	}
	return /(left|right|above|below)/.test(stick);
}

export function isTOnCloseThrowable(onclose: any) {
	if (typeof onclose !== 'function' || onclose.length > 0) {
		throwErr('OnClose should be of type () => void');
	}
}
export function isTShowOnThrowable(showon: any) {
	if (showon === undefined) {
		return 'click';
	}
	if (!/(mouseenter|mouseleave|click)/.test(showon)) {
		throwErr('ShowOn should be mouseenter, mouseleave or click');
	}
}
export function isTHideOnThrowable(hideon: any) {
	if (hideon === undefined) {
		return 'mouseleave';
	}
	if (hideon !== 'mouseleave') {
		throwErr('HideOn should be mouseleave or undefined');
	}
	return hideon; // as only mouseout is involved
}

export function throwErr(msg: string) {
	throw new Error(msg);
}
