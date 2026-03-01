import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API from '../api/axios';

export default function BookSession() {
  const { mentorId } = useParams();
  const navigate = useNavigate();
  const [mentor, setMentor] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [form, setForm] = useState({
    skill: '',
    tokenAmount: 50,
    scheduledAt: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchMentorAndWallet();
  }, []);

  const fetchMentorAndWallet = async () => {
    try {
      const [mentorsRes, walletRes] = await Promise.all([
        API.get('/users/mentors'),
        API.get('/wallet/balance')
      ]);
      const foundMentor = mentorsRes.data.find(m => m._id === mentorId);
      setMentor(foundMentor);
      setWallet(walletRes.data);
      if (foundMentor?.teachingSkills?.length > 0) {
        setForm(f => ({ ...f, skill: foundMentor.teachingSkills[0] }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleBook = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await API.post('/sessions/book', {
        mentorId,
        skill: form.skill,
        tokenAmount: Number(form.tokenAmount),
        scheduledAt: form.scheduledAt
      });
      setSuccess('Session booked successfully!');
      setTimeout(() => navigate('/my-sessions'), 2000);
    } catch (err) {
      setError(err.response?.data?.message || 'Booking failed');
    }
    setLoading(false);
  };

  if (!mentor) return (
    <div style={{ color: '#fff', textAlign: 'center', marginTop: '100px' }}>
      Loading...
    </div>
  );

  return (
    <div style={styles.container}>
      <div style={styles.navbar}>
        <h1 style={styles.logo}>NEXUS-COGNITIVE</h1>
        <button style={styles.backBtn} onClick={() => navigate('/find-mentor')}>
          ← Back
        </button>
      </div>

      <div style={styles.content}>
        <h2 style={styles.title}>Book a Session</h2>

        <div style={styles.mentorCard}>
          <div style={styles.avatar}>
            {mentor.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h3 style={styles.mentorName}>{mentor.name}</h3>
            <p style={styles.trustScore}>Trust Score: {mentor.trustScore}/100</p>
          </div>
        </div>

        {wallet && (
          <div style={styles.balanceBar}>
            💰 Your Balance: <strong>{wallet.walletBalance} tokens</strong>
          </div>
        )}

        {success && <p style={styles.success}>{success}</p>}
        {error && <p style={styles.error}>{error}</p>}

        <form onSubmit={handleBook} style={styles.form}>
          <label style={styles.label}>Select Skill</label>
          <select
            style={styles.input}
            value={form.skill}
            onChange={(e) => setForm({...form, skill: e.target.value})}
            required
          >
            {mentor.teachingSkills.map((s, i) => (
              <option key={i} value={s}>{s}</option>
            ))}
          </select>

          <label style={styles.label}>Token Amount</label>
          <input
            style={styles.input}
            type="number"
            min="1"
            max={wallet?.walletBalance}
            value={form.tokenAmount}
            onChange={(e) => setForm({...form, tokenAmount: e.target.value})}
            required
          />
          <p style={styles.hint}>
            Mentor gets 90% ({Math.floor(form.tokenAmount * 0.9)} tokens) if you pass
          </p>

          <label style={styles.label}>Schedule Date & Time</label>
          <input
            style={styles.input}
            type="datetime-local"
            value={form.scheduledAt}
            onChange={(e) => setForm({...form, scheduledAt: e.target.value})}
            required
          />

          <button
            style={styles.button}
            type="submit"
            disabled={loading}
          >
            {loading ? 'Booking...' : `Book Session (${form.tokenAmount} tokens)`}
          </button>
        </form>
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', backgroundColor: '#0f0f1a', color: '#fff' },
  navbar: {
    display: 'flex', justifyContent: 'space-between',
    alignItems: 'center', padding: '16px 32px',
    backgroundColor: '#1a1a2e', borderBottom: '1px solid #333',
  },
  logo: { color: '#6366f1', margin: 0 },
  backBtn: {
    padding: '8px 16px', backgroundColor: 'transparent',
    border: '1px solid #333', color: '#fff',
    borderRadius: '8px', cursor: 'pointer',
  },
  content: { padding: '32px', maxWidth: '600px', margin: '0 auto' },
  title: { fontSize: '28px', marginBottom: '24px' },
  mentorCard: {
    display: 'flex', alignItems: 'center', gap: '16px',
    backgroundColor: '#1a1a2e', padding: '20px',
    borderRadius: '12px', marginBottom: '24px',
    border: '1px solid #333',
  },
  avatar: {
    width: '56px', height: '56px', borderRadius: '50%',
    backgroundColor: '#6366f1', display: 'flex',
    alignItems: 'center', justifyContent: 'center',
    fontSize: '24px', fontWeight: 'bold',
  },
  mentorName: { margin: 0, fontSize: '20px' },
  trustScore: { margin: '4px 0 0 0', color: '#888' },
  balanceBar: {
    backgroundColor: '#1a1a2e', padding: '12px 20px',
    borderRadius: '8px', marginBottom: '24px',
    border: '1px solid #6366f1', color: '#888',
  },
  form: {
    backgroundColor: '#1a1a2e', padding: '24px',
    borderRadius: '12px', border: '1px solid #333',
  },
  label: { display: 'block', marginBottom: '8px', color: '#888' },
  input: {
    width: '100%', padding: '12px', marginBottom: '16px',
    borderRadius: '8px', border: '1px solid #333',
    backgroundColor: '#0f0f1a', color: '#fff',
    fontSize: '16px', boxSizing: 'border-box',
  },
  hint: { color: '#6366f1', fontSize: '14px', marginTop: '-12px', marginBottom: '16px' },
  button: {
    width: '100%', padding: '14px',
    backgroundColor: '#6366f1', color: '#fff',
    border: 'none', borderRadius: '8px',
    fontSize: '16px', cursor: 'pointer', marginTop: '8px',
  },
  success: { color: '#22c55e', textAlign: 'center', marginBottom: '16px' },
  error: { color: '#ef4444', textAlign: 'center', marginBottom: '16px' },
};