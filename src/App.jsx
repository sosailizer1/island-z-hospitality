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

function greekToLatin(str) {
  const map = {
    α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th',
    ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p',
    ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o',
    ά: 'a', έ: 'e', ή: 'i', ί: 'i', ό: 'o', ύ: 'y', ώ: 'o', ϊ: 'i', ϋ: 'y', ΐ: 'i', ΰ: 'y',
  }
  return str
    .toLowerCase()
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('')
    .replace(/[^a-z0-9.-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

function makeSafeStorageName(originalName) {
  const lastDot = originalName.lastIndexOf('.')
  const rawBase = lastDot > 0 ? originalName.slice(0, lastDot) : originalName
  const rawExt = lastDot > 0 ? originalName.slice(lastDot + 1) : ''
  const safeBase = greekToLatin(rawBase) || 'engrafo'
  const safeExt = greekToLatin(rawExt)
  return safeExt ? `${safeBase}.${safeExt}` : safeBase
}

function validateDocFile(file) {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error(`Το αρχείο "${file.name}" ξεπερνά τα 5MB.`)
  }
  if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
    throw new Error(
      `Το αρχείο "${file.name}" δεν υποστηρίζεται. Επιτρέπονται μόνο PDF, JPG ή PNG.`
    )
  }
}

async function uploadVerificationDocs(uid, files) {
  const list = Array.from(files || []).filter(Boolean)
  if (!list.length) {
    throw new Error('Επιλέξτε τουλάχιστον ένα έγγραφο (PDF, JPG ή PNG).')
  }
  list.forEach(validateDocFile)

  const uploaded = []
  for (let i = 0; i < list.length; i += 1) {
    const file = list[i]
    const safeName = makeSafeStorageName(file.name)
    const path = `${uid}/${Date.now()}-${i}-${safeName}`

    const { error: upErr } = await supabase.storage
      .from('documents')
      .upload(path, file)
    if (upErr) throw upErr

    uploaded.push({
      name: file.name,
      path,
      uploaded_at: new Date().toISOString(),
    })
  }

  return uploaded
}

function getProfileDocs(profile) {
  if (Array.isArray(profile?.documents) && profile.documents.length > 0) {
    return profile.documents
  }
  if (profile?.document_path) {
    const parts = profile.document_path.split('/')
    return [
      {
        name: parts[parts.length - 1] || 'Βεβαίωση',
        path: profile.document_path,
      },
    ]
  }
  return []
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
          <PendingScreen
            profile={profile}
            onUploaded={() => loadUser(session)}
          />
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

function PendingScreen({ profile, onUploaded }) {
  const [files, setFiles] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  const existingDocs = getProfileDocs(profile)

  async function handleUpload(e) {
    e.preventDefault()
    setErr('')
    setOk('')
    setBusy(true)
    try {
      const newlyUploaded = await uploadVerificationDocs(profile.id, files)
      const mergedDocs = [...existingDocs, ...newlyUploaded]
      const latestPath = mergedDocs[mergedDocs.length - 1]?.path || null

      const { error } = await supabase
        .from('profiles')
        .update({
          documents: mergedDocs,
          document_path: latestPath,
        })
        .eq('id', profile.id)
      if (error) throw error

      setOk(
        newlyUploaded.length > 1
          ? `Υποβλήθηκαν ${newlyUploaded.length} έγγραφα επιτυχώς.`
          : 'Το έγγραφο υποβλήθηκε επιτυχώς.'
      )
      setFiles([])
      onUploaded()
    } catch (error) {
      setErr(error.message || 'Σφάλμα κατά το ανέβασμα των εγγράφων.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="bg-white border border-amber-200 rounded-lg p-6 text-center space-y-4 max-w-lg mx-auto">
      <Clock className="mx-auto text-amber-600" size={28} />
      <div className="space-y-1">
        <h2 className="font-semibold">Ο λογαριασμός σας είναι σε αναμονή</h2>
        <p className="text-sm text-slate-600">
          {existingDocs.length > 0
            ? 'Η αίτηση και τα έγγραφά σας βρίσκονται υπό έλεγχο. Μπορείτε να προσθέσετε και επιπλέον έγγραφο αν χρειαστεί.'
            : 'Επιβεβαιώσατε το email σας. Ανεβάστε τη Βεβαίωση Ανάληψης Υπηρεσίας (ή περισσότερα έγγραφα) για έλεγχο.'}
        </p>
      </div>

      {existingDocs.length > 0 && (
        <div className="text-left bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1">
          <div className="text-xs font-medium text-slate-700">
            Υποβληθέντα έγγραφα ({existingDocs.length}):
          </div>
          <ul className="text-xs text-slate-600 space-y-1">
            {existingDocs.map((d, idx) => (
              <li key={d.path || idx} className="flex items-center gap-1.5">
                <FileText size={14} className="text-sky-800 shrink-0" />
                <span className="truncate">{d.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleUpload} className="space-y-3 text-left">
        <label className="flex items-center gap-2 border border-dashed border-slate-300 rounded-md px-3 py-3 text-sm text-slate-600 cursor-pointer hover:bg-slate-50">
          <Upload size={16} className="shrink-0" />
          <span className="truncate">
            {files.length
              ? files.map((f) => f.name).join(', ')
              : 'Επιλέξτε ένα ή περισσότερα αρχεία PDF, JPG ή PNG (έως 5MB)'}
          </span>
          <input
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png"
            className="hidden"
            onChange={(e) => setFiles(Array.from(e.target.files || []))}
          />
        </label>
        {err && <p className="text-sm text-red-600">{err}</p>}
        {ok && <p className="text-sm text-emerald-700">{ok}</p>}
        <button
          disabled={busy || files.length === 0}
          className="w-full bg-sky-800 hover:bg-sky-900 text-white rounded-md py-2 text-sm font-medium flex justify-center items-center gap-2 disabled:opacity-60"
        >
          {busy && <Loader2 size={16} className="animate-spin" />}
          {existingDocs.length > 0 ? 'Προσθήκη Εγγράφων' : 'Υποβολή Βεβαίωσης'}
        </button>
      </form>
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
  const [files, setFiles] = useState([])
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

      if (!files.length) {
        throw new Error('Ανεβάστε τη Βεβαίωση Ανάληψης Υπηρεσίας.')
      }
      files.forEach(validateDocFile)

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
          'Στάλθηκε email επιβεβαίωσης. Πατήστε τον σύνδεσμο στο email σας, κάντε σύνδεση και ανεβάστε τα έγγραφά σας.'
        )
        return
      }

      const uid = data.user.id
      const uploadedDocs = await uploadVerificationDocs(uid, files)
      const latestPath = uploadedDocs[uploadedDocs.length - 1]?.path || null

      const { error: profErr } = await supabase.from('profiles').upsert(
        {
          id: uid,
          full_name: cleanFullName,
          phone: cleanPhone,
          school: cleanSchool,
          email: cleanEmail,
          role: 'teacher',
          status: 'pending',
          documents: uploadedDocs,
          document_path: latestPath,
        },
        { onConflict: 'id' }
      )
      if (profErr) throw profErr

      onDone()
    } catch (err) {
      setError(err.message || 'Κάτι πήγε στραβά.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen grid place-items-center bg-slate-50 px-4 py-8">
      <form
        onSubmit={submit}
        className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-3"
      >
        <div className="flex items-center gap-2 text-sky-800 font-semibold text-lg">
          <Hotel size={22} /> Φιλοξενία Εκπαιδευτικών
        </div>
        <p className="text-sm text-slate-600">
          {mode === 'login'
            ? 'Συνδεθείτε στον λογαριασμό σας.'
            : 'Δημιουργήστε λογαριασμό και ανεβάστε τη βεβαίωσή σας για έγκριση.'}
        </p>

        {mode === 'register' && (
          <>
            <label className="block text-xs text-slate-600">
              Ονοματεπώνυμο
              <input
                className={`${inputCls} mt-1`}
                placeholder="π.χ. Μαρία Παπαδοπούλου"
                required
                value={f.full_name}
                onChange={set('full_name')}
              />
            </label>
            <label className="block text-xs text-slate-600">
              Τηλέφωνο επικοινωνίας
              <input
                className={`${inputCls} mt-1`}
                type="tel"
                placeholder="π.χ. 6912345678"
                required
                value={f.phone}
                onChange={set('phone')}
              />
            </label>
            <label className="block text-xs text-slate-600">
              Σχολείο υπηρεσίας
              <input
                className={`${inputCls} mt-1`}
                placeholder="π.χ. Δημοτικό Σχολείο Ζακύνθου"
                required
                value={f.school}
                onChange={set('school')}
              />
            </label>
          </>
        )}

        <label className="block text-xs text-slate-600">
          Email
          <input
            className={`${inputCls} mt-1`}
            type="email"
            placeholder="π.χ. onoma@sch.gr"
            required
            value={f.email}
            onChange={set('email')}
          />
        </label>

        <label className="block text-xs text-slate-600">
          Κωδικός πρόσβασης
          <input
            className={`${inputCls} mt-1`}
            type="password"
            placeholder="π.χ. Τουλάχιστον 6 χαρακτήρες"
            minLength={6}
            required
            value={f.password}
            onChange={set('password')}
          />
        </label>

        {mode === 'register' && (
          <div className="space-y-1">
            <span className="block text-xs text-slate-600">
              Βεβαίωση Ανάληψης Υπηρεσίας (έως 5MB ανά αρχείο)
            </span>
            <label className="flex items-center gap-2 border border-dashed border-slate-300 rounded-md px-3 py-3 text-sm text-slate-600 cursor-pointer hover:bg-slate-50">
              <Upload size={16} className="shrink-0" />
              <span className="truncate">
                {files.length
                  ? files.map((item) => item.name).join(', ')
                  : 'Επιλέξτε ένα ή περισσότερα αρχεία PDF, JPG ή PNG'}
              </span>
              <input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png"
                className="hidden"
                onChange={(e) => setFiles(Array.from(e.target.files || []))}
              />
            </label>
          </div>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}
        {info && <p className="text-sm text-emerald-700">{info}</p>}

        <button
          disabled={busy}
          className="w-full bg-sky-800 hover:bg-sky-900 text-white rounded-md py-2 text-sm font-medium flex justify-center items-center gap-2 disabled:opacity-60"
        >
          {busy && <Loader2 size={16} className="animate-spin" />}
          {mode === 'login' ? 'Σύνδεση' : 'Εγγραφή'}
        </button>

        <button
          type="button"
          className="w-full text-sm text-sky-800 hover:underline"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login')
            setError('')
            setInfo('')
          }}
        >
          {mode === 'login'
            ? 'Δεν έχετε λογαριασμό; Εγγραφή'
            : 'Έχετε λογαριασμό; Σύνδεση'}
        </button>
      </form>
    </div>
  )
}

function AdminSection() {
  const [tab, setTab] = useState('teachers')

  return (
    <div>
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setTab('teachers')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm ${
            tab === 'teachers'
              ? 'bg-sky-800 text-white'
              : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          <Users size={16} /> Εγγραφές
        </button>
        <button
          onClick={() => setTab('rooms')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm ${
            tab === 'rooms'
              ? 'bg-sky-800 text-white'
              : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          <BedDouble size={16} /> Δωμάτια
        </button>
      </div>
      {tab === 'teachers' ? <TeachersTab /> : <RoomsTab />}
    </div>
  )
}

function TeachersTab() {
  const [rows, setRows] = useState([])
  const [filter, setFilter] = useState('pending')
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'teacher')
      .order('created_at', { ascending: false })
    if (error) setErr(error.message)
    else setRows(data || [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function setStatus(id, status) {
    const { error } = await supabase
      .from('profiles')
      .update({ status })
      .eq('id', id)
    if (error) setErr(error.message)
    else load()
  }

  async function openDoc(path) {
    setErr('')
    const { data, error } = await supabase.storage
      .from('documents')
      .createSignedUrl(path, 300)
    if (error) setErr('Σφάλμα ανοίγματος εγγράφου: ' + error.message)
    else window.open(data.signedUrl, '_blank')
  }

  const shown = rows.filter((r) => filter === 'all' || r.status === filter)

  return (
    <section>
      <div className="flex gap-2 mb-3 text-sm flex-wrap">
        {['pending', 'approved', 'rejected', 'all'].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-2.5 py-1 rounded-full border ${
              filter === s
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white border-slate-300'
            }`}
          >
            {s === 'all' ? 'Όλοι' : STATUS_LABEL[s]}
          </button>
        ))}
      </div>

      {err && <p className="text-sm text-red-600 mb-2">{err}</p>}
      {shown.length === 0 && (
        <p className="text-sm text-slate-500">
          Δεν υπάρχουν εγγραφές σε αυτή την κατηγορία.
        </p>
      )}

      <ul className="space-y-2">
        {shown.map((t) => {
          const docs = getProfileDocs(t)
          return (
            <li
              key={t.id}
              className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-start justify-between gap-3"
            >
              <div className="text-sm space-y-1">
                <div className="font-medium">
                  {t.full_name || t.email || 'Εκπαιδευτικός'}
                  <span
                    className={`ml-2 text-xs px-2 py-0.5 rounded-full ${
                      STATUS_CLS[t.status] || ''
                    }`}
                  >
                    {STATUS_LABEL[t.status] || t.status}
                  </span>
                </div>
                <div className="text-slate-600">
                  Σχολείο: <strong>{t.school || '—'}</strong> · Τηλέφωνο:{' '}
                  <strong>{t.phone || '—'}</strong>
                </div>
                {t.email && (
                  <div className="text-xs text-slate-500">Email: {t.email}</div>
                )}

                {docs.length === 0 ? (
                  <div className="text-xs text-slate-500">
                    Έγγραφα: Δεν έχει υποβληθεί έγγραφο
                  </div>
                ) : (
                  <div className="pt-1 space-y-1">
                    <div className="text-xs text-slate-500">
                      Υποβληθέντα έγγραφα ({docs.length}):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {docs.map((doc, idx) => (
                        <button
                          key={doc.path || idx}
                          type="button"
                          onClick={() => openDoc(doc.path)}
                          className="inline-flex items-center gap-1 text-xs bg-sky-50 text-sky-900 border border-sky-200 hover:bg-sky-100 rounded-md px-2.5 py-1"
                        >
                          <FileText size={14} />
                          <span>{doc.name || `Έγγραφο ${idx + 1}`}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {t.status !== 'approved' && (
                  <button
                    onClick={() => setStatus(t.id, 'approved')}
                    className="flex items-center gap-1 text-sm bg-emerald-600 hover:bg-emerald-700 text-white rounded-md px-2.5 py-1.5"
                  >
                    <Check size={16} /> Έγκριση
                  </button>
                )}
                {t.status !== 'rejected' && (
                  <button
                    onClick={() => setStatus(t.id, 'rejected')}
                    className="flex items-center gap-1 text-sm bg-white border border-red-300 text-red-700 hover:bg-red-50 rounded-md px-2.5 py-1.5"
                  >
                    <X size={16} /> Απόρριψη
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function RoomsTab() {
  const season = seasonBounds()
  const empty = {
    hotel_name: '',
    name: '',
    description: '',
    capacity: '',
    available_from: season.min,
    available_to: season.max,
  }
  const [rooms, setRooms] = useState([])
  const [f, setF] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [editF, setEditF] = useState(empty)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('rooms')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) setErr(error.message)
    else setRooms(data || [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function isDuplicate(hotelName, roomName, ignoreId = null) {
    const targetHotel = norm(hotelName)
    const targetRoom = norm(roomName)
    return rooms.some(
      (r) =>
        r.id !== ignoreId &&
        norm(r.hotel_name) === targetHotel &&
        norm(r.name) === targetRoom
    )
  }

  async function add(e) {
    e.preventDefault()
    setErr('')
    if (f.available_to < f.available_from) {
      return setErr('Η ημερομηνία λήξης είναι πριν την έναρξη.')
    }
    const cleanHotel = f.hotel_name.trim()
    const cleanRoom = f.name.trim()
    if (isDuplicate(cleanHotel, cleanRoom)) {
      return setErr(
        `Διπλότυπη εγγραφή: Το δωμάτιο "${cleanRoom}" υπάρχει ήδη στο ξενοδοχείο "${cleanHotel}".`
      )
    }

    const { error } = await supabase.from('rooms').insert({
      hotel_name: cleanHotel,
      name: cleanRoom,
      room_number: cleanRoom,
      description: f.description.trim(),
      capacity: Number(f.capacity),
      available_from: f.available_from,
      available_to: f.available_to,
    })
    if (error) return setErr(error.message)
    setF(empty)
    load()
  }

  function startEdit(room) {
    setErr('')
    setEditingId(room.id)
    setEditF({
      hotel_name: room.hotel_name || '',
      name: room.name || '',
      description: room.description || '',
      capacity: room.capacity ?? '',
      available_from: room.available_from || season.min,
      available_to: room.available_to || season.max,
    })
  }

  async function saveEdit(e, id) {
    e.preventDefault()
    setErr('')
    if (editF.available_to < editF.available_from) {
      return setErr('Η ημερομηνία λήξης είναι πριν την έναρξη.')
    }
    const cleanHotel = editF.hotel_name.trim()
    const cleanRoom = editF.name.trim()
    if (isDuplicate(cleanHotel, cleanRoom, id)) {
      return setErr(
        `Διπλότυπη εγγραφή: Το δωμάτιο "${cleanRoom}" υπάρχει ήδη στο ξενοδοχείο "${cleanHotel}".`
      )
    }

    const { error } = await supabase
      .from('rooms')
      .update({
        hotel_name: cleanHotel,
        name: cleanRoom,
        room_number: cleanRoom,
        description: editF.description.trim(),
        capacity: Number(editF.capacity),
        available_from: editF.available_from,
        available_to: editF.available_to,
      })
      .eq('id', id)
    if (error) return setErr(error.message)
    setEditingId(null)
    load()
  }

  async function remove(id) {
    if (!window.confirm('Διαγραφή δωματίου;')) return
    const { error } = await supabase.from('rooms').delete().eq('id', id)
    if (error) {
      setErr('Δεν έγινε διαγραφή (ίσως υπάρχουν κρατήσεις): ' + error.message)
    } else {
      if (editingId === id) setEditingId(null)
      load()
    }
  }

  return (
    <section className="space-y-4">
      <form
        onSubmit={add}
        className="bg-white border border-slate-200 rounded-lg p-4 grid sm:grid-cols-2 gap-3"
      >
        <label className="text-xs text-slate-600 sm:col-span-2">
          Όνομα ξενοδοχείου
          <input
            className={`${inputCls} mt-1`}
            placeholder="π.χ. Ξενοδοχείο Ακρόπολις ή Mare Studios"
            required
            value={f.hotel_name}
            onChange={(e) => setF({ ...f, hotel_name: e.target.value })}
          />
        </label>

        <label className="text-xs text-slate-600">
          Όνομα / αριθμός δωματίου
          <input
            className={`${inputCls} mt-1`}
            placeholder="π.χ. Δωμάτιο 101 ή Στούντιο Α"
            required
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
          />
        </label>

        <label className="text-xs text-slate-600">
          Χωρητικότητα (άτομα)
          <input
            className={`${inputCls} mt-1`}
            type="number"
            min="1"
            placeholder="π.χ. 2 άτομα"
            required
            value={f.capacity}
            onChange={(e) => setF({ ...f, capacity: e.target.value })}
          />
        </label>

        <label className="text-xs text-slate-600 sm:col-span-2">
          Περιγραφή δωματίου (τοποθεσία, παροχές)
          <input
            className={`${inputCls} mt-1`}
            placeholder="π.χ. Κέντρο, 1ος όροφος, Wi-Fi, A/C, κουζινάκι"
            value={f.description}
            onChange={(e) => setF({ ...f, description: e.target.value })}
          />
        </label>

        <label className="text-xs text-slate-600">
          Διαθέσιμο από (Ημερομηνία έναρξης)
          <input
            className={`${inputCls} mt-1`}
            type="date"
            min={season.min}
            max={season.max}
            required
            value={f.available_from}
            onChange={(e) => setF({ ...f, available_from: e.target.value })}
          />
        </label>

        <label className="text-xs text-slate-600">
          Διαθέσιμο έως (Ημερομηνία λήξης)
          <input
            className={`${inputCls} mt-1`}
            type="date"
            min={season.min}
            max={season.max}
            required
            value={f.available_to}
            onChange={(e) => setF({ ...f, available_to: e.target.value })}
          />
        </label>

        <button className="sm:col-span-2 flex justify-center items-center gap-1 bg-sky-800 hover:bg-sky-900 text-white rounded-md py-2 text-sm font-medium">
          <Plus size={16} /> Προσθήκη δωματίου
        </button>
        {err && <p className="sm:col-span-2 text-sm text-red-600">{err}</p>}
      </form>

      {rooms.length === 0 && (
        <p className="text-sm text-slate-500">
          Δεν έχετε προσθέσει δωμάτια ακόμη.
        </p>
      )}

      <ul className="space-y-2">
        {rooms.map((r) => (
          <li
            key={r.id}
            className="bg-white border border-slate-200 rounded-lg p-4"
          >
            {editingId === r.id ? (
              <form
                onSubmit={(e) => saveEdit(e, r.id)}
                className="grid sm:grid-cols-2 gap-3"
              >
                <label className="text-xs text-slate-600 sm:col-span-2">
                  Όνομα ξενοδοχείου
                  <input
                    className={`${inputCls} mt-1`}
                    placeholder="π.χ. Ξενοδοχείο Ακρόπολις ή Mare Studios"
                    required
                    value={editF.hotel_name}
                    onChange={(e) =>
                      setEditF({ ...editF, hotel_name: e.target.value })
                    }
                  />
                </label>

                <label className="text-xs text-slate-600">
                  Όνομα / αριθμός δωματίου
                  <input
                    className={`${inputCls} mt-1`}
                    placeholder="π.χ. Δωμάτιο 101 ή Στούντιο Α"
                    required
                    value={editF.name}
                    onChange={(e) =>
                      setEditF({ ...editF, name: e.target.value })
                    }
                  />
                </label>

                <label className="text-xs text-slate-600">
                  Χωρητικότητα (άτομα)
                  <input
                    className={`${inputCls} mt-1`}
                    type="number"
                    min="1"
                    placeholder="π.χ. 2 άτομα"
                    required
                    value={editF.capacity}
                    onChange={(e) =>
                      setEditF({ ...editF, capacity: e.target.value })
                    }
                  />
                </label>

                <label className="text-xs text-slate-600 sm:col-span-2">
                  Περιγραφή δωματίου (τοποθεσία, παροχές)
                  <input
                    className={`${inputCls} mt-1`}
                    placeholder="π.χ. Κέντρο, 1ος όροφος, Wi-Fi, A/C, κουζινάκι"
                    value={editF.description}
                    onChange={(e) =>
                      setEditF({ ...editF, description: e.target.value })
                    }
                  />
                </label>

                <label className="text-xs text-slate-600">
                  Διαθέσιμο από (Ημερομηνία έναρξης)
                  <input
                    className={`${inputCls} mt-1`}
                    type="date"
                    min={season.min}
                    max={season.max}
                    required
                    value={editF.available_from}
                    onChange={(e) =>
                      setEditF({ ...editF, available_from: e.target.value })
                    }
                  />
                </label>

                <label className="text-xs text-slate-600">
                  Διαθέσιμο έως (Ημερομηνία λήξης)
                  <input
                    className={`${inputCls} mt-1`}
                    type="date"
                    min={season.min}
                    max={season.max}
                    required
                    value={editF.available_to}
                    onChange={(e) =>
                      setEditF({ ...editF, available_to: e.target.value })
                    }
                  />
                </label>

                <div className="sm:col-span-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="px-3 py-1.5 text-sm border border-slate-300 rounded-md hover:bg-slate-50"
                  >
                    Άκυρο
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-sm bg-sky-800 hover:bg-sky-900 text-white rounded-md"
                  >
                    Αποθήκευση
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm">
                  {r.hotel_name && (
                    <div className="text-xs font-semibold text-sky-800">
                      {r.hotel_name}
                    </div>
                  )}
                  <div className="font-medium">
                    {r.name}{' '}
                    <span className="text-slate-500 font-normal">
                      · {r.capacity} άτομα
                    </span>
                  </div>
                  {r.description && (
                    <div className="text-slate-600">{r.description}</div>
                  )}
                  <div className="text-slate-500">
                    {fmt(r.available_from)} – {fmt(r.available_to)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(r)}
                    className="px-2.5 py-1.5 text-sm border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-md"
                  >
                    Επεξεργασία
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(r.id)}
                    aria-label="Διαγραφή δωματίου"
                    className="text-red-600 hover:bg-red-50 p-2 rounded-md"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function TeacherSection({ profile }) {
  const [rooms, setRooms] = useState([])
  const [mine, setMine] = useState([])
  const [open, setOpen] = useState(null)
  const [dates, setDates] = useState({ check_in: '', check_out: '' })
  const [msg, setMsg] = useState({ type: '', text: '' })

  const load = useCallback(async () => {
    const [r, b] = await Promise.all([
      supabase.from('rooms').select('*').order('hotel_name').order('name'),
      supabase
        .from('bookings')
        .select('*, rooms(name, hotel_name)')
        .eq('user_id', profile.id)
        .order('check_in'),
    ])
    if (r.data) setRooms(r.data)
    if (b.data) setMine(b.data)
  }, [profile.id])

  useEffect(() => {
    load()
  }, [load])

  async function book(room) {
    setMsg({ type: '', text: '' })
    const { check_in, check_out } = dates
    if (!check_in || !check_out || check_out <= check_in) {
      return setMsg({
        type: 'err',
        text: 'Η αναχώρηση πρέπει να είναι μετά την άφιξη.',
      })
    }
    if (check_in < room.available_from || check_out > room.available_to) {
      return setMsg({
        type: 'err',
        text: `Το δωμάτιο είναι διαθέσιμο ${fmt(room.available_from)} – ${fmt(
          room.available_to
        )}.`,
      })
    }

    const { data: clash, error: cErr } = await supabase
      .from('bookings')
      .select('id')
      .eq('room_id', room.id)
      .neq('status', 'cancelled')
      .lt('check_in', check_out)
      .gt('check_out', check_in)
      .limit(1)

    if (cErr) return setMsg({ type: 'err', text: cErr.message })
    if (clash?.length) {
      return setMsg({
        type: 'err',
        text: 'Το δωμάτιο είναι ήδη κρατημένο για αυτές τις ημερομηνίες.',
      })
    }

    const { error } = await supabase.from('bookings').insert({
      room_id: room.id,
      user_id: profile.id,
      check_in,
      check_out,
      status: 'confirmed',
    })
    if (error) return setMsg({ type: 'err', text: error.message })

    setMsg({ type: 'ok', text: 'Η κράτηση ολοκληρώθηκε.' })
    setOpen(null)
    setDates({ check_in: '', check_out: '' })
    load()
  }

  async function cancel(id) {
    if (!window.confirm('Ακύρωση κράτησης;')) return
    await supabase
      .from('bookings')
      .update({ status: 'cancelled' })
      .eq('id', id)
    load()
  }

  const active = mine.filter((b) => b.status !== 'cancelled')

  return (
    <div className="space-y-8">
      {msg.text && (
        <p
          className={`text-sm ${
            msg.type === 'ok' ? 'text-emerald-700' : 'text-red-600'
          }`}
        >
          {msg.text}
        </p>
      )}

      <section>
        <h2 className="font-semibold mb-2 flex items-center gap-2">
          <CalendarCheck size={18} /> Οι κρατήσεις μου
        </h2>
        {active.length === 0 && (
          <p className="text-sm text-slate-500">
            Δεν έχετε κάνει κράτηση ακόμη.
          </p>
        )}
        <ul className="space-y-2">
          {active.map((b) => (
            <li
              key={b.id}
              className="bg-white border border-slate-200 rounded-lg p-3 flex items-center justify-between text-sm"
            >
              <span>
                {b.rooms?.hotel_name ? `${b.rooms.hotel_name} · ` : ''}
                <strong>{b.rooms?.name}</strong> · {fmt(b.check_in)} –{' '}
                {fmt(b.check_out)}
              </span>
              <button
                onClick={() => cancel(b.id)}
                className="text-red-700 hover:underline"
              >
                Ακύρωση
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-semibold mb-2 flex items-center gap-2">
          <BedDouble size={18} /> Διαθέσιμα δωμάτια
        </h2>
        {rooms.length === 0 && (
          <p className="text-sm text-slate-500">
            Προς το παρόν δεν υπάρχουν διαθέσιμα δωμάτια.
          </p>
        )}
        <ul className="grid sm:grid-cols-2 gap-3">
          {rooms.map((r) => (
            <li
              key={r.id}
              className="bg-white border border-slate-200 rounded-lg p-4 text-sm"
            >
              {r.hotel_name && (
                <div className="text-xs font-semibold text-sky-800">
                  {r.hotel_name}
                </div>
              )}
              <div className="font-medium">{r.name}</div>
              {r.description && (
                <p className="text-slate-600">{r.description}</p>
              )}
              <p className="text-slate-500 flex items-center gap-1 mt-1">
                <Users size={14} /> {r.capacity} άτομα
              </p>
              <p className="text-slate-500">
                {fmt(r.available_from)} – {fmt(r.available_to)}
              </p>

              {open === r.id ? (
                <div className="mt-3 space-y-2">
                  <label className="block text-xs text-slate-600">
                    Άφιξη (Ημερομηνία check-in)
                    <input
                      type="date"
                      className={`${inputCls} mt-1`}
                      min={r.available_from}
                      max={r.available_to}
                      value={dates.check_in}
                      onChange={(e) =>
                        setDates({ ...dates, check_in: e.target.value })
                      }
                    />
                  </label>
                  <label className="block text-xs text-slate-600">
                    Αναχώρηση (Ημερομηνία check-out)
                    <input
                      type="date"
                      className={`${inputCls} mt-1`}
                      min={dates.check_in || r.available_from}
                      max={r.available_to}
                      value={dates.check_out}
                      onChange={(e) =>
                        setDates({ ...dates, check_out: e.target.value })
                      }
                    />
                  </label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => book(r)}
                      className="flex-1 bg-sky-800 hover:bg-sky-900 text-white rounded-md py-1.5"
                    >
                      Επιβεβαίωση κράτησης
                    </button>
                    <button
                      onClick={() => setOpen(null)}
                      className="px-3 border border-slate-300 rounded-md"
                    >
                      Άκυρο
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setOpen(r.id)
                    setMsg({ type: '', text: '' })
                  }}
                  className="mt-3 w-full border border-sky-800 text-sky-800 hover:bg-sky-50 rounded-md py-1.5"
                >
                  Κράτηση δωματίου
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
