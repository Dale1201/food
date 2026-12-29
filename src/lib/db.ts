import type { FoodDetail } from './types';

type SqlParam = string | number | null;

export interface Db {
  /** Foods the user typed in. `getFood` and `searchFoods` add them; anything that queries SQL leaves them out. */
  custom?: readonly FoodDetail[];
  /** `T` states the columns the SQL selects. Named params are written `@name` in the SQL and `name` here. */
  all<T>(sql: string, params?: SqlParam[] | Record<string, SqlParam>): T[];
}

export async function openDb(bytes: Uint8Array): Promise<Db> {
  const { default: init } = await import('@sqlite.org/sqlite-wasm');
  const { capi, oo1, wasm } = await init();
  const db = new oo1.DB();
  const flags = capi.SQLITE_DESERIALIZE_FREEONCLOSE | capi.SQLITE_DESERIALIZE_READONLY;
  db.checkRc(capi.sqlite3_deserialize(db.pointer!, 'main', wasm.allocFromTypedArray(bytes), bytes.length, bytes.length, flags));
  // Reads the schema, so a file that is not a food database fails here and not in the first query.
  db.selectValue('SELECT count(*) FROM foods');
  return {
    all: <T>(sql: string, params: SqlParam[] | Record<string, SqlParam> = []) => {
      const bind = Array.isArray(params) ? params : Object.fromEntries(Object.entries(params).map(([k, v]) => [`@${k}`, v]));
      return db.selectObjects(sql, Object.keys(bind).length ? bind : undefined) as T[];
    },
  };
}
