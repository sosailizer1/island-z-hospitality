import React from 'react'
import { useEffect, useState } from 'react'
import { Hotel, LogOut, Clock, XCircle, Loader2 } from 'lucide-react'
import { supabase } from './supabaseClient'
import AuthForm from './components/AuthForm'
import AdminView from './components/AdminView'
import TeacherView from './components/TeacherView'

export default function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setProfile(null); setLoading(false); return }
    setLoading(true)
    supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle()
      .then(({ data }) => { setProfile(data); setLoading(false) })
  }, [session])

  const logout = () => supabase.auth.signOut()

  if (loading) {
    return <div className="min-h-screen grid place-items-center text-slate-500"><Loader2 className="animate-spin" /></div>
  }
  if (!session || !profile) return <AuthForm onDone={() => supabase.auth.getSession().then(({ data }) => setSession(data.session))} />

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sky-800">
            <Hotel size={22} /> Φιλοξενία Εκπαιδευτικών
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden sm:inline text-slate-500">{profile.full_name}</span>
            <button onClick={logout} className="flex items-center gap-1 text-slate-600 hover:text-slate-900">
              <LogOut size={16} /> Αποσύνδεση
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        {profile.role === 'admin' ? (
          <AdminView />
        ) : profile.status === 'approved' ? (
          <TeacherView profile={profile} />
        ) : profile.status === 'rejected' ? (
          <Notice icon={<XCircle className="text-red-600" />} title="Η αίτησή σας απορρίφθηκε"
            text="Επικοινωνήστε με τον όμιλο για περισσότερες πληροφορίες." />
        ) : (
          <Notice icon={<Clock className="text-amber-600" />} title="Ο λογαριασμός σας αναμένει έγκριση"
            text="Θα μπορείτε να δείτε και να κλείσετε δωμάτια μόλις ελεγχθεί η Βεβαίωση Ανάληψης Υπηρεσίας σας." />
        )}
      </main>
    </div>
  )
}

function Notice({ icon, title, text }) {
  return (
    <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-lg p-6 text-center">
      <div className="flex justify-center mb-2">{icon}</div>
      <h2 className="font-semibold mb-1">{title}</h2>
      <p className="text-sm text-slate-600">{text}</p>
    </div>
  )
}
