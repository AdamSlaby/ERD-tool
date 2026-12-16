import { Column } from './column';
import { ForeignKey } from './foreign-key';
import { Table } from './table';

const tableCell = (table: Table): mxCell => new mxCell(table);
const columnCell = (name: string): mxCell => new mxCell(new Column(name));

describe('ForeignKey.generateSql', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2024-01-01T12:00:00Z'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('names the constraint after the time the foreign key was created', () => {
        const foreignKey = new ForeignKey({
            referenceTable: tableCell(new Table('Author')),
            referenceColumn: columnCell('ColumnId'),
            sourceTable: tableCell(new Table('Book')),
            column: columnCell('ColumnId_FK'),
        });

        vi.setSystemTime(new Date('2025-06-01T00:00:00Z'));

        expect(foreignKey.generateSql()).toBe(
            'ALTER TABLE Book ADD CONSTRAINT 1704110400000_ID FOREIGN KEY (ColumnId_FK) REFERENCES Author(ColumnId);\n\n',
        );
    });

    it('uses the current names of the cells', () => {
        const book = new Table('Book');
        const foreignKey = new ForeignKey({
            referenceTable: tableCell(new Table('Author')),
            referenceColumn: columnCell('ColumnId'),
            sourceTable: tableCell(book),
            column: columnCell('ColumnId_FK'),
        });

        book.name = 'Novel';

        expect(foreignKey.generateSql()).toContain('ALTER TABLE Novel ');
    });
});
