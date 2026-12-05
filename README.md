# SmartHome Desk

SmartHome Desk is a production-ready smart home automation product recommendation, catalogue matching, and quotation platform built with **React, TypeScript, Vite, Tailwind CSS, Firebase Authentication, Cloud Firestore, and Firebase Storage**, ready for **GitHub** and **Cloudflare Pages** deployment.

---

## Key Capabilities

### Customer Portal (`/`)
- **Account Management**: Email/Password registration and sign-in (with optional Google Sign-In for customers) collecting Name, Phone, and Email.
- **5-Step Home Automation Wizard**:
  1. Property type (`Apartment`, `Independent house`, `Villa`, `Commercial property`), floors, and room count
  2. Room selection (`Living room`, `Bedroom`, `Kitchen`, `Bathroom`, `Balcony`, `Home theatre`, `Garden`, `Garage`, `Entire home`) + per-room automation mapping
  3. 20 automation requirement categories + custom requirements
  4. Budget range, preferred ecosystem (`Amazon Alexa`, `Google Home`, `Apple Home`, `Matter`, `No preference`), wired/wireless preference, project stage, and notes
  5. Review and Firestore submission
- **Deterministic Product Matching Engine**:
  - Matches requirements exclusively against active products in your Firestore `products` collection (never invents products, prices, or compatibility claims).
  - Separates results into **A. Best Match** (with transparent calculated compatibility %), **B. Additional Accessories** (required hubs/bridges/PoE switches from your catalogue), and **C. Alternative Products**.
  - Clearly states `"No matching product currently available in our catalogue."` when no suitable product exists.
- **Quotations & PDF Export**: Automatic hardware, accessory, installation, and tax breakdown with downloadable PDF quotations (`jsPDF`).

### Administrator Portal (`/admin`)
- **Strict Admin Authentication**: Username/Email + Password login only (no Google Sign-In on the Admin Portal). Access is enforced both by Firestore Security Rules (`admins/{uid}`) and client session verification.
- **Catalogue Management**: Full product CRUD, Firebase Storage image uploads, compatibility & accessory dependency mapping, search/filter/sort, Excel (`.xlsx`) & CSV bulk import/export, and 1-click seeding of the initial 10-category business database.
- **Product Compatibility Checker (`.xlsx`)**: Upload any `.xlsx` product workbook (or test against your Firestore catalogue) to run cross-product ecosystem conflict checks, hub/bridge dependency resolution, pairwise compatibility analysis, and customer requirement simulation—with 1-click import to Firestore.
- **Enquiry & Quotation Management**: 8-stage workflow (`New` → `Under Review` → `Products Matched` → `Quotation Prepared` → `Quotation Sent` → `Approved` / `Rejected` / `Completed`), editable quotation builder, and PDF generation.
- **Operations Dashboard**: Live metrics for total products, total customers, new enquiries, pending/approved/rejected counts, and pipeline value.

---

## 1. Local Setup

```bash
npm install
cp .env.example .env
```

Fill in `.env` with your Firebase Web App credentials (see Section 2), then start the development server:

```bash
npm run dev
```

Run type-checking and production build verification:

```bash
npm run lint
npm run build
```

---

## 2. Firebase Configuration

1. Open the [Firebase Console](https://console.firebase.google.com/) and select your project.
2. **Authentication**:
   - Go to **Build → Authentication → Sign-in method**.
   - Enable **Email/Password** (required for both Customer accounts and Administrator logins).
   - Optionally enable **Google** for Customer Portal sign-in.
   - Add your Cloudflare Pages domain (`*.pages.dev` and custom domain) under **Authentication → Settings → Authorized domains**.
3. **Create Your First Administrator Account**:
   - Go to **Authentication → Users → Add user** and create an email/password account (e.g., `admin@smarthomedesk.local` or your business email).
   - Copy the generated **User UID**.
   - Open **Firestore Database** and create a document in the `admins` collection with Document ID = `<USER_UID>`:
     ```json
     {
       "uid": "<USER_UID>",
       "username": "admin",
       "email": "admin@smarthomedesk.local",
       "displayName": "Primary Admin",
       "role": "super_admin",
       "active": true,
       "createdAt": "<Server Timestamp>",
       "updatedAt": "<Server Timestamp>"
     }
     ```
   - Alternatively, sign in to `/admin` using the configured owner email (with a verified email) and manage additional admins under **Settings → Authorized Administrators**.
4. **Deploy Security Rules**:
   - Deploy `firestore.rules` to your Firestore database and `storage.rules` to Firebase Storage:
     ```bash
     firebase deploy --only firestore:rules,storage
     ```
5. **Seed Initial Catalogue (Optional)**:
   - Sign in to `/admin` and click **Load Initial Business Catalogue** on the Overview dashboard to populate the 10 categories and 21 starter products.

---

## 3. Environment Variables

Configure these variables in `.env` locally and in **Cloudflare Pages → Settings → Environment variables**:

| Variable | Description |
| :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | `<project-id>.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Firebase Project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | `<project-id>.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Messaging Sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase Web App ID |
| `VITE_FIREBASE_DATABASE_ID` | Firestore database ID (`(default)` or custom DB ID) |
| `VITE_ADMIN_EMAIL_DOMAIN` | Optional domain appended when signing into `/admin` with a short username (default: `smarthomedesk.local`) |

---

## 4. Pushing to GitHub

```bash
git init
git add .
git commit -m "Initial commit: SmartHome Desk platform"
git branch -M main
git remote add origin https://github.com/<your-username>/smarthome-desk.git
git push -u origin main
```

A GitHub Actions CI workflow (`.github/workflows/ci.yml`) is included to automatically run TypeScript linting and Vite builds on every push and pull request.

---

## 5. Deploying to Cloudflare Pages

1. Log in to the [Cloudflare Dashboard](https://dash.cloudflare.com/) and navigate to **Workers & Pages → Create → Pages → Connect to Git**.
2. Select your `smarthome-desk` GitHub repository.
3. Configure the build settings:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Under **Environment variables (Production & Preview)**, add all `VITE_FIREBASE_*` variables listed in Section 3.
5. Click **Save and Deploy**.
6. `public/_redirects` (`/* /index.html 200`) is already included so `/admin` and nested SPA routes work cleanly on page refresh in Cloudflare Pages.
7. Add your deployed `https://<your-site>.pages.dev` domain to **Firebase Console → Authentication → Settings → Authorized domains**.
