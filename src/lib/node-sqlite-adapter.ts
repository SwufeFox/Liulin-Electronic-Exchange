import { DatabaseSync } from "node:sqlite";
import {
  ColumnTypeEnum,
  DriverAdapterError,
  type ArgType,
  type ColumnType,
  type ConnectionInfo,
  type IsolationLevel,
  type SqlDriverAdapter,
  type SqlMigrationAwareDriverAdapterFactory,
  type SqlQuery,
  type SqlQueryable,
  type SqlResultSet,
  type Transaction,
  type TransactionOptions,
} from "@prisma/driver-adapter-utils";

type SqliteArg = null | number | bigint | string | Uint8Array;
type SqliteRow = unknown[];

function mapArg(arg: unknown, type: ArgType | undefined): SqliteArg {
  if (arg === null || arg === undefined) return null;

  switch (type?.scalarType) {
    case "int":
      return typeof arg === "string" ? Number.parseInt(arg, 10) : Number(arg);
    case "bigint":
      return typeof arg === "bigint" ? arg : BigInt(String(arg));
    case "float":
    case "decimal":
      return typeof arg === "string" ? Number.parseFloat(arg) : Number(arg);
    case "boolean":
      return arg ? 1 : 0;
    case "datetime":
      if (arg instanceof Date) return arg.toISOString().replace("Z", "+00:00");
      if (typeof arg === "string") {
        return new Date(arg).toISOString().replace("Z", "+00:00");
      }
      return String(arg);
    case "json":
      return JSON.stringify(arg);
    case "bytes":
      return typeof arg === "string" ? Buffer.from(arg, "base64") : (arg as Uint8Array);
    default:
      if (typeof arg === "boolean") return arg ? 1 : 0;
      if (arg instanceof Uint8Array) return arg;
      return arg as SqliteArg;
  }
}

function mapDeclType(declared: string | null | undefined): ColumnType | null {
  switch (String(declared ?? "").toUpperCase()) {
    case "DECIMAL":
      return ColumnTypeEnum.Numeric;
    case "FLOAT":
      return ColumnTypeEnum.Float;
    case "DOUBLE":
    case "DOUBLE PRECISION":
    case "NUMERIC":
    case "REAL":
      return ColumnTypeEnum.Double;
    case "TINYINT":
    case "SMALLINT":
    case "MEDIUMINT":
    case "INT":
    case "INTEGER":
    case "SERIAL":
    case "INT2":
      return ColumnTypeEnum.Int32;
    case "BIGINT":
    case "UNSIGNED BIG INT":
    case "INT8":
      return ColumnTypeEnum.Int64;
    case "DATETIME":
    case "TIMESTAMP":
      return ColumnTypeEnum.DateTime;
    case "TIME":
      return ColumnTypeEnum.Time;
    case "DATE":
      return ColumnTypeEnum.Date;
    case "BOOLEAN":
      return ColumnTypeEnum.Boolean;
    case "JSONB":
      return ColumnTypeEnum.Json;
    case "BLOB":
      return ColumnTypeEnum.Bytes;
    case "TEXT":
    case "CLOB":
    case "CHARACTER":
    case "VARCHAR":
    case "VARYING CHARACTER":
    case "NCHAR":
    case "NATIVE CHARACTER":
    case "NVARCHAR":
      return ColumnTypeEnum.Text;
    default:
      return null;
  }
}

function inferColumnType(value: unknown): ColumnType {
  if (typeof value === "bigint") return ColumnTypeEnum.Int64;
  if (typeof value === "number") return ColumnTypeEnum.UnknownNumber;
  if (typeof value === "string") return ColumnTypeEnum.Text;
  if (typeof value === "boolean") return ColumnTypeEnum.Boolean;
  if (value instanceof Uint8Array) return ColumnTypeEnum.Bytes;
  return ColumnTypeEnum.Int32;
}

class SqliteMutex {
  private tail: Promise<void> = Promise.resolve();

  async acquire(): Promise<() => void> {
    let release: () => void = () => {};
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const previous = this.tail;
    this.tail = previous.then(() => next);

    await previous;

    let released = false;
    return () => {
      if (released) return;
      released = true;
      release();
    };
  }
}

function toDriverError(error: unknown): never {
  const value = error as { code?: string; errcode?: number; message?: string };
  const message = String(value?.message ?? error ?? "SQLite error");
  const extendedCode = Number(value?.errcode ?? (value?.code === "ERR_SQLITE_ERROR" ? 1 : 1));

  if (message.startsWith("no such table")) {
    throw new DriverAdapterError({
      kind: "TableDoesNotExist",
      table: message.split(": ").at(1),
    });
  }

  if (extendedCode === 2067 || extendedCode === 1555) {
    const raw = message.split("constraint failed: ").at(1) ?? "";
    const fields = raw
      .split(", ")
      .map((item) => item.split(".").pop())
      .filter((item): item is string => Boolean(item));
    throw new DriverAdapterError({
      kind: "UniqueConstraintViolation",
      constraint: fields.length > 0 ? { fields } : undefined,
    });
  }

  if (extendedCode === 1299) {
    throw new DriverAdapterError({
      kind: "NullConstraintViolation",
      constraint: { foreignKey: {} },
    });
  }

  if (extendedCode === 787) {
    throw new DriverAdapterError({
      kind: "ForeignKeyConstraintViolation",
      constraint: { foreignKey: {} },
    });
  }

  throw new DriverAdapterError({
    kind: "sqlite",
    extendedCode,
    message,
  });
}

class NodeSqliteQueryable implements SqlQueryable {
  readonly provider = "sqlite" as const;
  readonly adapterName = "node:sqlite";

  protected readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  async queryRaw(query: SqlQuery): Promise<SqlResultSet> {
    try {
      const statement = this.db.prepare(query.sql);
      statement.setReturnArrays(true);
      const args = query.args.map((arg, index) => mapArg(arg, query.argTypes[index]));

      if (statement.columns().length === 0) {
        statement.run(...args);
        return { columnNames: [], columnTypes: [], rows: [] };
      }

      const rawRows = statement.all(...args) as unknown as SqliteRow[];
      const columns = statement.columns();
      const columnNames = columns.map((column) => column.name);
      const columnTypes = columns.map((column, index) => {
        const declared = mapDeclType(column.type);
        if (declared !== null) return declared;
        const sample = rawRows.find((row) => row[index] !== null && row[index] !== undefined)?.[index];
        return sample === undefined ? ColumnTypeEnum.Int32 : inferColumnType(sample);
      });

      return {
        columnNames,
        columnTypes,
        rows: rawRows.map((row) => Array.from(row)),
      };
    } catch (error) {
      toDriverError(error);
    }
  }

  async executeRaw(query: SqlQuery): Promise<number> {
    try {
      const statement = this.db.prepare(query.sql);
      const args = query.args.map((arg, index) => mapArg(arg, query.argTypes[index]));
      const result = statement.run(...args);
      return Number(result.changes);
    } catch (error) {
      toDriverError(error);
    }
  }
}

class NodeSqliteTransaction extends NodeSqliteQueryable implements Transaction {
  readonly options: TransactionOptions = { usePhantomQuery: false };

  private readonly releaseCallback: () => void;

  constructor(db: DatabaseSync, release: () => void) {
    super(db);
    this.releaseCallback = release;
  }

  async commit(): Promise<void> {
    this.releaseCallback();
  }

  async rollback(): Promise<void> {
    this.releaseCallback();
  }

  async createSavepoint(name: string): Promise<void> {
    await this.executeRaw({ sql: `SAVEPOINT ${name}`, args: [], argTypes: [] });
  }

  async rollbackToSavepoint(name: string): Promise<void> {
    await this.executeRaw({ sql: `ROLLBACK TO ${name}`, args: [], argTypes: [] });
  }

  async releaseSavepoint(name: string): Promise<void> {
    await this.executeRaw({ sql: `RELEASE SAVEPOINT ${name}`, args: [], argTypes: [] });
  }
}

export type NodeSqliteAdapterConfig = {
  url: string;
};

export class NodeSqliteAdapterFactory implements SqlMigrationAwareDriverAdapterFactory {
  readonly provider = "sqlite" as const;
  readonly adapterName = "node:sqlite";
  private readonly mutex = new SqliteMutex();

  private readonly config: NodeSqliteAdapterConfig;

  constructor(config: NodeSqliteAdapterConfig) {
    this.config = config;
  }

  connect(): Promise<SqlDriverAdapter> {
    return Promise.resolve(new NodeSqliteAdapter(this.config.url, this.mutex));
  }

  connectToShadowDb(): Promise<SqlDriverAdapter> {
    return Promise.resolve(new NodeSqliteAdapter(":memory:", this.mutex));
  }
}

class NodeSqliteAdapter extends NodeSqliteQueryable implements SqlDriverAdapter {
  private readonly mutex: SqliteMutex;

  constructor(url: string, mutex: SqliteMutex) {
    super(new DatabaseSync(url.replace(/^file:/, "")));
    this.mutex = mutex;
    this.db.exec("PRAGMA foreign_keys = ON");
    this.db.exec("PRAGMA journal_mode = WAL");
  }

  async executeScript(script: string): Promise<void> {
    try {
      this.db.exec(script);
    } catch (error) {
      toDriverError(error);
    }
  }

  async startTransaction(isolationLevel?: IsolationLevel): Promise<Transaction> {
    if (isolationLevel && isolationLevel !== "SERIALIZABLE") {
      throw new DriverAdapterError({
        kind: "InvalidIsolationLevel",
        level: isolationLevel,
      });
    }

    const release = await this.mutex.acquire();
    try {
      this.db.exec("BEGIN");
      return new NodeSqliteTransaction(this.db, release);
    } catch (error) {
      release();
      toDriverError(error);
    }
  }

  getConnectionInfo(): ConnectionInfo {
    return {
      supportsRelationJoins: false,
      maxBindValues: 999,
    };
  }

  async dispose(): Promise<void> {
    this.db.close();
  }
}