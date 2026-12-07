import React, { useCallback, useEffect, useState } from 'react'

import { useCallback, useEffect, useState } from 'react'
import { Check, X, FileText, Trash2, Plus, BedDouble, Users } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { seasonBounds, fmt } from '../lib/season'

const input = 'border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-600'
const STATUS = { pending: 'Σε αναμονή', approved: 'Εγκεκριμένος', rejected: 'Απορρίφθηκε' }
const STATUS_CLS = { pending: 'bg-amber-100 text-amber-800', approved: 'bg-emerald-100 text-emerald-800', rejected: 'bg-red-100 text-red-800' }

export default function AdminView() {
  const [tab, setTab] = useState('teachers')
  return (
    <div>
      <div className="flex gap-2 mb-4">
        <Tab active={tab === 'teachers'} onClick={() => setTab('teachers')} icon={<Users size={16} />}>Εγγραφές</Tab>
        <Tab active={tab === 'rooms'} onClick={() => setTab('rooms')} icon={<BedDouble size={16} />}>Δωμάτια</Tab>
      </div>
      {tab === 'teachers' ? <Teachers /> : <Rooms />}
    </div>
  )
}

const Tab = ({ active, icon, children, ...p }) => (
  <button {...p} className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm ${active ? 'bg-sky-800 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
    {icon}{children}
  </button>
)

function Teachers() {
  const [rows, setRows] = useState([])
  const [filter, setFilter] = useState('pending')
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('profiles').select('*').eq('role', 'teacher').order('created_at', { ascending: false })
    if (error) setErr(error.message); else setRows(data)
  }, [])
  useEffect(() => { load() }, [load])

  async function setStatus(id, status) {
    const { error } = await supabase.from('profiles').update({ status }).eq('id', id)
    if (error) setErr(error.message); else load()
  }
  async function openDoc(path) {
    const { data, error } = await supabase.storage.from('documents').createSignedUrl(path, 300)
    if (error) setErr(error.message); else window.open(data.signedUrl, '_blank')
  }

  const shown = rows.filter((r) => filter === 'all' || r.status === filter)

  return (
    <section>
      <div className="flex gap-2 mb-3 text-sm">
        {['pending', 'approved', 'rejected', 'all'].map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-2.5 py-1 rounded-full border ${filter === s ? 'bg-slate-800 text-white border-slate-800' : 'bg-white border-slate-300'}`}>
            {s === 'all' ? 'Όλοι' : STATUS[s]}
          </button>
        ))}
      </div>
      {err && <p className="text-sm text-red-600 mb-2">{err}</p>}
      {shown.length === 0 && <p className="text-sm text-slate-500">Δεν υπάρχουν εγγραφές σε αυτή την κατηγορία.</p>}
      <ul className="space-y-2">
        {shown.map((t) => (
          <li key={t.id} className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              <div className="font-medium">{t.full_name}
                <span className={`ml-2 text-xs px-2 py-0.5 rounded-full ${STATUS_CLS[t.status]}`}>{STATUS[t.status]}</span>
              </div>
              <div className="text-slate-600">{t.school} · {t.phone}</div>
            </div>
            <div className="flex items-center gap-2">
              {t.document_path && (
                <button onClick={() => openDoc(t.document_path)} className="flex items-center gap-1 text-sm text-sky-800 hover:underline">
                  <FileText size={16} /> Βεβαίωση
                </button>
              )}
              {t.status !== 'approved' && (
                <button onClick={() => setStatus(t.id, 'approved')} className="flex items-center gap-1 text-sm bg-emerald-600 hover:bg-emerald-700 text-white rounded-md px-2.5 py-1.5">
                  <Check size={16} /> Έγκριση
                </button>
              )}
              {t.status !== 'rejected' && (
                <button onClick={() => setStatus(t.id, 'rejected')} className="flex items-center gap-1 text-sm bg-white border border-red-300 text-red-700 hover:bg-red-50 rounded-md px-2.5 py-1.5">
                  <X size={16} /> Απόρριψη
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Rooms() {
  const season = seasonBounds()
  const empty = { name: '', description: '', capacity: 2, available_from: season.min, available_to: season.max }
  const [rooms, setRooms] = useState([])
  const [f, setF] = useState(empty)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('rooms').select('*').order('created_at', { ascending: false })
    if (error) setErr(error.message); else setRooms(data)
  }, [])
  useEffect(() => { load() }, [load])

  async function add(e) {
    e.preventDefault(); setErr('')
    if (f.available_to < f.available_from) return setErr('Η ημερομηνία λήξης είναι πριν την έναρξη.')
    const { error } = await supabase.from('rooms').insert({ ...f, capacity: Number(f.capacity) })
    if (error) return setErr(error.message)
    setF(empty); load()
  }
  async function remove(id) {
    if (!confirm('Διαγραφή δωματίου;')) return
    const { error } = await supabase.from('rooms').delete().eq('id', id)
    if (error) setErr('Δεν έγινε διαγραφή (ίσως υπάρχουν κρατήσεις): ' + error.message); else load()
  }

  return (
    <section className="space-y-4">
      <form onSubmit={add} className="bg-white border border-slate-200 rounded-lg p-4 grid sm:grid-cols-2 gap-3">
        <input className={input} placeholder="Όνομα / αριθμός δωματίου" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className={input} type="number" min="1" placeholder="Άτομα" required value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} />
        <input className={`${input} sm:col-span-2`} placeholder="Περιγραφή (ξενοδοχείο, τοποθεσία, παροχές)" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <label className="text-xs text-slate-600">Διαθέσιμο από
          <input className={`${input} w-full mt-1`} type="date" min={season.min} max={season.max} required value={f.available_from} onChange={(e) => setF({ ...f, available_from: e.target.value })} />
        </label>
        <label className="text-xs text-slate-600">Διαθέσιμο έως
          <input className={`${input} w-full mt-1`} type="date" min={season.min} max={season.max} required value={f.available_to} onChange={(e) => setF({ ...f, available_to: e.target.value })} />
        </label>
        <button className="sm:col-span-2 flex justify-center items-center gap-1 bg-sky-800 hover:bg-sky-900 text-white rounded-md py-2 text-sm font-medium">
          <Plus size={16} /> Προσθήκη δωματίου
        </button>
        {err && <p className="sm:col-span-2 text-sm text-red-600">{err}</p>}
      </form>

      {rooms.length === 0 && <p className="text-sm text-slate-500">Δεν έχετε προσθέσει δωμάτια ακόμη.</p>}
      <ul className="space-y-2">
        {rooms.map((r) => (
          <li key={r.id} className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between gap-3">
            <div className="text-sm">
              <div className="font-medium">{r.name} <span className="text-slate-500 font-normal">· {r.capacity} άτομα</span></div>
              {r.description && <div className="text-slate-600">{r.description}</div>}
              <div className="text-slate-500">{fmt(r.available_from)} – {fmt(r.available_to)}</div>
            </div>
            <button onClick={() => remove(r.id)} aria-label="Διαγραφή δωματίου" className="text-red-600 hover:bg-red-50 p-2 rounded-md">
              <Trash2 size={18} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
