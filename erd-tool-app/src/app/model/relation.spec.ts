import { Relation } from './relation';

// Stand-ins for mxgraph cells: generateSql only reads value.name and value.type. mxgraph is
// not loaded in unit tests, so a real mxCell cannot be made here.
const cell = (name: string, type = 'INT'): mxCell =>
  ({ value: { name, type } }) as unknown as mxCell;

describe('Relation.generateSql (many to many)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-01-01T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('writes a join table and a foreign key to each table', () => {
    const relation = new Relation({
      firstTable: cell('Book'),
      secondTable: cell('Author'),
      firstPrimaryKey: cell('ColumnId'),
      secondPrimaryKey: cell('ColumnId'),
    });

    expect(relation.generateSql()).toBe(
      '\nCREATE TABLE IF NOT EXISTS Book_Author(\n' +
        '\tBook_ColumnId INT NOT NULL,\n' +
        '\tAuthor_ColumnId INT NOT NULL,\n' +
        '\tPRIMARY KEY(Book_ColumnId, Author_ColumnId)\n' +
        ');\n' +
        'ALTER TABLE Book_Author ADD CONSTRAINT 1704110399990_ID FOREIGN KEY (Book_ColumnId) REFERENCES Book(ColumnId);\n\n' +
        'ALTER TABLE Book_Author ADD CONSTRAINT 1704110400000_ID FOREIGN KEY (Author_ColumnId) REFERENCES Author(ColumnId);\n\n',
    );
  });

  it('takes the column types from the two primary keys', () => {
    const relation = new Relation({
      firstTable: cell('Book'),
      secondTable: cell('Author'),
      firstPrimaryKey: cell('Isbn', 'VARCHAR(13)'),
      secondPrimaryKey: cell('Id', 'BIGINT'),
    });

    expect(relation.generateSql()).toContain(
      '\tBook_Isbn VARCHAR(13) NOT NULL,\n\tAuthor_Id BIGINT NOT NULL,\n',
    );
  });
});
