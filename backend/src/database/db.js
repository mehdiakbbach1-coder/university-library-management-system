const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const defaultDatabasePath = path.join(__dirname, '../../data/library.sqlite');
const databasePath = process.env.LIBRARY_DB_PATH || defaultDatabasePath;

function openDatabase() {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });

  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(databasePath, (error) => {
      if (error) {
        reject(error);
        return;
      }

      db.run('PRAGMA foreign_keys = ON', (pragmaError) => {
        if (pragmaError) {
          db.close();
          reject(pragmaError);
          return;
        }

        resolve(db);
      });
    });
  });
}

module.exports = { databasePath, openDatabase };
