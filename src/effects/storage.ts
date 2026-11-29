import type { AppState, QueuedDefectReport, Role } from '../core/types'

const STATE_KEY = 'garansiku:state:v1'
const QUEUE_LS_KEY = 'garansiku:offline-queue:v1'
const DB_NAME = 'garansiku'
const DB_VERSION = 1
const STORE = 'kv'
const QUEUE_IDB_KEY = 'offlineQueue'

const ROLES: readonly Role[] = ['BUYER', 'DEVELOPER', 'BTN']

function getLocalStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

function isQueueItem(v: unknown): v is QueuedDefectReport {
  return (
    isRecord(v) &&
    typeof v.queueId === 'string' &&
    typeof v.sipetrukId === 'string' &&
    isRecord(v.draft) &&
    isRecord(v.pin) &&
    isFiniteNum(v.capturedAt) &&
    isRecord(v.photo) &&
    typeof v.photo.hash64 === 'string' &&
    isFiniteNum(v.queuedAt)
  )
}

function parseQueue(raw: unknown): QueuedDefectReport[] | null {
  return Array.isArray(raw) && raw.every(isQueueItem) ? raw : null
}

/** Structural check so corrupt or outdated storage never reaches the reducer. */
function isAppState(v: unknown): v is AppState {
  if (!isRecord(v)) return false
  return (
    typeof v.activeRole === 'string' &&
    (ROLES as readonly string[]).includes(v.activeRole) &&
    typeof v.activeSipetrukId === 'string' &&
    Array.isArray(v.units) &&
    v.units.length > 0 &&
    Array.isArray(v.developers) &&
    Array.isArray(v.tickets) &&
    v.tickets.every((t) => isRecord(t) && typeof t.id === 'string' && isRecord(t.beforePhoto) && isRecord(t.pin)) &&
    Array.isArray(v.offlineQueue) &&
    typeof v.isOffline === 'boolean' &&
    isFiniteNum(v.clockOffsetMs) &&
    isFiniteNum(v.nextTicketSeq) &&
    isFiniteNum(v.nextQueueSeq)
  )
}

/* ---------- AppState in localStorage ---------- */

/** Saves state without `offlineQueue`, which is stored separately. */
export function saveAppState(state: AppState): boolean {
  try {
    const ls = getLocalStorage()
    if (!ls) return false
    ls.setItem(STATE_KEY, JSON.stringify({ ...state, offlineQueue: [] }))
    return true
  } catch {
    return false
  }
}

/** Synchronous load. Includes the queue only if it lives in the localStorage fallback. */
export function loadAppState(): AppState | null {
  try {
    const ls = getLocalStorage()
    const raw = ls?.getItem(STATE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isAppState(parsed)) return null
    const queue = loadQueueFromLocalStorage() ?? []
    return { ...parsed, offlineQueue: queue }
  } catch {
    return null
  }
}

export function clearAppState(): void {
  try {
    getLocalStorage()?.removeItem(STATE_KEY)
  } catch {
    // ignore
  }
}

/* ---------- offlineQueue: IndexedDB with localStorage fallback ---------- */

function loadQueueFromLocalStorage(): QueuedDefectReport[] | null {
  try {
    const raw = getLocalStorage()?.getItem(QUEUE_LS_KEY)
    return raw ? parseQueue(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

function saveQueueToLocalStorage(queue: readonly QueuedDefectReport[]): boolean {
  try {
    const ls = getLocalStorage()
    if (!ls) return false
    if (queue.length === 0) ls.removeItem(QUEUE_LS_KEY)
    else ls.setItem(QUEUE_LS_KEY, JSON.stringify(queue))
    return true
  } catch {
    return false
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('indexedDB unavailable'))
        return
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        try {
          if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE)
        } catch (e) {
          reject(e)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error ?? new Error('indexedDB open failed'))
      req.onblocked = () => reject(new Error('indexedDB blocked'))
    } catch (e) {
      reject(e)
    }
  })
}

async function idbGet(key: string): Promise<unknown> {
  const db = await openDb()
  try {
    return await new Promise<unknown>((resolve, reject) => {
      try {
        const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key)
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error ?? new Error('indexedDB read failed'))
      } catch (e) {
        reject(e)
      }
    })
  } finally {
    db.close()
  }
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE, 'readwrite')
        tx.objectStore(STORE).put(value, key)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error ?? new Error('indexedDB write failed'))
        tx.onabort = () => reject(tx.error ?? new Error('indexedDB write aborted'))
      } catch (e) {
        reject(e)
      }
    })
  } finally {
    db.close()
  }
}

/** Saves the queue to IndexedDB. Falls back to localStorage on any failure. */
export async function saveOfflineQueue(queue: readonly QueuedDefectReport[]): Promise<'indexedDB' | 'localStorage' | 'none'> {
  try {
    await idbSet(QUEUE_IDB_KEY, queue)
    // Drop any stale fallback copy so it cannot resurrect old items.
    saveQueueToLocalStorage([])
    return 'indexedDB'
  } catch {
    return saveQueueToLocalStorage(queue) ? 'localStorage' : 'none'
  }
}

/** Loads the queue from IndexedDB, then localStorage. Returns `[]` if nothing is stored. */
export async function loadOfflineQueue(): Promise<QueuedDefectReport[]> {
  try {
    const stored = parseQueue(await idbGet(QUEUE_IDB_KEY))
    if (stored) return stored
  } catch {
    // fall back below
  }
  return loadQueueFromLocalStorage() ?? []
}
