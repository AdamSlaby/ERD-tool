import type { Column } from './column';
import type { Relation } from './relation';
import type { Table } from './table';

/** The value of an inheritance edge. */
export const INHERITANCE = 'Inheritance';

/** What an edge holds: a many-to-many relation, the inheritance marker, or nothing (a foreign key edge). */
export type EdgeValue = Relation | typeof INHERITANCE | null;

/** What a cell holds: a table (swimlane), a column, or an edge value. */
export type CellValue = Table | Column | EdgeValue;
