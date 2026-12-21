# Credentials Setup (Firebase + Vercel)

Follow these steps once to get bookings, approvals and admin access working in production.

**How it works:** the browser never writes to the database itself. It calls the API (`/api/v1`). The API checks the user's login, role and booking rules, then saves to Firestore using its own **service account**. That service account is the credential you set up below.

---

## 1. Create the service account key (required)

1. Open the [Firebase Console](https://console.firebase.google.com) and select the project **`room-schedular-fc962`**.
2. Go to ⚙️ **Project settings** → **Service accounts**.
3. Click **Generate new private key**, then **Generate key**. A `.json` file downloads.

> ⚠️ This file gives full access to the database. Never commit it to Git, never paste it in chat, and never put it in a `VITE_` variable (those are sent to the browser).

The default `firebase-adminsdk-…` account already has the access it needs. You do not need to change any IAM roles.

---

## 2. Add environment variables in Vercel

Vercel → your project → **Settings** → **Environment Variables**. Add each variable for **Production** (and **Preview** if you use preview deployments).

| Variable | Required? | Value |
|---|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | **Yes** | The full contents of the downloaded JSON file. Paste it as-is (raw JSON), or base64-encode it first: `base64 -w0 key.json` |
| `ADMIN_EMAILS` | **Yes** | Comma-separated admin emails, e.g. `admin1@iitbhu.ac.in,admin2@iitbhu.ac.in` |
| `CAMPUS_TIMEZONE` | Recommended | `Asia/Kolkata` |
| `NODE_ENV` | Recommended | `production` |
| `CORS_ORIGIN` | Optional | Only if the frontend runs on a different domain than the API |
| `GEMINI_API_KEY` | Optional | Turns on AI room suggestions. Without it, a built-in scoring method is used |
| `FIRESTORE_TIMEOUT_MS` | Optional | Database request timeout in ms (default `10000`) |

You do **not** need to set the `VITE_FIREBASE_*` variables. They default to `firebase-applet-config.json`.
Leave the `SUPABASE_*` variables **empty**, or the app switches to Supabase instead of Firestore.

**After saving the variables, redeploy:** Deployments → latest → ⋯ → **Redeploy**. Environment variable changes only apply to new deployments.

---

## 3. Deploy the Firestore security rules

The rules protect the database if anyone tries to access it directly from a browser. Run once from the repo root (and again whenever `firestore.rules` changes):

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only firestore:rules --project room-schedular-fc962
```

`firebase.json` already points at the correct (non-default) database.

---

## 4. Allow your domain for Google sign-in

Firebase Console → **Authentication** → **Settings** → **Authorized domains** → add your Vercel domain (e.g. `smart-room-schedular.vercel.app`).

---

## 5. Check that it works

1. Open `https://<your-domain>/api/v1/health`. It should show:
   ```json
   "storageMode": "firestore",
   "firestoreAuth": "service-account"
   ```
   If it says `"user-token"`, `FIREBASE_SERVICE_ACCOUNT` is missing or not valid JSON. Re-paste it and redeploy.
2. Sign in and book **Sample Lecture Hall L-101**. It should show as confirmed.
3. From a second account, try to book the same slot. You should get a conflict message.
4. Book **Sample Systems Computing Lab C-201** (it needs approval). Then sign in with an `ADMIN_EMAILS` account and approve it from the Admin panel.
5. Cancel a booking. The slot should become free again.

## Troubleshooting

### Booking fails with "The database rejected this action for your account"

This is the most common problem. It is a setup issue, not a code bug.

**Why it happens:** Vercel has no `FIREBASE_SERVICE_ACCOUNT`, so the API saves bookings using the signed-in user's token. Firestore's security rules then block the write.

**How to confirm:** open `https://<your-domain>/api/v1/health`.

| `firestoreAuth` shows | Meaning |
|---|---|
| `"service-account"` | Setup is correct. Bookings should work |
| `"user-token"` | The key is missing or invalid. Do the fix below |

**Fix:**
1. Firebase Console → ⚙️ Project settings → **Service accounts** → **Generate new private key**.
2. Vercel → Settings → **Environment Variables**: create `FIREBASE_SERVICE_ACCOUNT` and paste the **entire** contents of the JSON file. Choose the **Production** environment.
3. Vercel → Deployments → latest → ⋯ → **Redeploy**. Saving the variable alone is not enough.
4. Open `/api/v1/health` again. It must now show `"service-account"`. Then try the booking again.

If it still shows `"user-token"`, the pasted value is not valid JSON. It must start with `{` and include the `private_key` field. Delete the variable, paste the file contents again, and redeploy.

### Still seeing the old screens after a deploy

The browser has cached the previous version. Press **Ctrl+Shift+R** (Mac: **Cmd+Shift+R**). On a phone, close the tab and open the site again.

### Other problems

| Problem | Fix |
|---|---|
| `DATABASE_PERMISSION_DENIED` | `/api/v1/health` probably shows `user-token`. Set `FIREBASE_SERVICE_ACCOUNT` correctly and redeploy |
| Admin panel says forbidden | The email is not in `ADMIN_EMAILS` (check spelling), or you did not redeploy after adding it |
| Google sign-in popup error | The domain is missing from Firebase **Authorized domains** (step 4) |
| `storageMode` shows `supabase` | Clear the `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` variables |

## If the key leaks

Firebase Console → Project settings → Service accounts → **Manage service account permissions** → open the key and **delete** it. Then generate a new key (step 1), update `FIREBASE_SERVICE_ACCOUNT` in Vercel, and redeploy.
