/**
 * Butterbase REST client (Data API + schema apply).
 */

import { DROPPOINT_SCHEMA } from "./butterbase-schema";

const BB_URL = process.env.NEXT_PUBLIC_BUTTERBASE_URL?.replace(/\/$/, "");
const APP_ID = process.env.NEXT_PUBLIC_BUTTERBASE_ANON_KEY;
const SERVICE_KEY = process.env.BUTTERBASE_SERVICE_KEY;

let schemaReady = false;

export function isButterbaseConfigured(): boolean {
  return !!(BB_URL && APP_ID && SERVICE_KEY);
}

function apiUrl(path: string): string {
  return `${BB_URL}/v1/${APP_ID}${path}`;
}

async function bbRequest<T>(
  method: string,
  path: string,
  body?: unknown
): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method,
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Butterbase ${method} ${path} → ${res.status}: ${detail}`);
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return text ? (JSON.parse(text) as T) : (undefined as T);
}

export async function ensureSchema(): Promise<void> {
  if (!isButterbaseConfigured() || schemaReady) return;

  const current = await bbRequest<{ schema?: { tables?: Record<string, unknown> } }>(
    "GET",
    "/schema"
  );
  const tableCount = Object.keys(current?.schema?.tables ?? {}).length;
  if (tableCount >= 5) {
    schemaReady = true;
    return;
  }

  await bbRequest("POST", "/schema/apply", DROPPOINT_SCHEMA);
  schemaReady = true;
}

export async function bbList<T>(table: string, query = ""): Promise<T[]> {
  const rows = await bbRequest<T[] | { data?: T[] }>("GET", `/${table}${query}`);
  if (Array.isArray(rows)) return rows;
  return rows?.data ?? [];
}

export async function bbGet<T>(table: string, id: string): Promise<T | null> {
  try {
    return await bbRequest<T>("GET", `/${table}/${id}`);
  } catch {
    return null;
  }
}

export async function bbInsert<T>(table: string, row: Record<string, unknown>): Promise<T> {
  return bbRequest<T>("POST", `/${table}`, row);
}

export async function bbUpdate<T>(
  table: string,
  id: string,
  updates: Record<string, unknown>
): Promise<T> {
  return bbRequest<T>("PATCH", `/${table}/${id}`, updates);
}

export async function bbDelete(table: string, id: string): Promise<void> {
  await bbRequest("DELETE", `/${table}/${id}`);
}
