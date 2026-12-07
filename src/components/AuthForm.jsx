
import React, { useState } from 'react'
import { Hotel, Upload, Loader2 } from 'lucide-react'
import { supabase } from '../supabaseClient'
import React, { useState } from 'react'

import { useState } from 'react'
import { Hotel, Upload, Loader2 } from 'lucide-react'
import { supabase } from '../supabaseClient'

const input = 'w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-600'

export default function AuthForm({ onDone }) {
  const [mode, setMode] = useState('login')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [f, setF] = useState({ email: '', password: '', full_name: '', phone: '', school: '' })
  const [file, setFile] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError(''); setInfo(''); setBusy(true)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password })
        if (error) throw error
        return onDone()
      }

      if (!file) throw new Error('Ανεβάστε τη Βεβαίωση Ανάληψης Υπηρεσίας.')
      if (file.size > 5 * 1024 * 1024) throw new Error('Το αρχείο ξεπερνά τα 5MB.')
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type))
        throw new Error('Επιτρέπονται μόνο PDF, JPG ή PNG.')

      const { data, error: signErr } = await supabase.auth.signUp({ email: f.email, password: f.password })
      if (signErr) throw signErr
      if (!data.session) {
        setInfo('Στάλθηκε email επιβεβαίωσης. Επιβεβαιώστε το email σας και κάντε σύνδεση.')
        return
      }

      const uid = data.user.id
      const path = `${uid}/${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`
      const { error: upErr } = await supabase.storage.from('documents').upload(path, file)
      if (upErr) throw upErr

      const { error: profErr } = await supabase.from('profiles').insert({
        id: uid, full_name: f.full_name, phone: f.phone, school: f.school,
        role: 'teacher', status: 'pending', document_path: path,
      })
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
      <form onSubmit={submit} className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-3">
        <div className="flex items-center gap-2 text-sky-800 font-semibold text-lg">
          <Hotel size={22} /> Φιλοξενία Εκπαιδευτικών
        </div>
        <p className="text-sm text-slate-600">
          {mode === 'login' ? 'Συνδεθείτε στον λογαριασμό σας.' : 'Δημιουργήστε λογαριασμό και ανεβάστε τη βεβαίωσή σας για έγκριση.'}
        </p>

        {mode === 'register' && (
          <>
            <input className={input} placeholder="Ονοματεπώνυμο" required value={f.full_name} onChange={set('full_name')} />
            <input className={input} placeholder="Τηλέφωνο" required value={f.phone} onChange={set('phone')} />
            <input className={input} placeholder="Σχολείο υπηρεσίας" required value={f.school} onChange={set('school')} />
          </>
        )}
        <input className={input} type="email" placeholder="Email" required value={f.email} onChange={set('email')} />
        <input className={input} type="password" placeholder="Κωδικός (τουλάχιστον 6 χαρακτήρες)" minLength={6} required value={f.password} onChange={set('password')} />

        {mode === 'register' && (
          <label className="flex items-center gap-2 border border-dashed border-slate-300 rounded-md px-3 py-3 text-sm text-slate-600 cursor-pointer hover:bg-slate-50">
            <Upload size={16} />
            <span className="truncate">{file ? file.name : 'Βεβαίωση Ανάληψης Υπηρεσίας (PDF, JPG, PNG)'}</span>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={(e) => setFile(e.target.files[0] || null)} />
          </label>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}
        {info && <p className="text-sm text-emerald-700">{info}</p>}

        <button disabled={busy} className="w-full bg-sky-800 hover:bg-sky-900 text-white rounded-md py-2 text-sm font-medium flex justify-center items-center gap-2 disabled:opacity-60">
          {busy && <Loader2 size={16} className="animate-spin" />}
          {mode === 'login' ? 'Σύνδεση' : 'Εγγραφή'}
        </button>

        <button type="button" className="w-full text-sm text-sky-800 hover:underline"
          onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setInfo('') }}>
          {mode === 'login' ? 'Δεν έχετε λογαριασμό; Εγγραφή' : 'Έχετε λογαριασμό; Σύνδεση'}
        </button>
      </form>
    </div>
  )
}
