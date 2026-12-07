import React, { useCallback, useEffect, useState } from 'react'

import { useCallback, useEffect, useState } from 'react'
import { BedDouble, CalendarCheck, Users } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { fmt } from '../lib/season'

const input = 'border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-600'

export default function TeacherView({ profile }) {
  const [rooms, setRooms] = useState([])
  const [mine, setMine] = useState([])
  const [open, setOpen] = useState(null) // id δωματίου με ανοιχτή φόρμα
  const [dates, setDates] = useState({ check_in: '', check_out: '' })
  const [msg, setMsg] = useState({ type: '', text: '' })

  const load = useCallback(async () => {
    const [r, b] = await Promise.all([
      supabase.from('rooms').select('*').order('name'),
      supabase.from('bookings').select('*, rooms(name)').eq('user_id', profile.id).order('check_in'),
    ])
    if (r.data) setRooms(r.data)
    if (b.data) setMine(b.data)
  }, [profile.id])
  useEffect(() => { load() }, [load])

  async function book(room) {
    setMsg({ type: '', text: '' })
    const { check_in, check_out } = dates
    if (!check_in || !check_out || check_out <= check_in)
      return setMsg({ type: 'err', text: 'Η αναχώρηση πρέπει να είναι μετά την άφιξη.' })
    if (check_in < room.available_from || check_out > room.available_to)
      return setMsg({ type: 'err', text: `Το δωμάτιο είναι διαθέσιμο ${fmt(room.available_from)} – ${fmt(room.available_to)}.` })

    // έλεγχος επικάλυψης με άλλες κρατήσεις
    const { data: clash, error: cErr } = await supabase.from('bookings').select('id')
      .eq('room_id', room.id).neq('status', 'cancelled')
      .lt('check_in', check_out).gt('check_out', check_in).limit(1)
    if (cErr) return setMsg({ type: 'err', text: cErr.message })
    if (clash.length) return setMsg({ type: 'err', text: 'Το δωμάτιο είναι ήδη κρατημένο για αυτές τις ημερομηνίες.' })

    const { error } = await supabase.from('bookings').insert({
      room_id: room.id, user_id: profile.id, check_in, check_out, status: 'confirmed',
    })
    if (error) return setMsg({ type: 'err', text: error.message })
    setMsg({ type: 'ok', text: 'Η κράτηση ολοκληρώθηκε.' })
    setOpen(null); setDates({ check_in: '', check_out: '' }); load()
  }

  async function cancel(id) {
    if (!confirm('Ακύρωση κράτησης;')) return
    await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', id)
    load()
  }

  const active = mine.filter((b) => b.status !== 'cancelled')

  return (
    <div className="space-y-8">
      {msg.text && <p className={`text-sm ${msg.type === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}

      <section>
        <h2 className="font-semibold mb-2 flex items-center gap-2"><CalendarCheck size={18} /> Οι κρατήσεις μου</h2>
        {active.length === 0 && <p className="text-sm text-slate-500">Δεν έχετε κάνει κράτηση ακόμη.</p>}
        <ul className="space-y-2">
          {active.map((b) => (
            <li key={b.id} className="bg-white border border-slate-200 rounded-lg p-3 flex items-center justify-between text-sm">
              <span><strong>{b.rooms?.name}</strong> · {fmt(b.check_in)} – {fmt(b.check_out)}</span>
              <button onClick={() => cancel(b.id)} className="text-red-700 hover:underline">Ακύρωση</button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-semibold mb-2 flex items-center gap-2"><BedDouble size={18} /> Διαθέσιμα δωμάτια</h2>
        {rooms.length === 0 && <p className="text-sm text-slate-500">Προς το παρόν δεν υπάρχουν διαθέσιμα δωμάτια.</p>}
        <ul className="grid sm:grid-cols-2 gap-3">
          {rooms.map((r) => (
            <li key={r.id} className="bg-white border border-slate-200 rounded-lg p-4 text-sm">
              <div className="font-medium">{r.name}</div>
              {r.description && <p className="text-slate-600">{r.description}</p>}
              <p className="text-slate-500 flex items-center gap-1 mt-1"><Users size={14} /> {r.capacity} άτομα</p>
              <p className="text-slate-500">{fmt(r.available_from)} – {fmt(r.available_to)}</p>

              {open === r.id ? (
                <div className="mt-3 space-y-2">
                  <label className="block text-xs text-slate-600">Άφιξη
                    <input type="date" className={`${input} w-full mt-1`} min={r.available_from} max={r.available_to}
                      value={dates.check_in} onChange={(e) => setDates({ ...dates, check_in: e.target.value })} />
                  </label>
                  <label className="block text-xs text-slate-600">Αναχώρηση
                    <input type="date" className={`${input} w-full mt-1`} min={dates.check_in || r.available_from} max={r.available_to}
                      value={dates.check_out} onChange={(e) => setDates({ ...dates, check_out: e.target.value })} />
                  </label>
                  <div className="flex gap-2">
                    <button onClick={() => book(r)} className="flex-1 bg-sky-800 hover:bg-sky-900 text-white rounded-md py-1.5">Επιβεβαίωση κράτησης</button>
                    <button onClick={() => setOpen(null)} className="px-3 border border-slate-300 rounded-md">Άκυρο</button>
                  </div>
                </div>
              ) : (
                <button onClick={() => { setOpen(r.id); setMsg({ type: '', text: '' }) }}
                  className="mt-3 w-full border border-sky-800 text-sky-800 hover:bg-sky-50 rounded-md py-1.5">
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
