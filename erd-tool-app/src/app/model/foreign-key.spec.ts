import { ForeignKey } from './foreign-key';

// Stand-ins for mxgraph cells: generateSql only reads value.name. mxgraph is not loaded in
// unit tests, so a real mxCell cannot be made here.
const cell = (name: string): mxCell => ({ value: { name } }) as unknown as mxCell;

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
      referenceTable: cell('Author'),
      referenceColumn: cell('ColumnId'),
      sourceTable: cell('Book'),
      column: cell('ColumnId_FK'),
    });

    vi.setSystemTime(new Date('2025-06-01T00:00:00Z'));

    expect(foreignKey.generateSql()).toBe(
      'ALTER TABLE Book ADD CONSTRAINT 1704110400000_ID FOREIGN KEY (ColumnId_FK) REFERENCES Author(ColumnId);\n\n',
    );
  });

  it('uses the current names of the cells', () => {
    const book = { name: 'Book' };
    const foreignKey = new ForeignKey({
      referenceTable: cell('Author'),
      referenceColumn: cell('ColumnId'),
      // A stand-in cell whose table name the test changes below.
      sourceTable: { value: book } as unknown as mxCell,
      column: cell('ColumnId_FK'),
    });

    book.name = 'Novel';

    expect(foreignKey.generateSql()).toContain('ALTER TABLE Novel ');
  });
});
