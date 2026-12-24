// Stands in for expo-sqlite in the browser: the same calls, on SQLite in the page's memory (sql.js). A copy lies in the browser's own
// storage, so that the library is still there after "a restart of the app", which is a reload of the page.
const kept = (name) => `look ${name}`;
const text = (bytes) => { let all = ""; for (let i = 0; i < bytes.length; i += 32768) all += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(all); };
const bytes = (all) => Uint8Array.from(atob(all), (letter) => letter.charCodeAt(0));
const engine = globalThis.initSqlJs({ locateFile: (file) => `/look/${file}` });

class Database {
  constructor(name, db) { this.databasePath = `/databases/${name}`; this.name = name; this.db = db; this.inside = false; }
  keep() {
    if (this.inside || this.name === ":memory:") return;
    localStorage.setItem(kept(this.name), text(this.db.export()));
    this.db.run("PRAGMA foreign_keys = ON"); // sql.js forgets it after every export
  }
  rows(sql, values) {
    const query = this.db.prepare(sql);
    try {
      query.bind(values.flat().map((value) => (typeof value === "boolean" ? Number(value) : value)));
      const all = [];
      while (query.step()) all.push(query.getAsObject());
      return all;
    } finally { query.free(); }
  }
  async execAsync(sql) { this.db.exec(sql); this.keep(); }
  async runAsync(sql, ...values) {
    this.rows(sql, values);
    const changes = this.db.getRowsModified();
    const [{ id }] = this.rows("SELECT last_insert_rowid() AS id", []);
    this.keep();
    return { changes, lastInsertRowId: id };
  }
  async getAllAsync(sql, ...values) { return this.rows(sql, values); }
  async getFirstAsync(sql, ...values) { return this.rows(sql, values)[0] ?? null; }
  async withTransactionAsync(task) {
    this.db.exec("BEGIN");
    this.inside = true;
    try { await task(); this.db.exec("COMMIT"); } catch (e) { this.db.exec("ROLLBACK"); throw e; } finally { this.inside = false; }
    this.keep();
  }
  async closeAsync() { this.db.close(); }
}

export const defaultDatabaseDirectory = "/databases";
export async function openDatabaseAsync(name) {
  const SQL = await engine;
  const old = localStorage.getItem(kept(name));
  return new Database(name, new SQL.Database(old ? bytes(old) : undefined));
}
export async function deleteDatabaseAsync(name) { localStorage.removeItem(kept(name)); }
