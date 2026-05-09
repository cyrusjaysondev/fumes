import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ScanLine,
  WifiOff,
  Wifi,
  Search,
  AlertTriangle,
  Camera,
} from 'lucide-react'
import { Html5Qrcode } from 'html5-qrcode'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import { parseQrPayload, fullName } from '@/lib/student'
import { enqueue } from '@/lib/attendance-queue'
import { useAttendanceSync } from '@/hooks/useAttendanceSync'

type Tone = 'green' | 'amber' | 'red' | 'blue'

interface FlashEvent {
  id: number
  tone: Tone
  title: string
  detail?: string
}

interface RecentScan {
  studentId: string
  fullName: string
  loggedAt: string
  source: 'online' | 'offline_pending'
}

interface SessionInfo {
  id: string
  session_date: string
  meal_type: 'breakfast' | 'lunch' | 'snack'
  menu: string
}

const SCANNER_ID = 'fumes-qr-scanner'

/**
 * Camera APIs (`getUserMedia`) are only available in *secure contexts* —
 * pages served via HTTPS, plus localhost / 127.0.0.1. Loading the dev
 * server over a LAN IP (e.g. http://192.168.1.24:5373) silently fails.
 */
function checkCameraEnvironment(): { ok: true } | { ok: false; reason: string } {
  if (typeof window === 'undefined') {
    return { ok: false, reason: 'No window object.' }
  }
  if (!window.isSecureContext) {
    return {
      ok: false,
      reason:
        'Camera access requires HTTPS or localhost. Open this page on the same machine running Vite, or set up HTTPS for LAN testing.',
    }
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return {
      ok: false,
      reason: 'This browser does not expose mediaDevices.getUserMedia.',
    }
  }
  return { ok: true }
}

export function ScanPage() {
  const { id: sessionId } = useParams<{ id: string }>()
  const sync = useAttendanceSync()
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [flash, setFlash] = useState<FlashEvent | null>(null)
  const [recent, setRecent] = useState<RecentScan[]>([])
  const [scannerReady, setScannerReady] = useState(false)
  const [scannerError, setScannerError] = useState<string | null>(null)
  const [cameraEnv] = useState(() => checkCameraEnvironment())

  const scannerRef = useRef<Html5Qrcode | null>(null)
  const dedupeRef = useRef<Map<string, number>>(new Map())
  // logAttendance changes on every sync state update; route the latest copy
  // through a ref so the camera effect doesn't re-mount and flicker.
  const logAttendanceRef = useRef<((text: string) => Promise<void>) | null>(null)

  const showFlash = useCallback((tone: Tone, title: string, detail?: string) => {
    setFlash({ id: Date.now(), tone, title, detail })
    setTimeout(() => setFlash(null), 4000)
  }, [])

  // Load session metadata
  useEffect(() => {
    if (!sessionId) return
    supabase
      .from('feeding_sessions')
      .select('id, session_date, meal_type, menu')
      .eq('id', sessionId)
      .single()
      .then(({ data, error }) => {
        if (error) setError(error.message)
        else setSession(data as SessionInfo)
      })
  }, [sessionId])

  /**
   * Insert one attendance row. Surfaces real API errors instead of silently
   * queueing them — the only branch that queues is a true network failure
   * (offline, or `fetch` itself rejecting).
   */
  const insertOnline = useCallback(
    async (
      studentId: string,
      studentName: string,
      clientLoggedId: string,
      loggedAt: string,
    ): Promise<{
      outcome: 'inserted' | 'duplicate' | 'queued' | 'failed'
      message?: string
    }> => {
      try {
        const { error } = await supabase.from('attendance_records').insert({
          session_id: sessionId!,
          student_id: studentId,
          logged_at: loggedAt,
          client_logged_id: clientLoggedId,
          sync_source: 'online',
        })
        if (!error) return { outcome: 'inserted' }
        if (error.code === '23505') {
          return {
            outcome: 'duplicate',
            message: `${studentName} is already on the list.`,
          }
        }
        // Real API error (RLS, validation, etc.) — surface it. Don't queue,
        // because retrying the same payload won't help.
        return {
          outcome: 'failed',
          message: `${error.code ?? 'Error'}: ${error.message}`,
        }
      } catch {
        // Network failure — supabase-js threw before getting a response.
        await enqueue({
          client_logged_id: clientLoggedId,
          session_id: sessionId!,
          student_id: studentId,
          logged_at: loggedAt,
        })
        void sync.refresh()
        return { outcome: 'queued' }
      }
    },
    [sessionId, sync],
  )

  const logAttendance = useCallback(
    async (payloadText: string) => {
      if (!sessionId) return

      // Dedupe identical scans within a short window (camera holds steady).
      const now = Date.now()
      const last = dedupeRef.current.get(payloadText) ?? 0
      if (now - last < 1500) return
      dedupeRef.current.set(payloadText, now)

      const parsed = parseQrPayload(payloadText)
      if (!parsed) {
        showFlash('red', 'Unrecognized code', 'Not a FUMES student QR.')
        return
      }

      const clientLoggedId = crypto.randomUUID()
      const loggedAt = new Date().toISOString()

      // Look up the student to verify and to display the name.
      let studentName = `LRN ${parsed.lrn}`
      if (sync.isOnline) {
        const { data: student, error: lookupError } = await supabase
          .from('students')
          .select('id, lrn, first_name, middle_name, last_name, suffix, status')
          .eq('id', parsed.sid)
          .maybeSingle()

        if (lookupError) {
          showFlash('red', 'Lookup failed', lookupError.message)
          return
        }
        if (!student) {
          showFlash('red', 'Unknown student', `No active record for sid ${parsed.sid}.`)
          return
        }
        if (student.status !== 'active') {
          showFlash('amber', `${fullName(student)} not active`, `Status: ${student.status}`)
          return
        }
        studentName = fullName(student)

        // FR-3.7 — block attendance for students without a pre_feeding baseline.
        const { data: hasBaseline, error: baselineError } = await supabase.rpc(
          'student_has_baseline',
          { p_student_id: student.id },
        )
        if (baselineError) {
          showFlash('red', 'Eligibility check failed', baselineError.message)
          return
        }
        if (!hasBaseline) {
          showFlash(
            'red',
            `${studentName} not eligible`,
            'Record a pre-feeding baseline before logging attendance.',
          )
          return
        }
      }

      if (!sync.isOnline) {
        await enqueue({
          client_logged_id: clientLoggedId,
          session_id: sessionId,
          student_id: parsed.sid,
          logged_at: loggedAt,
        })
        void sync.refresh()
        showFlash('blue', `${studentName} queued`, 'Offline — will sync when reconnected.')
        setRecent((prev) =>
          [
            {
              studentId: parsed.sid,
              fullName: studentName,
              loggedAt,
              source: 'offline_pending' as const,
            },
            ...prev,
          ].slice(0, 10),
        )
        return
      }

      const result = await insertOnline(
        parsed.sid,
        studentName,
        clientLoggedId,
        loggedAt,
      )
      if (result.outcome === 'inserted') {
        showFlash('green', `${studentName} logged`)
        setRecent((prev) =>
          [
            {
              studentId: parsed.sid,
              fullName: studentName,
              loggedAt,
              source: 'online' as const,
            },
            ...prev,
          ].slice(0, 10),
        )
      } else if (result.outcome === 'duplicate') {
        showFlash('amber', `${studentName} already in`, result.message)
      } else if (result.outcome === 'queued') {
        showFlash('blue', `${studentName} queued`, 'Network blip — will retry.')
        setRecent((prev) =>
          [
            {
              studentId: parsed.sid,
              fullName: studentName,
              loggedAt,
              source: 'offline_pending' as const,
            },
            ...prev,
          ].slice(0, 10),
        )
      } else {
        showFlash('red', 'Save failed', result.message)
      }
    },
    [sessionId, showFlash, sync, insertOnline],
  )

  // Keep the ref pointing at the latest logAttendance closure
  useEffect(() => {
    logAttendanceRef.current = logAttendance
  }, [logAttendance])

  // Start camera scanner (only in a secure context).
  // Deps deliberately exclude logAttendance — we route the latest copy
  // through logAttendanceRef so this effect runs at most once per session.
  useEffect(() => {
    if (!sessionId || !cameraEnv.ok) return
    let cancelled = false
    const instance = new Html5Qrcode(SCANNER_ID)
    scannerRef.current = instance

    const start = async () => {
      try {
        await instance.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 240 }, aspectRatio: 1 },
          (text) => {
            void logAttendanceRef.current?.(text)
          },
          () => {
            /* per-frame failure: ignore */
          },
        )
        if (cancelled) {
          // Effect was torn down while start() was in flight; release the
          // camera immediately so we don't leak a stream.
          await instance.stop().catch(() => {})
          instance.clear()
        } else {
          setScannerReady(true)
        }
      } catch (e) {
        if (!cancelled) {
          const msg = e instanceof Error ? e.message : String(e)
          setScannerError(
            /denied|NotAllowed/i.test(msg)
              ? 'Camera permission denied. Allow it in your browser settings.'
              : msg,
          )
        }
      }
    }
    void start()

    return () => {
      cancelled = true
      const inst = scannerRef.current
      if (inst) {
        // .stop() rejects when the scanner is not running yet; swallow it.
        inst
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              inst.clear()
            } catch {
              /* ignore */
            }
          })
      }
      scannerRef.current = null
    }
  }, [sessionId, cameraEnv.ok])

  if (error) {
    return (
      <div className="p-8">
        <p className="text-sm text-red-700">{error}</p>
        <Link to="/attendance" className="text-sm text-brand-600 hover:underline">
          Back to attendance
        </Link>
      </div>
    )
  }

  return (
    <div className="p-8 max-w-5xl">
      <Link
        to={`/attendance/${sessionId}`}
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3"
      >
        <ArrowLeft className="h-4 w-4" /> Back to session
      </Link>
      <PageHeader
        title="Scan attendance"
        description={
          session
            ? `${session.meal_type.charAt(0).toUpperCase() + session.meal_type.slice(1)} · ${session.session_date} · ${session.menu}`
            : 'Loading…'
        }
        actions={
          <div className="flex items-center gap-2">
            {sync.isOnline ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                <Wifi className="h-3 w-3" /> Online
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                <WifiOff className="h-3 w-3" /> Offline
              </span>
            )}
            {sync.pending > 0 && (
              <button
                type="button"
                onClick={sync.sync}
                disabled={!sync.isOnline || sync.syncing}
                className="rounded-full bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-60"
              >
                {sync.syncing ? `Syncing ${sync.pending}…` : `Queue: ${sync.pending}`}
              </button>
            )}
            {sync.lastError && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-xs font-medium text-red-700"
                title={sync.lastError}
              >
                <AlertTriangle className="h-3 w-3" /> Sync failed
              </span>
            )}
          </div>
        }
      />

      {!cameraEnv.ok && (
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium text-amber-900">Camera unavailable</p>
            <p className="text-amber-800">{cameraEnv.reason}</p>
            <p className="text-amber-800 mt-1">
              You can still log attendance below using <strong>Manual entry</strong>.
            </p>
          </div>
        </div>
      )}

      {flash && (
        <div
          className={`mb-4 rounded-lg px-4 py-3 text-sm border ${
            flash.tone === 'green'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : flash.tone === 'amber'
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : flash.tone === 'red'
                  ? 'bg-red-50 text-red-700 border-red-200'
                  : 'bg-blue-50 text-blue-700 border-blue-200'
          }`}
        >
          <p className="font-medium">{flash.title}</p>
          {flash.detail && <p className="text-xs mt-0.5">{flash.detail}</p>}
        </div>
      )}

      <div className={`grid grid-cols-1 ${cameraEnv.ok ? 'lg:grid-cols-2' : ''} gap-6`}>
        {cameraEnv.ok && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <ScanLine className="h-4 w-4" />
              Camera
            </h2>
            <div className="relative rounded-xl overflow-hidden bg-slate-900 aspect-square">
              <div id={SCANNER_ID} className="w-full h-full" />
              {!scannerReady && !scannerError && (
                <div className="absolute inset-0 grid place-items-center text-white text-sm gap-2 flex-col flex">
                  <Camera className="h-6 w-6" />
                  Starting camera…
                </div>
              )}
              {scannerError && (
                <div className="absolute inset-0 grid place-items-center text-white text-sm p-6 text-center">
                  {scannerError}
                </div>
              )}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Point at a printed student card. Each scan flashes a banner above.
            </p>
          </section>
        )}

        <section className="space-y-4">
          <ManualEntry
            sessionId={sessionId!}
            insertOnline={insertOnline}
            isOnline={sync.isOnline}
            refreshSync={sync.refresh}
            onResult={(scan, result) => {
              if (result.outcome === 'failed') {
                showFlash('red', 'Save failed', result.message)
                return
              }
              if (result.outcome === 'duplicate') {
                showFlash('amber', `${scan.fullName} already in`, result.message)
                return
              }
              showFlash(
                result.outcome === 'inserted' ? 'green' : 'blue',
                `${scan.fullName} ${result.outcome === 'inserted' ? 'logged' : 'queued'}`,
              )
              setRecent((prev) => [scan, ...prev].slice(0, 10))
            }}
          />

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-700 mb-3">
              Recent scans
            </h2>
            {recent.length === 0 ? (
              <p className="text-sm text-slate-400">
                Scanned attendees will appear here.
              </p>
            ) : (
              <ul className="space-y-2">
                {recent.map((r, idx) => (
                  <li
                    key={`${r.studentId}-${r.loggedAt}-${idx}`}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-slate-700">{r.fullName}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-xs text-slate-400 font-mono">
                        {new Date(r.loggedAt).toLocaleTimeString()}
                      </span>
                      {r.source === 'offline_pending' ? (
                        <StatusBadge tone="amber">queued</StatusBadge>
                      ) : (
                        <StatusBadge tone="green">logged</StatusBadge>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

interface InsertResult {
  outcome: 'inserted' | 'duplicate' | 'queued' | 'failed'
  message?: string
}

function ManualEntry({
  sessionId,
  insertOnline,
  isOnline,
  refreshSync,
  onResult,
}: {
  sessionId: string
  insertOnline: (
    studentId: string,
    studentName: string,
    clientLoggedId: string,
    loggedAt: string,
  ) => Promise<InsertResult>
  isOnline: boolean
  refreshSync: () => Promise<void>
  onResult: (
    scan: RecentScan,
    result: InsertResult,
  ) => void
}) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<
    Array<{
      id: string
      lrn: string
      first_name: string
      middle_name: string | null
      last_name: string
      suffix: string | null
      has_baseline: boolean
    }>
  >([])
  const [logging, setLogging] = useState<string | null>(null)
  const [searchError, setSearchError] = useState<string | null>(null)

  useEffect(() => {
    if (q.length < 2) {
      setResults([])
      setSearchError(null)
      return
    }
    const handle = setTimeout(async () => {
      const isDigits = /^\d+$/.test(q)
      const builder = supabase
        .from('students')
        .select('id, lrn, first_name, middle_name, last_name, suffix')
        .eq('status', 'active')
        .limit(8)
      const { data, error } = isDigits
        ? await builder.like('lrn', `${q}%`)
        : await builder.or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%`)
      if (error) {
        setSearchError(error.message)
        setResults([])
        return
      }
      // Decorate each result with baseline state (FR-3.7).
      const ids = (data ?? []).map((s) => s.id)
      const elig = ids.length
        ? await supabase
            .from('v_student_eligibility')
            .select('student_id, has_baseline')
            .in('student_id', ids)
        : { data: [] }
      const baselineMap = new Map<string, boolean>()
      ;(elig.data ?? []).forEach((r) =>
        baselineMap.set(r.student_id!, r.has_baseline ?? false),
      )
      setSearchError(null)
      setResults(
        (data ?? []).map((s) => ({
          ...s,
          has_baseline: baselineMap.get(s.id) ?? false,
        })),
      )
    }, 200)
    return () => clearTimeout(handle)
  }, [q])

  async function mark(student: (typeof results)[number]) {
    setLogging(student.id)
    const clientLoggedId = crypto.randomUUID()
    const loggedAt = new Date().toISOString()
    const studentName = fullName(student)
    let result: InsertResult

    if (isOnline) {
      result = await insertOnline(student.id, studentName, clientLoggedId, loggedAt)
    } else {
      await enqueue({
        client_logged_id: clientLoggedId,
        session_id: sessionId,
        student_id: student.id,
        logged_at: loggedAt,
      })
      void refreshSync()
      result = { outcome: 'queued' }
    }

    onResult(
      {
        studentId: student.id,
        fullName: studentName,
        loggedAt,
        source: result.outcome === 'inserted' ? 'online' : 'offline_pending',
      },
      result,
    )

    setLogging(null)
    if (result.outcome === 'inserted' || result.outcome === 'queued') {
      setQ('')
      setResults([])
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-700 mb-1">
        Manual entry
      </h2>
      <p className="text-xs text-slate-500 mb-3">
        Search by partial name or LRN, then tap to mark present.
      </p>
      <div className="relative mb-3">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Name or LRN…"
          className="pl-9"
          autoFocus
        />
      </div>
      {searchError && (
        <p className="mb-2 text-xs text-red-600">{searchError}</p>
      )}
      {q.length >= 2 && results.length === 0 && !searchError && (
        <p className="text-xs text-slate-400 px-1">No matches.</p>
      )}
      {results.length > 0 && (
        <ul className="rounded-lg border border-slate-200 divide-y divide-slate-100 max-h-72 overflow-y-auto">
          {results.map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between px-3 py-2 text-sm"
            >
              <span className="min-w-0 flex-1">
                <p className="font-medium text-slate-900 truncate">{fullName(s)}</p>
                <div className="flex items-center gap-2">
                  <p className="text-xs text-slate-500 font-mono">{s.lrn}</p>
                  {!s.has_baseline && (
                    <StatusBadge tone="amber">no baseline</StatusBadge>
                  )}
                </div>
              </span>
              <Button
                size="sm"
                onClick={() => mark(s)}
                disabled={logging === s.id || !s.has_baseline}
                title={!s.has_baseline ? 'Record a pre-feeding baseline first.' : undefined}
              >
                {logging === s.id ? 'Marking…' : 'Mark present'}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
