// The native half of expo-sqlite for the pretend phone, on the SQLite that Node brings along. The JavaScript half is the real one:
// only so do the stories meet its habits, such as two transactions at once that spoil each other.
import { mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type SQLInputValue, type StatementSync } from "node:sqlite";

type Values = Record<string, SQLInputValue>;
type Row = unknown[];
/** Does a piece of native work, one after the other. After the phone was switched off it never answers */
export type Work = <T>(job: () => T) => Promise<T>;

export function nativeSqlite(folder: string, work: Work) {
  /** One connection for each file, however often it is opened. The real module does the same */
  const open = new Map<string, { db: DatabaseSync; users: number }>();

  class NativeDatabase {
    private own: DatabaseSync | undefined;
    constructor(readonly databasePath: string, private readonly options: { useNewConnection?: boolean } = {}) {}

    get db(): DatabaseSync {
      const db = this.own ?? open.get(this.databasePath)?.db;
      if (!db) throw new Error("Access to closed resource");
      return db;
    }
    initSync() {
      // Foreign keys are off until the app switches them on, as on a phone
      const make = () => new DatabaseSync(this.databasePath, { enableForeignKeyConstraints: false });
      if (this.options.useNewConnection) { this.own = make(); return; }
      const known = open.get(this.databasePath);
      if (known) known.users++;
      else open.set(this.databasePath, { db: make(), users: 1 });
    }
    closeSync() {
      const known = open.get(this.databasePath);
      if (this.own) this.own.close();
      else if (known && --known.users === 0) { known.db.close(); open.delete(this.databasePath); }
    }
    execSync(sql: string) { this.db.exec(sql); }
    prepareSync(statement: NativeStatement, sql: string) { statement.take(this.db.prepare(sql)); }
    isInTransactionSync() { return this.db.isTransaction; }

    initAsync() { return work(() => this.initSync()); }
    closeAsync() { return work(() => this.closeSync()); }
    execAsync(sql: string) { return work(() => this.execSync(sql)); }
    prepareAsync(statement: NativeStatement, sql: string) { return work(() => this.prepareSync(statement, sql)); }
    isInTransactionAsync() { return work(() => this.isInTransactionSync()); }
  }

  class NativeStatement {
    private made: StatementSync | undefined;
    private rows: Iterator<unknown> | undefined;

    take(statement: StatementSync) { statement.setReturnArrays(true); this.made = statement; }
    private get statement(): StatementSync {
      if (!this.made) throw new Error("Access to closed resource");
      return this.made;
    }
    /** The first row only, as the real one does. The JavaScript half asks for the others */
    runSync(on: NativeDatabase, plain: Values, blobs: Values, inOrder: boolean) {
      this.resetSync();
      const values: Values = { ...plain, ...blobs };
      const given = inOrder ? Object.keys(values).sort((a, b) => Number(a) - Number(b)).map((place) => values[place] ?? null) : [values as unknown as SQLInputValue];
      const { db } = on;
      let firstRowValues: Row = [];
      if (this.statement.columns().length) {
        this.rows = this.statement.iterate(...given);
        firstRowValues = this.stepSync() ?? [];
      } else {
        this.statement.run(...given);
      }
      const { changes, row } = db.prepare("SELECT changes() AS changes, last_insert_rowid() AS row").get() as { changes: number; row: number };
      return { changes, lastInsertRowId: row, firstRowValues };
    }
    stepSync(): Row | null {
      const step = this.rows?.next();
      return step && !step.done ? step.value as Row : null;
    }
    getAllSync(): Row[] {
      const all: Row[] = [];
      for (let row = this.stepSync(); row; row = this.stepSync()) all.push(row);
      return all;
    }
    resetSync() { this.rows?.return?.(); this.rows = undefined; }
    getColumnNamesSync() { return this.statement.columns().map((column) => column.name); }
    finalizeSync() { this.resetSync(); this.made = undefined; }

    runAsync(on: NativeDatabase, plain: Values, blobs: Values, inOrder: boolean) { return work(() => this.runSync(on, plain, blobs, inOrder)); }
    stepAsync() { return work(() => this.stepSync()); }
    getAllAsync() { return work(() => this.getAllSync()); }
    resetAsync() { return work(() => this.resetSync()); }
    getColumnNamesAsync() { return work(() => this.getColumnNamesSync()); }
    finalizeAsync() { return work(() => this.finalizeSync()); }
  }

  const makeFolder = (path: string) => { mkdirSync(dirname(path), { recursive: true }); };
  const remove = (path: string) => {
    if (open.has(path)) throw new Error("Unable to delete database that is currently open");
    rmSync(path);
  };
  return {
    module: {
      defaultDatabaseDirectory: folder, bundledExtensions: {}, NativeDatabase, NativeStatement, NativeSession: class {},
      ensureDatabasePathExistsSync: makeFolder, ensureDatabasePathExistsAsync: (path: string) => work(() => makeFolder(path)),
      deleteDatabaseSync: remove, deleteDatabaseAsync: (path: string) => work(() => remove(path)),
      addListener: () => ({ remove() {} }),
    },
    /** The phone goes off: what was not yet committed is lost */
    off() {
      for (const { db } of open.values()) db.close();
      open.clear();
    },
  };
}
