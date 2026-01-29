# Easyship.Partners

Logistics partner portal built with Next.js 14.

## Features

- 🔐 **Authentication** - Firebase Auth (Email/Password + Google)
- 📦 **Book Parcels** - Create new shipments
- 📋 **View Orders** - List all orders with pagination
- 🔍 **Track Parcels** - Track shipments by ID
- 🚀 **No CORS Issues** - API routes proxy all requests

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS
- **Auth**: Firebase Authentication
- **Deployment**: Vercel (recommended)

## Project Structure

```
easyship-partners/
├── app/
│   ├── api/              # API routes (proxy to external APIs)
│   │   ├── book/
│   │   ├── orders/
│   │   └── track/
│   ├── dashboard/        # Protected dashboard pages
│   │   ├── book/
│   │   ├── orders/
│   │   └── track/
│   ├── login/            # Login page
│   ├── layout.js         # Root layout
│   └── page.js           # Home (redirects)
├── components/           # Reusable components
├── contexts/             # React contexts (Auth)
├── lib/                  # Utilities (Firebase config)
└── .env.local           # Environment variables
```

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.local.example` to `.env.local` and fill in your values:

```env
# API Configuration (already set)
API_KEY=your_api_key
API_BASE_URL=https://your-api-url

# Firebase Configuration (get from Firebase Console)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

### 3. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### 4. Test Login

Until Firebase is configured, use dummy credentials:
- **Email**: Muhammad.saqib@markaz.app
- **Password**: Markaz2026

## Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a new project (or use existing)
3. Enable Authentication:
   - Go to **Authentication** > **Sign-in method**
   - Enable **Email/Password**
   - Enable **Google** (optional)
4. Get config:
   - Go to **Project Settings** > **Your apps**
   - Add a web app if needed
   - Copy the `firebaseConfig` values to `.env.local`

## Deployment (Vercel)

1. Push code to GitHub
2. Connect repo to [Vercel](https://vercel.com)
3. Add environment variables in Vercel dashboard
4. Deploy!

## Key Concepts

### API Routes (No CORS!)

Instead of calling external APIs directly from browser:
```
❌ Browser → External API (CORS blocked)
```

We proxy through Next.js API routes:
```
✅ Browser → /api/orders → External API → Browser
```

API keys stay on server, never exposed to browser.

### Authentication Flow

```
Page Load → AuthContext checks state → 
  If logged in → Show Dashboard
  If not → Redirect to Login

Login → Firebase Auth / Dummy Check →
  Success → Store state → Redirect to Dashboard
  Fail → Show error

Logout → Clear state → Redirect to Login
```

### File-based Routing

Next.js uses the folder structure for routes:
```
app/dashboard/book/page.js  →  /dashboard/book
app/dashboard/orders/page.js →  /dashboard/orders
app/api/orders/route.js     →  /api/orders
```

## Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
```
