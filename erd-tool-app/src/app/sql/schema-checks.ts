import type { ColumnSchema, ManyToManySchema, Schema, TableSchema } from './schema';
import { columnsOf, MAX_IDENTIFIER_LENGTH, singlePrimaryKeyOf } from './sql-generator';

const DUPLICATE_NAMES = $localize`:@@check.duplicateNames:Nazwy tabel muszą być unikalne oraz nazwy kolumn w danej tabeli muszą być unikalne`;

/**
 * What stops the schema from becoming valid MySQL, as messages for the user; empty if nothing does. These are the
 * problems a diagram can reach after its relations were drawn, for example by renaming a table or changing a key.
 */
export function checkSchema(schema: Schema): string[] {
	const joinTables = joinTablesOf(schema);
	const generated = [
		...schema.tables
			.filter((table) => !table.isAbstract)
			.map((table) => ({ name: table.name, columns: columnsOf(table, schema) })),
		...joinTables,
	];
	const problems = [
		...duplicateNames(schema, { generated, joinTables }),
		...generated.flatMap((table) => tableProblems(table)),
		...schema.foreignKeys.flatMap((foreignKey) => foreignKeyProblems(schema, foreignKey)),
		...schema.manyToMany.flatMap((relation) => manyToManyProblems(schema, relation)),
	];

	return [...new Set(problems)];
}

interface GeneratedTable {
	name: string;
	columns: ColumnSchema[];
}

/** The join tables the SQL would create, with a column for each side's primary key, if it has a single one. */
function joinTablesOf(schema: Schema): GeneratedTable[] {
	return schema.manyToMany.flatMap((relation) => {
		const sides = sidesOf(schema, relation);

		if (sides === null) {
			return [];
		}

		const keys = sides.map((table) => singlePrimaryKeyOf(table));
		const columns = sides.flatMap((table, i) => {
			const key = keys[i];

			return key ? [{ ...key, name: table.name + '_' + key.name, unique: false, notNull: true }] : [];
		});

		return [{ name: sides.map((table) => table.name).join('_'), columns }];
	});
}

function sidesOf(schema: Schema, relation: ManyToManySchema): [TableSchema, TableSchema] | null {
	const first = schema.tables[relation.first];
	const second = schema.tables[relation.second];

	return first && second ? [first, second] : null;
}

/**
 * Table names across the diagram and the join tables, and column names within each table: its own columns, and in
 * a generated table the inherited ones too.
 */
function duplicateNames(
	schema: Schema,
	{ generated, joinTables }: { generated: GeneratedTable[]; joinTables: GeneratedTable[] },
): string[] {
	const tableNames = [...schema.tables, ...joinTables].map((table) => table.name);
	const columnLists = [...schema.tables.map((table) => table.columns), ...generated.map((table) => table.columns)];
	const hasDuplicate = (names: string[]): boolean => new Set(names).size !== names.length;

	if (hasDuplicate(tableNames) || columnLists.some((columns) => hasDuplicate(columns.map((column) => column.name)))) {
		return [DUPLICATE_NAMES];
	}

	return [];
}

function tableProblems(table: GeneratedTable): string[] {
	const problems: string[] = [];

	if (table.columns.length === 0) {
		problems.push($localize`:@@check.emptyTable:Tabela ${table.name}:table: nie ma żadnej kolumny`);
	}

	for (const name of [table.name, ...table.columns.map((column) => column.name)]) {
		if (name.length > MAX_IDENTIFIER_LENGTH) {
			problems.push(
				$localize`:@@check.nameTooLong:Nazwa ${name}:name: jest zbyt długa. MySQL pozwala na najwyżej ${MAX_IDENTIFIER_LENGTH}:max: znaki`,
			);
		}
	}

	return problems;
}

/** A foreign key has to point at a single-column primary key or a unique column, or MySQL refuses it. */
function foreignKeyProblems(schema: Schema, foreignKey: Schema['foreignKeys'][number]): string[] {
	const referencedTable = schema.tables.find((table) => table.name === foreignKey.referencedTable);
	const referencedColumn = referencedTable?.columns.find((column) => column.name === foreignKey.referencedColumn);

	if (referencedTable === undefined || referencedColumn === undefined) {
		return [];
	}

	if (referencedColumn.unique || singlePrimaryKeyOf(referencedTable) === referencedColumn) {
		return [];
	}

	return [
		$localize`:@@check.foreignKeyTarget:Klucz obcy ${foreignKey.table}:table:.${foreignKey.column}:column: musi wskazywać na jednokolumnowy klucz główny albo kolumnę Unique tabeli ${foreignKey.referencedTable}:referencedTable:`,
	];
}

/** Both tables of a many-to-many relation are created and have a single-column primary key for the join table. */
function manyToManyProblems(schema: Schema, relation: ManyToManySchema): string[] {
	const sides = sidesOf(schema, relation);

	if (sides === null) {
		return [];
	}

	const [first, second] = [sides[0].name, sides[1].name];
	const problems: string[] = [];

	if (sides.some((table) => table.isAbstract)) {
		problems.push(
			$localize`:@@check.manyToManyAbstract:Relacja wiele do wielu między tabelami ${first}:first: i ${second}:second:: żadna z tabel nie może być abstrakcyjna`,
		);
	}

	if (sides.some((table) => singlePrimaryKeyOf(table) === null)) {
		problems.push(
			$localize`:@@check.manyToManyKeys:Relacja wiele do wielu między tabelami ${first}:first: i ${second}:second:: obie tabele muszą mieć jednokolumnowy klucz główny`,
		);
	}

	return problems;
}
