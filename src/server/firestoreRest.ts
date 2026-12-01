import { resolveFirebaseConfig } from './firebaseAuthVerify.js';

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

function buildHeaders(idToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (idToken) {
    headers['Authorization'] = `Bearer ${idToken}`;
  }
  return headers;
}

export const firestoreRest = {
  async listCollection(collectionName: string, idToken?: string, pageSize: number = 300): Promise<FirestoreDocument[]> {
    const docs: FirestoreDocument[] = [];
    let pageToken: string | undefined;

    do {
      const url = new URL(`${getBaseUrl()}/${encodeURIComponent(collectionName)}`);
      url.searchParams.set('pageSize', String(pageSize));
      if (pageToken) {
        url.searchParams.set('pageToken', pageToken);
      }

      const res = await fetch(url.toString(), {
        method: 'GET',
        headers: buildHeaders(idToken)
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
    } while (pageToken);

    return docs;
  },

  async getDocument(collectionName: string, docId: string, idToken?: string): Promise<FirestoreDocument | null> {
    const url = `${getBaseUrl()}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: buildHeaders(idToken)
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

    const res = await fetch(url.toString(), {
      method: 'PATCH',
      headers: buildHeaders(idToken),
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
    const res = await fetch(url, {
      method: 'DELETE',
      headers: buildHeaders(idToken)
    });
    if (!res.ok && res.status !== 404) {
      const text = await res.text();
      throw new Error(`Firestore delete ${collectionName}/${docId} failed (${res.status}): ${text}`);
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

    const res = await fetch(commitUrl, {
      method: 'POST',
      headers: buildHeaders(idToken),
      body: JSON.stringify({ writes: formattedWrites })
    });

    if (!res.ok) {
      const text = await res.text();
      const err: any = new Error(`Firestore atomic commit failed (${res.status}): ${text}`);
      err.status = res.status;
      throw err;
    }
  }
};
