// Stands in for expo-sqlite in Jest: the same calls, on the SQLite that Node brings along.
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

class Database {
  private readonly db: DatabaseSync;
  constructor(name: string) { this.db = new DatabaseSync(name); }
  async execAsync(sql: string) { this.db.exec(sql); }
  async runAsync(sql: string, ...values: SQLInputValue[]) {
    const { changes, lastInsertRowid } = this.db.prepare(sql).run(...values);
    return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) };
  }
  async getAllAsync(sql: string, ...values: SQLInputValue[]) { return this.db.prepare(sql).all(...values).map((row) => ({ ...row })); }
  async getFirstAsync(sql: string, ...values: SQLInputValue[]) { const row = this.db.prepare(sql).get(...values); return row ? { ...row } : null; }
  async withTransactionAsync(task: () => Promise<void>) {
    this.db.exec("BEGIN");
    try { await task(); this.db.exec("COMMIT"); } catch (e) { this.db.exec("ROLLBACK"); throw e; }
  }
  async closeAsync() { this.db.close(); }
}

export const openDatabaseAsync = async (name: string) => new Database(name);
