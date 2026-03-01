import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import API from '../api/axios';

// ─── Status helpers ───────────────────────────────────────────────
const STATUS_COLOR = {
  booked:    '#f59e0b',
  active:    '#22c55e',
  completed: '#6366f1',
  cancelled: '#ef4444',
  ended:     '#888',
};
const STATUS_ICON = {
  booked:    '📅',
  active:    '🟢',
  completed: '✅',
  cancelled: '❌',
  ended:     '🏁',
};

// ─── View Modal ───────────────────────────────────────────────────
function ViewModal({ session, onClose }) {
  return (
    <div style={m.overlay} onClick={onClose}>
      <div style={m.box} onClick={e => e.stopPropagation()}>
        <div style={m.header}>
          <h2 style={m.title}>📋 Session Details</h2>
          <button style={m.closeBtn} onClick={onClose}>✕</button>
        </div>
        <div style={m.body}>
          <div style={{ ...m.statusBanner, backgroundColor: STATUS_COLOR[session.status] + '22', borderColor: STATUS_COLOR[session.status] }}>
            <span style={{ color: STATUS_COLOR[session.status], fontWeight: 700 }}>
              {STATUS_ICON[session.status]} {session.status.toUpperCase()}
            </span>
            {session.quizPassed === true  && <span style={{ color: '#22c55e', marginLeft: 12 }}>✅ Quiz Passed</span>}
            {session.quizPassed === false && <span style={{ color: '#ef4444', marginLeft: 12 }}>❌ Quiz Failed</span>}
          </div>

          <div style={m.grid}>
            {[
              ['Skill',      session.skill],
              ['Tokens',     `🪙 ${session.tokenAmount}`],
              ['Mentor',     session.mentor?.name || '—'],
              ['Learner',    session.learner?.name || '—'],
              ['Scheduled',  new Date(session.scheduledAt).toLocaleString()],
              ['Started',    session.startedAt ? new Date(session.startedAt).toLocaleString() : '—'],
              ['Ended',      session.endedAt   ? new Date(session.endedAt).toLocaleString()   : '—'],
              ['Session ID', session._id],
            ].map(([label, value]) => (
              <div key={label} style={m.row}>
                <span style={m.rowLabel}>{label}</span>
                <span style={m.rowValue}>{value}</span>
              </div>
            ))}
          </div>

          {session.cancelReason && (
            <div style={{ backgroundColor: '#2d0a0a', border: '1px solid #ef4444', borderRadius: 8, padding: 14 }}>
              <div style={{ color: '#ef4444', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>❌ Cancellation Reason</div>
              <div style={{ color: '#ccc', fontSize: 13 }}>{session.cancelReason}</div>
              <div style={{ color: '#666', fontSize: 12, marginTop: 4 }}>Cancelled by: {session.cancelledBy}</div>
            </div>
          )}
          {session.transcript && (
            <div>
              <div style={{ color: '#6366f1', fontSize: 13, fontWeight: 700, marginBottom: 8 }}>📝 Transcript</div>
              <pre style={m.transcript}>{session.transcript}</pre>
            </div>
          )}
        </div>
        <div style={m.footer}>
          <button style={m.cancelBtn} onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

// ─── Edit/Reschedule Modal ────────────────────────────────────────
function EditModal({ session, onClose, onSaved }) {
  const [scheduledAt, setScheduledAt] = useState(
    new Date(session.scheduledAt).toISOString().slice(0, 16)
  );
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const handleSave = async () => {
    if (!scheduledAt) { setError('Please pick a date and time.'); return; }
    if (new Date(scheduledAt) <= new Date()) { setError('Please pick a future date.'); return; }
    setSaving(true);
    try {
      await API.patch(`/sessions/reschedule/${session._id}`, { scheduledAt });
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reschedule.');
      setSaving(false);
    }
  };

  return (
    <div style={m.overlay} onClick={onClose}>
      <div style={{ ...m.box, maxWidth: 440 }} onClick={e => e.stopPropagation()}>
        <div style={m.header}>
          <h2 style={m.title}>✏️ Reschedule Session</h2>
          <button style={m.closeBtn} onClick={onClose}>✕</button>
        </div>
        <div style={m.body}>
          <div style={{ backgroundColor: '#12122a', border: '1px solid #2a2a4a', borderRadius: 10, padding: 16, marginBottom: 16 }}>
            <div style={{ color: '#a5b4fc', fontWeight: 700 }}>{session.skill}</div>
            <div style={{ color: '#888', fontSize: 13 }}>with {session.mentor?.name}</div>
          </div>
          <label style={{ color: '#888', fontSize: 13, display: 'block', marginBottom: 8 }}>New Date & Time</label>
          <input
            type="datetime-local"
            style={m.input}
            value={scheduledAt}
            onChange={e => { setScheduledAt(e.target.value); setError(''); }}
            min={new Date(Date.now() + 3600000).toISOString().slice(0, 16)}
          />
          {error && <div style={m.errMsg}>⚠️ {error}</div>}
          <div style={{ backgroundColor: '#0d0d20', border: '1px solid #2a2a4a', borderRadius: 8, padding: '10px 14px', color: '#666', fontSize: 13, marginTop: 12 }}>
            ℹ️ Reschedule at least 1 hour in advance.
          </div>
        </div>
        <div style={m.footer}>
          <button style={m.cancelBtn} onClick={onClose}>Cancel</button>
          <button style={{ ...m.primaryBtn, opacity: saving ? 0.6 : 1 }} onClick={handleSave} disabled={saving}>
            {saving ? '⏳ Saving...' : '✅ Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Cancel Modal ─────────────────────────────────────────────────
function DeleteModal({ session, isMentorCancelling, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false);
  const [error,    setError]    = useState('');
  const [reason,   setReason]   = useState('');

  const handleCancel = async () => {
    if (isMentorCancelling && !reason.trim()) {
      setError('Please provide a reason so the learner knows why.');
      return;
    }
    setDeleting(true);
    try {
      await API.patch(`/sessions/cancel/${session._id}`, {
        reason: reason.trim(),
        cancelledBy: isMentorCancelling ? 'mentor' : 'learner'
      });
      onDeleted();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel.');
      setDeleting(false);
    }
  };

  return (
    <div style={m.overlay} onClick={onClose}>
      <div style={{ ...m.box, maxWidth: 440 }} onClick={e => e.stopPropagation()}>
        <div style={m.header}>
          <h2 style={{ ...m.title, color: '#ef4444' }}>🗑️ Cancel Session</h2>
          <button style={m.closeBtn} onClick={onClose}>✕</button>
        </div>
        <div style={m.body}>
          <div style={{ backgroundColor: '#1a1000', border: '1px solid #f59e0b', borderRadius: 10, padding: 20, textAlign: 'center', marginBottom: 16 }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>⚠️</div>
            <p style={{ color: '#fff', fontWeight: 600, margin: '0 0 8px' }}>Cancel this session?</p>
            <p style={{ color: '#888', fontSize: 14, margin: 0 }}>
              <strong style={{ color: '#a5b4fc' }}>{session.skill}</strong> session with{' '}
              <strong style={{ color: '#a5b4fc' }}>{isMentorCancelling ? session.learner?.name : session.mentor?.name}</strong>
            </p>
          </div>

          {/* Mentor must give reason */}
          {isMentorCancelling && (
            <div style={{ marginBottom: 16 }}>
              <label style={{ color: '#888', fontSize: 13, display: 'block', marginBottom: 8 }}>
                📝 Reason for cancellation <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <textarea
                style={{ ...m.input, resize: 'vertical', minHeight: 80 }}
                placeholder="e.g. I have an emergency and cannot attend. Please book another mentor."
                value={reason}
                onChange={e => { setReason(e.target.value); setError(''); }}
              />
              <div style={{ color: '#666', fontSize: 12, marginTop: 4 }}>
                This reason will be shown to the learner so they can find an alternative.
              </div>
            </div>
          )}

          <div style={{ backgroundColor: '#0a1a0a', border: '1px solid #22c55e', borderRadius: 10, padding: 14, marginBottom: 16 }}>
            <div style={{ color: '#22c55e', fontWeight: 700, marginBottom: 4 }}>💰 Refund Policy</div>
            <div style={{ color: '#888', fontSize: 13 }}>
              {Math.floor(session.tokenAmount * 0.98)} tokens (98%) will be returned to learner's wallet.
              {isMentorCancelling && <span style={{ color: '#f59e0b', display: 'block', marginTop: 4 }}>As the mentor, cancelling affects your trust score.</span>}
            </div>
          </div>

          {error && <div style={m.errMsg}>⚠️ {error}</div>}
        </div>
        <div style={m.footer}>
          <button style={m.cancelBtn} onClick={onClose}>Keep Session</button>
          <button style={{ ...m.primaryBtn, backgroundColor: '#ef4444', opacity: deleting ? 0.6 : 1 }} onClick={handleCancel} disabled={deleting}>
            {deleting ? '⏳ Cancelling...' : '🗑️ Confirm Cancel'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Session Card ─────────────────────────────────────────────────
function SessionCard({ session, onView, onEdit, onDelete, onStart, onJoin }) {
  const { user } = useAuth();
  const currentUserId = String(user?._id || user?.id || '');
  const isMentor = String(session.mentor?._id) === currentUserId;

  const isBooked    = session.status === 'booked';
  const isActive    = session.status === 'active';
  const isCompleted = session.status === 'completed';

  // Scheduled time check — is it time to start?
  const scheduledTime = new Date(session.scheduledAt);
  const now = new Date();
  const minutesUntil = Math.round((scheduledTime - now) / 60000);
  const isTimeToStart = minutesUntil <= 15; // can start 15 min before

  return (
    <div style={card.container}>
      <div style={{ ...card.accent, backgroundColor: STATUS_COLOR[session.status] || '#888' }} />
      <div style={card.body}>
        <div style={card.topRow}>
          <div>
            <h3 style={card.skill}>{session.skill}</h3>
            <div style={card.roleChip}>{isMentor ? '🎓 You are the Mentor' : '📖 You are the Learner'}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <span style={{ ...card.badge, backgroundColor: STATUS_COLOR[session.status] + '22', color: STATUS_COLOR[session.status], border: `1px solid ${STATUS_COLOR[session.status]}` }}>
              {STATUS_ICON[session.status]} {session.status.toUpperCase()}
            </span>
            {session.quizPassed === true  && <span style={{ color: '#22c55e', fontSize: 13, fontWeight: 600 }}>✅ Passed</span>}
            {session.quizPassed === false && <span style={{ color: '#ef4444', fontSize: 13, fontWeight: 600 }}>❌ Failed</span>}
          </div>
        </div>

        <div style={card.metaGrid}>
          {[
            ['👤 Mentor',    session.mentor?.name  || '—'],
            ['🎓 Learner',   session.learner?.name || '—'],
            ['📅 Scheduled', new Date(session.scheduledAt).toLocaleString()],
            ['🪙 Tokens',    session.tokenAmount],
          ].map(([label, value]) => (
            <div key={label} style={card.metaItem}>
              <span style={card.metaLabel}>{label}</span>
              <span style={card.metaValue}>{value}</span>
            </div>
          ))}
        </div>

        {/* Countdown for booked sessions */}
        {isBooked && (
          <div style={{ marginBottom: 12, padding: '8px 12px', backgroundColor: isTimeToStart ? '#0d2e0d' : '#12120a', border: `1px solid ${isTimeToStart ? '#22c55e' : '#3a3000'}`, borderRadius: 8, fontSize: 13, color: isTimeToStart ? '#22c55e' : '#f59e0b' }}>
            {isTimeToStart
              ? minutesUntil <= 0 ? '🟢 Session time! Ready to start.' : `🟢 Starting soon — ${minutesUntil} min to go`
              : `⏰ Scheduled in ${minutesUntil > 1440 ? Math.round(minutesUntil/1440) + ' days' : minutesUntil > 60 ? Math.round(minutesUntil/60) + ' hours' : minutesUntil + ' minutes'}`
            }
          </div>
        )}

        <div style={card.actions}>
          {/* Always: View */}
          <button style={card.viewBtn} onClick={() => onView(session)}>👁️ View</button>

          {/* MENTOR: Start session (booked) */}
          {isMentor && isBooked && (
            <button style={card.startBtn} onClick={() => onStart(session)}>
              ▶ Start Session
            </button>
          )}

          {/* LEARNER: waiting message (booked) */}
          {!isMentor && isBooked && (
            <span style={{ fontSize: 13, color: '#f59e0b', padding: '7px 12px', backgroundColor: '#1a1500', border: '1px solid #3a3000', borderRadius: 8 }}>
              ⏳ Waiting for mentor to start
            </span>
          )}

          {/* BOTH: Join active session */}
          {isActive && (
            <button style={card.joinBtn} onClick={() => onJoin(session._id)}>
              🚀 Join Session
            </button>
          )}

          {/* MENTOR: Reschedule (booked only) */}
          {isMentor && isBooked && (
            <button style={card.editBtn} onClick={() => onEdit(session)}>✏️ Reschedule</button>
          )}

          {/* Completed + no quiz yet (learner) */}
          {isCompleted && !isMentor && session.quizPassed === null && (
            <button style={card.quizBtn} onClick={() => onJoin(session._id, true)}>🧠 Take Quiz</button>
          )}

          {/* Cancel — both can cancel booked */}
          {isBooked && (
            <button style={card.deleteBtn} onClick={() => onDelete(session, isMentor)}>🗑️ Cancel</button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main MySessions ──────────────────────────────────────────────
export default function MySessions() {
  const [sessions,          setSessions]          = useState([]);
  const [loading,           setLoading]           = useState(true);
  const [viewSession,       setViewSession]       = useState(null);
  const [editSession,       setEditSession]       = useState(null);
  const [deleteSession,     setDeleteSession]     = useState(null);
  const [deleteMentor,      setDeleteMentor]      = useState(false);
  const [startSession,      setStartSession]      = useState(null);
  const [starting,          setStarting]          = useState(false);
  const [filter,            setFilter]            = useState('all');
  const [search,            setSearch]            = useState('');
  const navigate = useNavigate();

  useEffect(() => { fetchSessions(); }, []);

  const fetchSessions = async () => {
    setLoading(true);
    try {
      const res = await API.get('/sessions/my-sessions');
      setSessions(res.data.sessions);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const handleStart = async (session) => {
    setStarting(true);
    try {
      await API.patch(`/sessions/start/${session._id}`);
      await fetchSessions();
      setStartSession(null);
      navigate(`/session/${session._id}`);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to start session.');
    } finally {
      setStarting(false);
    }
  };

  const counts = sessions.reduce((acc, s) => {
    acc[s.status] = (acc[s.status] || 0) + 1;
    return acc;
  }, {});

  const filtered = sessions
    .filter(s => filter === 'all' || s.status === filter)
    .filter(s => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        s.skill?.toLowerCase().includes(q) ||
        s.mentor?.name?.toLowerCase().includes(q) ||
        s.learner?.name?.toLowerCase().includes(q)
      );
    });

  return (
    <div style={s.root}>
      <div style={s.nav}>
        <h1 style={s.logo}>⚡ NEXUS-COGNITIVE</h1>
        <button style={s.backBtn} onClick={() => navigate('/dashboard')}>← Dashboard</button>
      </div>

      <div style={s.content}>
        <div style={s.pageHeader}>
          <div>
            <h2 style={s.title}>My Sessions</h2>
            <p style={s.subtitle}>{sessions.length} total session{sessions.length !== 1 ? 's' : ''}</p>
          </div>
          <button style={s.findBtn} onClick={() => navigate('/find-mentor')}>+ Book New Session</button>
        </div>

        <input
          style={s.searchInput}
          placeholder="🔍 Search by skill, mentor or learner..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        {sessions.length > 0 && (
          <div style={s.statsBar}>
            {[
              { label: 'Active',    status: 'active',    color: '#22c55e' },
              { label: 'Booked',    status: 'booked',    color: '#f59e0b' },
              { label: 'Completed', status: 'completed', color: '#6366f1' },
              { label: 'Cancelled', status: 'cancelled', color: '#ef4444' },
            ].map(({ label, status, color }) => counts[status] ? (
              <div key={status} style={s.statChip}>
                <span style={{ color, fontWeight: 700, fontSize: 20 }}>{counts[status]}</span>
                <span style={{ color: '#666', fontSize: 12 }}>{label}</span>
              </div>
            ) : null)}
          </div>
        )}

        {sessions.length > 0 && (
          <div style={s.filterBar}>
            {['all', 'active', 'booked', 'completed', 'cancelled'].map(f => (
              <button
                key={f}
                style={{ ...s.filterBtn, ...(filter === f ? s.filterActive : {}) }}
                onClick={() => setFilter(f)}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
                {f === 'all' ? ` (${sessions.length})` : counts[f] ? ` (${counts[f]})` : ''}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div style={s.center}><div style={s.spinner} /><p style={{ color: '#666', marginTop: 16 }}>Loading...</p></div>
        ) : sessions.length === 0 ? (
          <div style={s.emptyBox}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📭</div>
            <h3 style={{ color: '#fff', margin: '0 0 8px' }}>No sessions yet!</h3>
            <p style={{ color: '#666', margin: '0 0 24px' }}>Book your first session with a mentor.</p>
            <button style={s.findBtn} onClick={() => navigate('/find-mentor')}>🔍 Find a Mentor</button>
          </div>
        ) : filtered.length === 0 ? (
          <div style={s.center}><p style={{ color: '#666' }}>No sessions match your search/filter.</p></div>
        ) : (
          <div style={s.list}>
            {filtered.map(session => (
              <SessionCard
                key={session._id}
                session={session}
                onView={setViewSession}
                onEdit={setEditSession}
                onDelete={(s, isMentor) => { setDeleteSession(s); setDeleteMentor(isMentor); }}
                onStart={(s) => setStartSession(s)}
                onJoin={(id, quiz) => quiz ? navigate(`/quiz/${id}`) : navigate(`/session/${id}`)}
              />
            ))}
          </div>
        )}
      </div>

      {viewSession   && <ViewModal   session={viewSession}   onClose={() => setViewSession(null)} />}
      {startSession  && (
        <div style={m.overlay} onClick={() => setStartSession(null)}>
          <div style={{ ...m.box, maxWidth: 420 }} onClick={e => e.stopPropagation()}>
            <div style={m.header}>
              <h2 style={{ ...m.title, color: '#22c55e' }}>▶ Start Session</h2>
              <button style={m.closeBtn} onClick={() => setStartSession(null)}>✕</button>
            </div>
            <div style={m.body}>
              <div style={{ backgroundColor: '#0d2e0d', border: '1px solid #22c55e', borderRadius: 10, padding: 20, textAlign: 'center' }}>
                <div style={{ fontSize: 36, marginBottom: 12 }}>🚀</div>
                <p style={{ color: '#fff', fontWeight: 700, margin: '0 0 8px', fontSize: 16 }}>Ready to start?</p>
                <p style={{ color: '#888', fontSize: 14, margin: 0 }}>
                  <strong style={{ color: '#a5b4fc' }}>{startSession.skill}</strong> session with{' '}
                  <strong style={{ color: '#a5b4fc' }}>{startSession.learner?.name}</strong>
                </p>
              </div>
              <div style={{ backgroundColor: '#0d0d20', border: '1px solid #2a2a4a', borderRadius: 8, padding: 14, fontSize: 13, color: '#888' }}>
                ℹ️ Starting the session will notify the learner and allow both of you to enter the session workspace.
              </div>
            </div>
            <div style={m.footer}>
              <button style={m.cancelBtn} onClick={() => setStartSession(null)}>Not Yet</button>
              <button
                style={{ ...m.primaryBtn, backgroundColor: '#22c55e', color: '#000', opacity: starting ? 0.6 : 1 }}
                onClick={() => handleStart(startSession)}
                disabled={starting}
              >
                {starting ? '⏳ Starting...' : '🚀 Start Now'}
              </button>
            </div>
          </div>
        </div>
      )}
      {editSession   && <EditModal   session={editSession}   onClose={() => setEditSession(null)}   onSaved={fetchSessions} />}
      {deleteSession && <DeleteModal session={deleteSession} isMentorCancelling={deleteMentor} onClose={() => { setDeleteSession(null); setDeleteMentor(false); }} onDeleted={fetchSessions} />}
    </div>
  );
}

// ─── Styles ───────────────────────────────────────────────────────
const card = {
  container: { display: 'flex', backgroundColor: '#0f0f1e', borderRadius: 14, border: '1px solid #1e1e3a', overflow: 'hidden' },
  accent:    { width: 4, flexShrink: 0 },
  body:      { flex: 1, padding: '20px 24px' },
  topRow:    { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  skill:     { margin: '0 0 6px', fontSize: 20, color: '#a5b4fc', fontWeight: 700 },
  roleChip:  { fontSize: 12, color: '#555' },
  badge:     { padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700 },
  metaGrid:  { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 24px', marginBottom: 20 },
  metaItem:  { display: 'flex', flexDirection: 'column', gap: 2 },
  metaLabel: { fontSize: 11, color: '#444' },
  metaValue: { fontSize: 13, color: '#ccc' },
  actions:   { display: 'flex', gap: 8, flexWrap: 'wrap' },
  viewBtn:   { padding: '7px 16px', backgroundColor: '#12122a', color: '#a5b4fc', border: '1px solid #2a2a5a', borderRadius: 8, cursor: 'pointer', fontSize: 13 },
  editBtn:   { padding: '7px 16px', backgroundColor: '#1a1800', color: '#f59e0b', border: '1px solid #3a3000', borderRadius: 8, cursor: 'pointer', fontSize: 13 },
  joinBtn:   { padding: '7px 16px', backgroundColor: '#0d2e0d', color: '#22c55e', border: '1px solid #1a5a1a', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600 },
  quizBtn:   { padding: '7px 16px', backgroundColor: '#12103a', color: '#818cf8', border: '1px solid #2a2860', borderRadius: 8, cursor: 'pointer', fontSize: 13 },
  startBtn:  { padding: '7px 16px', backgroundColor: '#0d2e0d', color: '#22c55e', border: '1px solid #22c55e', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 700 },
  deleteBtn: { padding: '7px 16px', backgroundColor: '#2d0a0a', color: '#ef4444', border: '1px solid #5a1a1a', borderRadius: 8, cursor: 'pointer', fontSize: 13 },
};

const m = {
  overlay:      { position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 },
  box:          { backgroundColor: '#0f0f1e', borderRadius: 16, border: '1px solid #1e1e3a', width: '100%', maxWidth: 580, maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  header:       { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 24px', borderBottom: '1px solid #1e1e3a' },
  title:        { margin: 0, fontSize: 18, color: '#a5b4fc', fontWeight: 700 },
  closeBtn:     { background: 'none', border: 'none', color: '#666', fontSize: 18, cursor: 'pointer', padding: '4px 8px' },
  body:         { flex: 1, padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 },
  footer:       { display: 'flex', justifyContent: 'flex-end', gap: 10, padding: '14px 24px', borderTop: '1px solid #1e1e3a' },
  statusBanner: { padding: '12px 16px', borderRadius: 10, border: '1px solid', display: 'flex', alignItems: 'center' },
  grid:         { borderRadius: 10, overflow: 'hidden', border: '1px solid #1e1e3a' },
  row:          { display: 'flex', justifyContent: 'space-between', padding: '10px 16px', borderBottom: '1px solid #1a1a2e' },
  rowLabel:     { color: '#555', fontSize: 13 },
  rowValue:     { color: '#ccc', fontSize: 13, textAlign: 'right', maxWidth: '60%', wordBreak: 'break-all' },
  transcript:   { backgroundColor: '#080814', border: '1px solid #1e1e3a', borderRadius: 8, padding: 14, color: '#888', fontSize: 12, fontFamily: 'monospace', maxHeight: 160, overflow: 'auto', margin: 0, whiteSpace: 'pre-wrap' },
  cancelBtn:    { padding: '9px 20px', backgroundColor: 'transparent', color: '#888', border: '1px solid #333', borderRadius: 8, cursor: 'pointer', fontSize: 14 },
  primaryBtn:   { padding: '9px 20px', backgroundColor: '#6366f1', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600 },
  input:        { width: '100%', padding: '10px 14px', backgroundColor: '#080814', border: '1px solid #2a2a4a', borderRadius: 8, color: '#fff', fontSize: 14, outline: 'none', boxSizing: 'border-box' },
  errMsg:       { backgroundColor: '#2d0a0a', border: '1px solid #ef4444', borderRadius: 8, padding: '10px 14px', color: '#ef4444', fontSize: 13 },
};

const s = {
  root:        { minHeight: '100vh', backgroundColor: '#080814', color: '#fff', fontFamily: 'system-ui, sans-serif' },
  nav:         { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 32px', backgroundColor: '#0d0d20', borderBottom: '1px solid #1a1a35' },
  logo:        { color: '#6366f1', margin: 0, fontSize: 18, fontWeight: 800 },
  backBtn:     { padding: '8px 16px', backgroundColor: 'transparent', border: '1px solid #2a2a4a', color: '#888', borderRadius: 8, cursor: 'pointer', fontSize: 13 },
  content:     { padding: '32px', maxWidth: 860, margin: '0 auto' },
  pageHeader:  { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  title:       { margin: '0 0 4px', fontSize: 28, fontWeight: 800 },
  subtitle:    { margin: 0, color: '#555', fontSize: 14 },
  findBtn:     { padding: '10px 20px', backgroundColor: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap' },
  searchInput: { width: '100%', padding: '12px 16px', backgroundColor: '#0f0f1e', border: '1px solid #1e1e3a', borderRadius: 10, color: '#fff', fontSize: 14, marginBottom: 16, outline: 'none', boxSizing: 'border-box' },
  statsBar:    { display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' },
  statChip:    { display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: '#0f0f1e', border: '1px solid #1e1e3a', borderRadius: 10, padding: '10px 20px', gap: 2 },
  filterBar:   { display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' },
  filterBtn:   { padding: '7px 16px', backgroundColor: '#0f0f1e', border: '1px solid #1e1e3a', color: '#666', borderRadius: 20, cursor: 'pointer', fontSize: 13 },
  filterActive:{ backgroundColor: '#12122a', border: '1px solid #6366f1', color: '#a5b4fc' },
  list:        { display: 'flex', flexDirection: 'column', gap: 14 },
  center:      { display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '60px 0' },
  spinner:     { width: 36, height: 36, border: '3px solid #1a1a2e', borderTop: '3px solid #6366f1', borderRadius: '50%' },
  emptyBox:    { textAlign: 'center', padding: 60, backgroundColor: '#0f0f1e', borderRadius: 16, border: '1px solid #1e1e3a' },
};