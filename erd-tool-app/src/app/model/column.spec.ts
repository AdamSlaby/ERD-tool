import { Column } from './column';

function column(name: string, props: Partial<Column> = {}): Column {
    return Object.assign(new Column(name), props);
}

describe('Column.generateSql', () => {
    it('writes the name and type of a new column (type INT by default)', () => {
        expect(column('Age').generateSql()).toBe('\n\tAge INT,');
    });

    it.each([
        [{ primaryKey: true }, '\n\tId INT PRIMARY KEY,'],
        [{ unique: true }, '\n\tId INT UNIQUE,'],
        [{ notNull: true }, '\n\tId INT NOT NULL,'],
        [{ unique: true, notNull: true }, '\n\tId INT UNIQUE NOT NULL,'],
        [{ type: 'VARCHAR(255)' }, '\n\tId VARCHAR(255),'],
    ])('with %j writes %j', (props, expected) => {
        expect(column('Id', props).generateSql()).toBe(expected);
    });
});
