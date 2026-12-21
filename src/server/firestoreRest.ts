import { createSign } from 'node:crypto';
import { resolveFirebaseConfig } from './firebaseAuthVerify.js';

/**
 * Optional privileged server credential. When FIREBASE_SERVICE_ACCOUNT (raw JSON or base64 JSON)
 * is configured, the API talks to Firestore as the service account (IAM, bypasses security rules)
 * because the Express layer already enforces auth, RBAC and booking validation. Without it the
 * end-user's Firebase ID token is forwarded and firestore.rules apply.
 */
interface ServiceAccount { client_email: string; private_key: string; token_uri?: string }
let cachedSa: ServiceAccount | null | undefined;
let cachedAccess: { token: string; exp: number } | null = null;
let inflightAccess: Promise<string> | null = null;

function loadServiceAccount(): ServiceAccount | null {
  if (cachedSa !== undefined) return cachedSa;
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  cachedSa = null;
  if (raw) {
    try {
      const json = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
      const sa = JSON.parse(json);
      if (sa.client_email && sa.private_key) {
        cachedSa = { ...sa, private_key: String(sa.private_key).replace(/\\n/g, '\n') };
      }
    } catch {
      console.warn('FIREBASE_SERVICE_ACCOUNT is set but could not be parsed; falling back to user tokens.');
    }
  }
  return cachedSa;
}

export function hasServiceAccount(): boolean {
  return loadServiceAccount() !== null;
}

async function getServiceAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccess && cachedAccess.exp - 60 > now) return cachedAccess.token;
  // Share one exchange between concurrent callers instead of stampeding the token endpoint.
  if (!inflightAccess) {
    inflightAccess = exchangeServiceAccessToken(sa, now).finally(() => {
      inflightAccess = null;
    });
  }
  return inflightAccess;
}

async function exchangeServiceAccessToken(sa: ServiceAccount, now: number): Promise<string> {
  const tokenUri = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const b64 = (o: any) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/datastore',
    aud: tokenUri,
    iat: now,
    exp: now + 3600
  })}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(sa.private_key).toString('base64url');
  const res = await fsFetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`
    })
  });
  if (!res.ok) {
    throw new Error(`Service account token exchange failed (${res.status}): ${await res.text()}`);
  }
  const json = (await res.json()) as any;
  cachedAccess = { token: json.access_token, exp: now + Number(json.expires_in || 3600) };
  return cachedAccess.token;
}

export interface FirestoreDocument {
  id: string;
  updateTime?: string;
  data: Record<string, any>;
}

function getBaseUrl(): string {
  const { projectId, databaseId } = resolveFirebaseConfig();
  const db = encodeURIComponent(databaseId || '(default)');
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${db}/documents`;
}

function toFirestoreValue(val: any): any {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(val: any): any {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    const values = val.arrayValue?.values || [];
    return values.map((v: any) => fromFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function toFields(obj: Record<string, any>): Record<string, any> {
  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

function fromDoc(docJson: any): FirestoreDocument {
  const name: string = docJson.name || '';
  const id = name.split('/').pop() || '';
  const fields = docJson.fields || {};
  const data: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields)) {
    data[k] = fromFirestoreValue(v);
  }
  return {
    id,
    updateTime: docJson.updateTime,
    data
  };
}

const REQUEST_TIMEOUT_MS = Number(process.env.FIRESTORE_TIMEOUT_MS || 10000);

/** fetch with a hard timeout so a slow Google endpoint cannot hang a serverless invocation. */
function fsFetch(url: string, init: RequestInit): Promise<Response> {
  return fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
}

async function buildHeaders(idToken?: string): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  const sa = loadServiceAccount();
  const bearer = sa ? await getServiceAccessToken(sa) : idToken;
  if (bearer) {
    headers['Authorization'] = `Bearer ${bearer}`;
  }
  return headers;
}

export const firestoreRest = {
  async listCollection(
    collectionName: string,
    idToken?: string,
    pageSize: number = 300,
    maxDocs: number = Infinity
  ): Promise<FirestoreDocument[]> {
    const docs: FirestoreDocument[] = [];
    let pageToken: string | undefined;

    do {
      const url = new URL(`${getBaseUrl()}/${encodeURIComponent(collectionName)}`);
      url.searchParams.set('pageSize', String(pageSize));
      if (pageToken) {
        url.searchParams.set('pageToken', pageToken);
      }

      const res = await fsFetch(url.toString(), {
        method: 'GET',
        headers: await buildHeaders(idToken)
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Firestore list ${collectionName} failed (${res.status}): ${text}`);
      }

      const json = (await res.json()) as any;
      if (Array.isArray(json.documents)) {
        for (const d of json.documents) {
          docs.push(fromDoc(d));
        }
      }
      pageToken = json.nextPageToken;
    } while (pageToken && docs.length < maxDocs);

    return docs;
  },

  async getDocument(collectionName: string, docId: string, idToken?: string): Promise<FirestoreDocument | null> {
    const url = `${getBaseUrl()}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;
    const res = await fsFetch(url, {
      method: 'GET',
      headers: await buildHeaders(idToken)
    });

    if (res.status === 404) {
      return null;
    }
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Firestore get ${collectionName}/${docId} failed (${res.status}): ${text}`);
    }

    const json = await res.json();
    return fromDoc(json);
  },

  async setDocument(
    collectionName: string,
    docId: string,
    data: Record<string, any>,
    idToken?: string,
    precondition?: { exists?: boolean; updateTime?: string }
  ): Promise<FirestoreDocument> {
    const url = new URL(`${getBaseUrl()}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`);
    if (precondition?.exists !== undefined) {
      url.searchParams.set('currentDocument.exists', String(precondition.exists));
    }
    if (precondition?.updateTime) {
      url.searchParams.set('currentDocument.updateTime', precondition.updateTime);
    }

    const res = await fsFetch(url.toString(), {
      method: 'PATCH',
      headers: await buildHeaders(idToken),
      body: JSON.stringify({ fields: toFields(data) })
    });

    if (!res.ok) {
      const text = await res.text();
      const err: any = new Error(`Firestore set ${collectionName}/${docId} failed (${res.status}): ${text}`);
      err.status = res.status;
      throw err;
    }

    const json = await res.json();
    return fromDoc(json);
  },

  async deleteDocument(collectionName: string, docId: string, idToken?: string): Promise<void> {
    const url = `${getBaseUrl()}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;
    const res = await fsFetch(url, {
      method: 'DELETE',
      headers: await buildHeaders(idToken)
    });
    if (!res.ok && res.status !== 404) {
      const text = await res.text();
      const err: any = new Error(`Firestore delete ${collectionName}/${docId} failed (${res.status}): ${text}`);
      err.status = res.status;
      throw err;
    }
  },

  /**
   * Executes an atomic Firestore commit with optimistic concurrency precondition
   * on the schedule lock doc plus the booking document write.
   */
  async commitDocuments(
    writes: Array<{
      collection: string;
      docId: string;
      data: Record<string, any>;
      precondition?: { exists?: boolean; updateTime?: string };
    }>,
    idToken?: string
  ): Promise<void> {
    const { projectId, databaseId } = resolveFirebaseConfig();
    const db = encodeURIComponent(databaseId || '(default)');
    const commitUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${db}/documents:commit`;
    const docPrefix = `projects/${projectId}/databases/${databaseId || '(default)'}/documents`;

    const formattedWrites = writes.map((w) => {
      const writeObj: any = {
        update: {
          name: `${docPrefix}/${w.collection}/${w.docId}`,
          fields: toFields(w.data)
        }
      };
      if (w.precondition) {
        writeObj.currentDocument = {};
        if (w.precondition.exists !== undefined) {
          writeObj.currentDocument.exists = w.precondition.exists;
        }
        if (w.precondition.updateTime) {
          writeObj.currentDocument.updateTime = w.precondition.updateTime;
        }
      }
      return writeObj;
    });

    const res = await fsFetch(commitUrl, {
      method: 'POST',
      headers: await buildHeaders(idToken),
      body: JSON.stringify({ writes: formattedWrites })
    });

    if (!res.ok) {
      const text = await res.text();
      const err: any = new Error(`Firestore atomic commit failed (${res.status}): ${text}`);
      // Firestore reports a lost optimistic-concurrency race as FAILED_PRECONDITION (400),
      // ALREADY_EXISTS (409) or ABORTED (409). Normalise all of them to 409 so callers retry.
      const isPreconditionRace = /FAILED_PRECONDITION|ALREADY_EXISTS|ABORTED/.test(text);
      err.status = isPreconditionRace ? 409 : res.status;
      throw err;
    }
  }
};
