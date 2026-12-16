import { Utility } from './utility';

// Arrow styles as the Styles.set*EdgeStyle methods set them (src/app/styles/vertex-styles.ts).
const oneToOne = { startArrow: 'none', endArrow: 'none' };
const oneToMany = { startArrow: 'oneToMany', endArrow: 'none' };
const manyToMany = { startArrow: 'oneToMany', endArrow: 'oneToMany' };
const inheritance = { startArrow: 'none', endArrow: 'block' };

describe('Utility', () => {
    it('getSqlRelation writes an ALTER TABLE ... FOREIGN KEY statement', () => {
        expect(
            Utility.getSqlRelation({
                table: 'Book',
                column: 'ColumnId_FK',
                referencedTable: 'Author',
                referencedColumn: 'ColumnId',
                constraint: '1704110400000',
            }),
        ).toBe(
            'ALTER TABLE Book ADD CONSTRAINT 1704110400000_ID FOREIGN KEY (ColumnId_FK) REFERENCES Author(ColumnId);\n\n',
        );
    });

    it.each([
        ['one to one', oneToOne, true],
        ['one to many', oneToMany, false],
        ['many to many', manyToMany, false],
        ['inheritance', inheritance, false],
    ])('isOneToOneRelation: %s -> %s', (_, style, expected) => {
        expect(Utility.isOneToOneRelation(style)).toBe(expected);
    });

    it.each([
        ['one to one', oneToOne, false],
        ['one to many', oneToMany, false],
        ['many to many', manyToMany, true],
        ['inheritance', inheritance, false],
    ])('isManyToManyRelation: %s -> %s', (_, style, expected) => {
        expect(Utility.isManyToManyRelation(style)).toBe(expected);
    });

    it.each([
        ['one to one', oneToOne, false],
        ['one to many', oneToMany, false],
        ['many to many', manyToMany, false],
        ['inheritance', inheritance, true],
    ])('isInheritanceRelation: %s -> %s', (_, style, expected) => {
        expect(Utility.isInheritanceRelation(style)).toBe(expected);
    });
});
