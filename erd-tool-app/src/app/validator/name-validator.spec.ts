import { NameValidator } from './name-validator';

describe('NameValidator', () => {
	describe('validate', () => {
		it('accepts letters, digits, dollar and underscore', () => {
			expect(NameValidator.validate('Valid_name$1')).toBe(true);
		});

		it('accepts a name of 63 characters and rejects one of 64', () => {
			expect(NameValidator.validate('a'.repeat(63))).toBe(true);
			expect(NameValidator.validate('a'.repeat(64))).toBe(false);
		});

		it.each(['my column', 'my-column', 'zażółć', 'name;', ''])('rejects %j', (name) => {
			expect(NameValidator.validate(name)).toBe(false);
		});

		it.each(['select', 'SELECT', 'SeLeCt', 'table'])('rejects the reserved word %j', (name) => {
			expect(NameValidator.validate(name)).toBe(false);
		});
	});

	describe('isNameReserved', () => {
		it.each(['select', 'SELECT', 'SeLeCt', 'varchar'])('is true for %j in any letter case', (name) => {
			expect(NameValidator.isNameReserved(name)).toBe(true);
		});

		it.each(['selection', 'ColumnId', 'Entity'])('is false for %j', (name) => {
			expect(NameValidator.isNameReserved(name)).toBe(false);
		});
	});

	describe('errorOf', () => {
		it.each([
			['', 'required'],
			['a'.repeat(64), 'maxLength'],
			['my column', 'pattern'],
			['SeLeCt', 'reservedWord'],
			['Valid_name$1', null],
		])('%j -> %s', (name, error) => {
			expect(NameValidator.errorOf(name)).toBe(error);
		});

		it('reports the length before the characters when a name breaks both rules', () => {
			expect(NameValidator.errorOf('ł'.repeat(64))).toBe('maxLength');
		});
	});
});
