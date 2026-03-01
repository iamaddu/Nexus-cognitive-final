import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import API from '../api/axios';
import NotificationBell from '../components/NotificationBell';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [wallet, setWallet] = useState(null);
  const [profile, setProfile] = useState(null);

  useEffect(() => { fetchWallet(); fetchProfile(); }, []);

  const fetchWallet = async () => {
    try {
      const res = await API.get('/wallet/balance');
      setWallet(res.data);
    } catch (err) { console.error(err); }
  };

  const fetchProfile = async () => {
    try {
      const res = await API.get('/users/me');
      setProfile(res.data);
    } catch (err) { console.error(err); }
  };

  const handleLogout = () => { logout(); navigate('/login'); };

  const trustColor = wallet?.trustScore >= 80 ? '#22c55e' : wallet?.trustScore >= 50 ? '#f59e0b' : '#ef4444';

  return (
    <div style={s.root}>
      {/* Navbar */}
      <div style={s.nav}>
        <h1 style={s.logo}>⚡ NEXUS-COGNITIVE</h1>
        <div style={s.navRight}>
          <NotificationBell />
          <button style={s.profileBtn} onClick={() => navigate('/profile')}>👤 Profile</button>
          <button style={s.logoutBtn} onClick={handleLogout}>Logout</button>
        </div>
      </div>

      <div style={s.content}>
        {/* Welcome */}
        <div style={s.welcomeRow}>
          <div>
            <h2 style={s.welcome}>Welcome, {user?.name}! 👋</h2>
            <div style={s.roleBadges}>
              <span style={s.learnerBadge}>📖 Learner</span>
              {profile?.isMentor && <span style={s.mentorBadge}>🎓 Mentor</span>}
            </div>
          </div>
        </div>

        {/* Wallet Card */}
        <div style={s.walletCard}>
          <div style={s.walletLeft}>
            <div style={s.walletLabel}>🪙 Your Wallet</div>
            <div style={s.walletBalance}>{wallet?.walletBalance ?? '...'} <span style={s.walletUnit}>Tokens</span></div>
            {wallet?.escrowBalance > 0 && (
              <div style={s.escrow}>🔒 {wallet.escrowBalance} tokens locked in escrow</div>
            )}
          </div>
          <div style={s.walletRight}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ ...s.trustNum, color: trustColor }}>{wallet?.trustScore ?? '...'}</div>
              <div style={s.trustLabel}>Trust Score</div>
            </div>
            <button style={s.addBtn} onClick={() => navigate('/add-tokens')}>+ Add Tokens</button>
          </div>
        </div>

        {/* Mentor skills card (if mentor) */}
        {profile?.isMentor && profile?.teachingSkills?.length > 0 && (
          <div style={s.mentorCard}>
            <div style={s.mentorCardLeft}>
              <div style={s.mentorTitle}>🎓 You are a Mentor!</div>
              <div style={s.mentorSub}>Learners can find and book you for these skills:</div>
              <div style={s.skillsRow}>
                {profile.teachingSkills.map(skill => (
                  <span key={skill} style={s.skillTag}>{skill}</span>
                ))}
              </div>
            </div>
            <button style={s.editSkillsBtn} onClick={() => navigate('/profile')}>
              ✏️ Edit Skills
            </button>
          </div>
        )}

        {/* How it works banner */}
        <div style={s.howBanner}>
          <span style={s.howStep}><span style={s.howNum}>1</span> Add Tokens</span>
          <span style={s.howArrow}>→</span>
          <span style={s.howStep}><span style={s.howNum}>2</span> Book a Mentor</span>
          <span style={s.howArrow}>→</span>
          <span style={s.howStep}><span style={s.howNum}>3</span> Learn Together</span>
          <span style={s.howArrow}>→</span>
          <span style={s.howStep}><span style={s.howNum}>4</span> Take Quiz → Get Verified</span>
        </div>

        {/* Action Cards */}
        <div style={s.cards}>
          <div style={s.card} onClick={() => navigate('/find-mentor')}>
            <div style={s.cardIcon}>🔍</div>
            <h3 style={s.cardTitle}>Find a Mentor</h3>
            <p style={s.cardDesc}>Browse mentors by skill and book a learning session</p>
            <button style={s.cardBtn}>Find Mentor →</button>
          </div>

          <div style={s.card} onClick={() => navigate('/my-sessions')}>
            <div style={s.cardIcon}>📅</div>
            <h3 style={s.cardTitle}>My Sessions</h3>
            <p style={s.cardDesc}>View all your sessions — as learner and as mentor</p>
            <button style={s.cardBtn}>My Sessions →</button>
          </div>

          <div style={{ ...s.card, borderColor: profile?.isMentor ? '#22c55e33' : '#1e1e3a' }}
            onClick={() => navigate(profile?.isMentor ? '/profile' : '/become-mentor')}>
            <div style={s.cardIcon}>{profile?.isMentor ? '✏️' : '🎓'}</div>
            <h3 style={s.cardTitle}>{profile?.isMentor ? 'Manage Skills' : 'Become a Mentor'}</h3>
            <p style={s.cardDesc}>
              {profile?.isMentor
                ? 'Add or remove the skills you teach'
                : 'Share what you know and earn tokens from learners'}
            </p>
            <button style={{ ...s.cardBtn, backgroundColor: profile?.isMentor ? '#22c55e' : '#6366f1' }}>
              {profile?.isMentor ? 'Edit Skills →' : 'Become a Mentor →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const s = {
  root:         { minHeight: '100vh', backgroundColor: '#080814', color: '#fff', fontFamily: 'system-ui, sans-serif' },
  nav:          { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 32px', backgroundColor: '#0d0d20', borderBottom: '1px solid #1a1a35' },
  logo:         { color: '#6366f1', margin: 0, fontSize: 18, fontWeight: 800 },
  navRight:     { display: 'flex', alignItems: 'center', gap: 12 },
  profileBtn:   { padding: '8px 16px', backgroundColor: '#12122a', border: '1px solid #2a2a4a', color: '#a5b4fc', borderRadius: 8, cursor: 'pointer', fontSize: 13 },
  logoutBtn:    { padding: '8px 16px', backgroundColor: 'transparent', border: '1px solid #ef4444', color: '#ef4444', borderRadius: 8, cursor: 'pointer', fontSize: 13 },
  content:      { maxWidth: 900, margin: '0 auto', padding: '32px 24px' },
  welcomeRow:   { marginBottom: 20 },
  welcome:      { margin: '0 0 8px', fontSize: 26, fontWeight: 800 },
  roleBadges:   { display: 'flex', gap: 8 },
  learnerBadge: { padding: '4px 12px', backgroundColor: '#12123a', border: '1px solid #6366f1', color: '#a5b4fc', borderRadius: 20, fontSize: 12 },
  mentorBadge:  { padding: '4px 12px', backgroundColor: '#0d2e0d', border: '1px solid #22c55e', color: '#22c55e', borderRadius: 20, fontSize: 12 },
  walletCard:   { display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f0f1e', border: '1px solid #6366f133', borderRadius: 16, padding: '24px 28px', marginBottom: 16 },
  walletLeft:   { flex: 1 },
  walletLabel:  { color: '#6366f1', fontWeight: 700, marginBottom: 8, fontSize: 14 },
  walletBalance:{ fontSize: 44, fontWeight: 900, marginBottom: 6 },
  walletUnit:   { fontSize: 20, color: '#555' },
  escrow:       { color: '#f59e0b', fontSize: 13 },
  walletRight:  { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 },
  trustNum:     { fontSize: 36, fontWeight: 800 },
  trustLabel:   { color: '#555', fontSize: 12 },
  addBtn:       { padding: '10px 20px', backgroundColor: '#6366f1', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 },
  mentorCard:   { display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0d1f0d', border: '1px solid #22c55e44', borderRadius: 16, padding: '20px 24px', marginBottom: 16 },
  mentorCardLeft:{ flex: 1 },
  mentorTitle:  { color: '#22c55e', fontWeight: 700, marginBottom: 4 },
  mentorSub:    { color: '#666', fontSize: 13, marginBottom: 12 },
  skillsRow:    { display: 'flex', flexWrap: 'wrap', gap: 8 },
  skillTag:     { padding: '4px 12px', backgroundColor: '#0f2e0f', border: '1px solid #22c55e', color: '#22c55e', borderRadius: 20, fontSize: 12 },
  editSkillsBtn:{ padding: '10px 18px', backgroundColor: 'transparent', border: '1px solid #22c55e', color: '#22c55e', borderRadius: 8, cursor: 'pointer', whiteSpace: 'nowrap', marginLeft: 16 },
  howBanner:    { display: 'flex', alignItems: 'center', gap: 8, backgroundColor: '#0f0f1e', border: '1px solid #1e1e3a', borderRadius: 12, padding: '14px 20px', marginBottom: 20, flexWrap: 'wrap' },
  howStep:      { display: 'flex', alignItems: 'center', gap: 8, color: '#888', fontSize: 13 },
  howNum:       { width: 22, height: 22, borderRadius: '50%', backgroundColor: '#6366f1', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700 },
  howArrow:     { color: '#333' },
  cards:        { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 },
  card:         { backgroundColor: '#0f0f1e', border: '1px solid #1e1e3a', borderRadius: 16, padding: 24, cursor: 'pointer', transition: 'border-color 0.2s' },
  cardIcon:     { fontSize: 32, marginBottom: 12 },
  cardTitle:    { margin: '0 0 8px', fontSize: 16, fontWeight: 700, color: '#a5b4fc' },
  cardDesc:     { color: '#555', fontSize: 13, marginBottom: 20, lineHeight: 1.5, minHeight: 40 },
  cardBtn:      { width: '100%', padding: '10px', backgroundColor: '#6366f1', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 },
};