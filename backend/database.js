const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const dbPath = path.resolve(__dirname, 'cinema.db');
const sqlPath = path.resolve(__dirname, 'database.sql');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        // Ensure tables exist and seed data
        db.get("SELECT count(*) as count FROM sqlite_master WHERE type='table' AND name='Movies'", (err, row) => {
            if (row && row.count === 0) {
                console.log('Initializing database tables and seed data...');
                const sqlScript = fs.readFileSync(sqlPath, 'utf8');
                db.exec(sqlScript, (err) => {
                    if (err) {
                        console.error('Error executing database.sql:', err.message);
                    } else {
                        console.log('Database initialized successfully.');
                    }
                });
            } else {
                console.log('Database already initialized.');
            }
        });
    }
});

module.exports = db;
