import './globals.css'
import { AuthProvider } from '@/contexts/AuthContext'

export const metadata = {
  title: 'Easyship.Partners | Logistics Portal',
  description: 'Partner portal for managing shipments and tracking parcels',
}

// ============================================
// ROOT LAYOUT
// ============================================
// This wraps the entire application.
// AuthProvider here means ALL pages have access to auth state.
// ============================================

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="font-sans bg-gray-50 min-h-screen">
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  )
}
