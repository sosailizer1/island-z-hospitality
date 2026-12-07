import React, { useCallback, useEffect, useState } from 'react'
import {
  Hotel,
  LogOut,
  Clock,
  XCircle,
  Loader2,
  Upload,
  Check,
  X,
  FileText,
  Trash2,
  Plus,
  BedDouble,
  CalendarCheck,
  Users,
} from 'lucide-react'
import { supabase } from './supabaseClient'
import './index.css'

const inputCls =
  'w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-600'

const STATUS_LABEL = {
  pending: 'Σε αναμονή',
  approved: 'Εγκεκριμένος',
  rejected: 'Απορρίφθηκε',
}

const STATUS_CLS = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-800',
}

// Περίοδος φιλοξενίας: 1 Νοεμβρίου – 30 Ιουνίου
function seasonBounds(now = new Date()) {
  const y = now.getFullYear()
  const m = now.getMonth()
  const startYear = m <= 5 ? y - 1 : y
  return {
    min: `${startYear}-11-01`,
    max: `${startYear + 1}-06-30`,
  }
}

function fmt(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('el-GR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function norm(s) {
  return (s || '').trim().toLocaleLowerCase('el-GR')
}

export default function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  const loadUser = useCallback(async (activeSession) => {
    setAuthError('')
    if (!activeSession?.user) {
      setSession(null)
      setProfile(null)
      setLoading(false)
      return
    }

    setSession(activeSession)
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', activeSession.user.id)
      .single()

    if (error) {
      setAuthError(error.message)
      setProfile(null)
    } else {
      setProfile(data)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      loadUser(data.session)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      loadUser(nextSession)
    })

    return () => subscription.unsubscribe()
  }, [loadUser])

  async function signOut() {
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
  }

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 text-slate-600">
        <div className="flex items-center gap-2 text-sm">
          <Loader2 size={18} className="animate-spin" /> Φόρτωση εφαρμογής...
        </div>
      </div>
    )
  }

  if (!session) {
    return (
      <AuthSection
        onDone={() => {
          setLoading(true)
          supabase.auth.getSession().then(({ data }) => loadUser(data.session))
        }}
      />
    )
  }

  if (authError) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-6 space-y-4 text-center">
          <p className="text-sm text-red-600">{authError}</p>
          <button
            onClick={signOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm bg-slate-800 text-white rounded-md"
          >
            <LogOut size={16} /> Αποσύνδεση
          </button>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-6 space-y-4 text-center">
          <p className="text-sm text-slate-700">
            Δεν βρέθηκε προφίλ χρήστη στη βάση δεδομένων.
          </p>
          <button
            onClick={signOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm bg-slate-800 text-white rounded-md"
          >
            <LogOut size={16} /> Αποσύνδεση
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-semibold text-sky-900">
            <Hotel size={20} /> Φιλοξενία Εκπαιδευτικών · Island Z
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-600 hidden sm:inline">
              {profile.full_name || session.user.email}
            </span>
            <button
              onClick={signOut}
              className="flex items-center gap-1 text-slate-700 hover:text-red-700 px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50"
            >
              <LogOut size={15} /> Έξοδος
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        {profile.role === 'admin' ? (
          <AdminSection />
        ) : profile.status === 'pending' ? (
          <div className="bg-white border border-amber-200 rounded-lg p-6 text-center space-y-2 max-w-lg mx-auto">
            <Clock className="mx-auto text-amber-600" size={28} />
            <h2 className="font-semibold">Ο λογαριασμός σας είναι σε αναμονή</h2>
            <p className="text-sm text-slate-600">
              Η αίτηση και η βεβαίωσή σας βρίσκονται υπό έλεγχο από τον διαχειριστή.
            </p>
          </div>
        ) : profile.status === 'rejected' ? (
          <div className="bg-white border border-red-200 rounded-lg p-6 text-center space-y-2 max-w-lg mx-auto">
            <XCircle className="mx-auto text-red-600" size={28} />
            <h2 className="font-semibold">Η εγγραφή σας απορρίφθηκε</h2>
            <p className="text-sm text-slate-600">
              Επικοινωνήστε με τη διαχείριση για περισσότερες πληροφορίες.
            </p>
          </div>
        ) : (
          <TeacherSection profile={profile} />
        )}
      </main>
    </div>
  )
}

function AuthSection({ onDone }) {
  const [mode, setMode] = useState('login')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [f, setF] = useState({
    email: '',
    password: '',
    full_name: '',
    phone: '',
    school: '',
  })
  const [file, setFile] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    setInfo('')
    setBusy(true)
    try {
      if (mode === 'login') {
        const { error: loginErr } = await supabase.auth.signInWithPassword({
          email: f.email,
          password: f.password,
        })
        if (loginErr) throw loginErr
        onDone()
        return
      }

      if (!file) throw new Error('Ανεβάστε τη Βεβαίωση Ανάληψης Υπηρεσίας.')
      if (file.size > 5 * 1024 * 1024) throw new Error('Το αρχείο ξεπερνά τα 5MB.')
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
        throw new Error('Επιτρέπονται μόνο PDF, JPG ή PNG.')
      }

      const cleanFullName = f.full_name.trim()
      const cleanPhone = f.phone.trim()
      const cleanSchool = f.school.trim()
      const cleanEmail = f.email.trim()

      const { data, error: signErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password: f.password,
        options: {
          data: {
            full_name: cleanFullName,
            phone: cleanPhone,
            school: cleanSchool,
          },
        },
      })
      if (signErr) throw signErr

      if (!data.session) {
        setInfo(
          'Στάλθηκε email επιβεβαίωσης. Επιβεβαιώστε το email σας και κάντε σύνδεση.'
        )
        return
      }

      const uid = data.user.id
