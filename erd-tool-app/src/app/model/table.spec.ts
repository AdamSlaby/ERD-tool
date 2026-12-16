import { Column } from './column';
import { Table } from './table';

function table(name: string, ...columns: Column[]): Table {
    const result = new Table(name);

    columns.forEach((column) => result.addColumn(column));

    return result;
}

function column(name: string, props: Partial<Column> = {}): Column {
    return Object.assign(new Column(name), props);
}

describe('Table.generateSql', () => {
    it('writes every column in order', () => {
        const person = table(
            'Person',
            column('Id', { primaryKey: true }),
            column('Name', { type: 'VARCHAR(255)' }),
        );

        expect(person.generateSql()).toBe('\n\tId INT PRIMARY KEY,\n\tName VARCHAR(255),');
    });

    it('adds the parent columns, without the parent primary key, to an inherited table', () => {
        const person = table('Person', column('Id', { primaryKey: true }), column('Name'));
        const employee = table('Employee', column('EmployeeId', { primaryKey: true }));

        employee.parent = person;

        expect(employee.generateSql()).toBe('\n\tEmployeeId INT PRIMARY KEY,\n\tName INT,');
    });

    it('follows a chain of parents', () => {
        const being = table('Being', column('BeingId', { primaryKey: true }), column('Born'));
        const person = table('Person', column('PersonId', { primaryKey: true }), column('Name'));
        const employee = table('Employee', column('EmployeeId', { primaryKey: true }));

        person.parent = being;
        employee.parent = person;

        expect(employee.generateSql()).toBe(
            '\n\tEmployeeId INT PRIMARY KEY,\n\tName INT,\n\tBorn INT,',
        );
    });

    it('setAbstract drops the primary key, and a child still inherits the other columns', () => {
        const person = table('Person', column('Id', { primaryKey: true }), column('Name'));
        const employee = table('Employee', column('EmployeeId', { primaryKey: true }));

        employee.parent = person;
        person.setAbstract();

        expect(person.isAbstract).toBe(true);
        expect(person.generateSql()).toBe('\n\tName INT,');
        expect(employee.generateSql()).toBe('\n\tEmployeeId INT PRIMARY KEY,\n\tName INT,');
    });

    it('setAbstract a second time makes the table concrete again, without the primary key back', () => {
        const person = table('Person', column('Id', { primaryKey: true }), column('Name'));

        person.setAbstract();
        person.setAbstract();

        expect(person.isAbstract).toBe(false);
        expect(person.generateSql()).toBe('\n\tName INT,');
    });
});
