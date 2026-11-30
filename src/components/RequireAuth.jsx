import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import VerifyEmail from './VerifyEmail'

// admin=true: الصفحة للأدمن فقط. العميل العادي بيتحوّل للرئيسية
export default function RequireAuth({ children, admin = false }) {
  const { user, isAdmin, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <section className="section container page-top center">
        <p className="muted">جاري التحميل…</p>
      </section>
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (admin && user.adminPending) return <VerifyEmail />
  if (admin && !isAdmin) return <Navigate to="/" replace />
  return children
}
