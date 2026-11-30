import { useState } from 'react'
import { useAuth } from '../context/AuthContext'

// بتظهر لو الإيميل ده إيميل الأدمن بس لسه مش متفعّل.
// التفعيل شرط علشان محدش يقدر يسجل بإيميلك ويبقى أدمن (قواعد Firestore بتتحقق منه برضه).
export default function VerifyEmail() {
  const { user, resendVerification, refreshUser, logout } = useAuth()
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const resend = async () => {
    setBusy(true)
    const res = await resendVerification()
    setMsg(res.ok ? '📧 بعتنا رسالة تفعيل جديدة، شوفي الإنبوكس والسبام.' : res.error)
    setBusy(false)
  }

  const check = async () => {
    setBusy(true)
    await refreshUser()
    setBusy(false)
    setMsg('لسه الإيميل مش متفعّل. اضغطي على الرابط في الرسالة الأول.')
  }

  return (
    <section className="auth-wrap container">
      <div className="auth glass">
        <div className="logo auth-logo">LUM<span>E</span>N</div>
        <h1 className="auth-title">فعّلي حساب الأدمن 👑</h1>
        <p className="muted center">
          بعتنا رسالة تفعيل على <b dir="ltr">{user.email}</b>. اضغطي على الرابط اللي فيها، وبعدين ارجعي هنا واضغطي «تحقّقت».
        </p>
        <button className="btn btn-block" onClick={check} disabled={busy}>تحقّقت، ادخليني</button>
        <button className="btn btn-block btn-ghost" onClick={resend} disabled={busy}>إعادة إرسال الرسالة</button>
        {msg && <div className="mail-note">{msg}</div>}
        <button className="link-btn center" onClick={logout}>تسجيل الخروج</button>
      </div>
    </section>
  )
}
