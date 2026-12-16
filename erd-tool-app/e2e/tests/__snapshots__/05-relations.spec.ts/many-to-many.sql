
CREATE TABLE IF NOT EXISTS Author (
	ColumnId INT PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS Book (
	ColumnId INT PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS Book_Author (
	Book_ColumnId INT NOT NULL,
	Author_ColumnId INT NOT NULL,
	PRIMARY KEY (Book_ColumnId, Author_ColumnId)
);
ALTER TABLE Book_Author ADD CONSTRAINT fk_Book_Author_Book_ColumnId FOREIGN KEY (Book_ColumnId) REFERENCES Book(ColumnId);

ALTER TABLE Book_Author ADD CONSTRAINT fk_Book_Author_Author_ColumnId FOREIGN KEY (Author_ColumnId) REFERENCES Author(ColumnId);

