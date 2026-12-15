              
CREATE TABLE IF NOT EXISTS Author (
	ColumnId INT PRIMARY KEY,
	ColumnName VARCHAR(255) UNIQUE
);

CREATE TABLE IF NOT EXISTS Book (
	ColumnId INT PRIMARY KEY,
	ColumnName VARCHAR(255)
);

            