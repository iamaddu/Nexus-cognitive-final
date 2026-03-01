import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import API from '../api/axios';

const DEFAULT_SKILLS = [
  'Python', 'JavaScript', 'React', 'Node.js', 'Java', 'C++', 'C',
  'Machine Learning', 'Deep Learning', 'Data Science', 'AI/ML',
  'SQL', 'MongoDB', 'PostgreSQL', 'MySQL',
  'HTML/CSS', 'TypeScript', 'Angular', 'Vue.js',
  'Flutter', 'React Native', 'Android', 'iOS/Swift',
  'Django', 'FastAPI', 'Express.js', 'Spring Boot',
  'DSA', 'System Design', 'DevOps', 'Docker', 'AWS',
  'Cybersecurity', 'Blockchain', 'Unity/Game Dev',
  'Figma/UI Design', 'Digital Marketing', 'Excel', 'PowerBI',
  'Photography', 'Video Editing', 'Content Writing', 'SEO',
];

export default function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [activeTab, setActiveTab] = useState('info');
  const [teachingSkills, setTeachingSkills] = useState([]);
  const [allSkills, setAllSkills] = useState(DEFAULT_SKILLS);
  const [customSkill, setCustomSkill] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dailyMsg, setDailyMsg] = useState('');
  const [claimingReward, setClaimingReward] = useState(false);

  useEffect(() => { fetchProfile(); }, []);

  const fetchProfile = async () => {
    try {
      const res = await API.get('/users/me');
      setProfile(res.data);
      setTeachingSkills(res.data.teachingSkills || []);
      // Add any custom skills they already have
      const custom = (res.data.teachingSkills || []).filter(s => !DEFAULT_SKILLS.includes(s));
      if (custom.length > 0) setAllSkills(prev => [...prev, ...custom.filter(s => !prev.includes(s))]);
    } catch (err) { console.error(err); }
  };

  const toggleSkill = (skill) => {
    setTeachingSkills(prev =>
      prev.includes(skill) ? prev.filter(s => s !== skill) : [...prev, skill]
    );
  };

  const addCustomSkill = () => {
    const skill = customSkill.trim();
    if (!skill) return;
    if (!allSkills.includes(skill)) setAllSkills(prev => [...prev, skill]);
    if (!teachingSkills.includes(skill)) setTeachingSkills(prev => [...prev, skill]);
    setCustomSkill('');
  };

  const saveSkills = async () => {
    setSaving(true);
    try {
      await API.patch('/users/update-skills', { teachingSkills });
      if (teachingSkills.length > 0) {
        await API.patch('/users/become-mentor', { teachingSkills });
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
      fetchProfile();
    } catch (err) { alert('Failed to save'); }
    setSaving(false);
  };

  const claimDailyReward = async () => {
    setClaimingReward(true);
    try {
      const res = await API.post('/wallet/daily-reward');
      setDailyMsg(`🎁 ${res.data.message} New balance: ${res.data.newBalance} tokens`);
      fetchProfile();
    } catch (err) {
      setDailyMsg(err.response?.data?.message || 'Error');
    }
    setClaimingReward(false);
    setTimeout(() => setDailyMsg(''), 5000);
  };

  if (!profile) return (
    <div style={s.center}><div style={s.spinner} /></div>
  );

  const trustColor = profile.trustScore >= 80 ? '#22c55e' : profile.trustScore >= 50 ? '#f59e0b' : '#ef4444';

  return (
    <div style={s.root}>
      <div style={s.nav}>
        <h1 style={s.logo}>⚡ NEXUS-COGNITIVE</h1>
        <button style={s.backBtn} onClick={() => navigate('/dashboard')}>← Dashboard</button>
      </div>

      <div style={s.content}>
        {/* Profile Header */}
        <div style={s.profileHeader}>
          <div style={s.avatar}>{profile.name?.charAt(0).toUpperCase()}</div>
          <div style={s.headerInfo}>
            <h2 style={s.name}>{profile.name}</h2>
            <p style={s.email}>{profile.email}</p>
            <div style={s.badges}>
              <span style={s.learnerBadge}>📖 Learner</span>
              {profile.isMentor && <span style={s.mentorBadge}>🎓 Mentor</span>}
            </div>
          </div>
          <div style={s.statsBox}>
            <div style={s.stat}>
              <div style={{ ...s.statNum, color: trustColor }}>{profile.trustScore}</div>
              <div style={s.statLabel}>Trust Score</div>
            </div>
            <div style={s.stat}>
              <div style={s.statNum}>{profile.walletBalance}</div>
              <div style={s.statLabel}>Tokens</div>
            </div>
            <div style={s.stat}>
              <div style={s.statNum}>{profile.escrowBalance || 0}</div>
              <div style={s.statLabel}>In Escrow</div>
            </div>
          </div>
        </div>

        {/* Daily Reward */}
        <div style={s.rewardCard}>
          <div>
            <div style={{ fontWeight: 700, color: '#f59e0b' }}>🎁 Daily Reward</div>
            <div style={{ color: '#666', fontSize: 13 }}>Claim 50 free tokens every day!</div>
            {dailyMsg && <div style={{ color: '#22c55e', fontSize: 13, marginTop: 4 }}>{dailyMsg}</div>}
          </div>
          <button
            style={{ ...s.rewardBtn, opacity: claimingReward ? 0.6 : 1 }}
            onClick={claimDailyReward}
            disabled={claimingReward}
          >
            {claimingReward ? '⏳...' : '🎁 Claim'}
          </button>
        </div>

        {/* Tabs */}
        <div style={s.tabs}>
          {[
            { id: 'info', label: '👤 Info' },
            { id: 'teaching', label: '🎓 Teaching Skills' },
            { id: 'trust', label: '⭐ Trust Score' },
          ].map(tab => (
            <button key={tab.id}
              style={{ ...s.tab, ...(activeTab === tab.id ? s.tabActive : {}) }}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB: Info */}
        {activeTab === 'info' && (
          <div style={s.tabContent}>
            <div style={s.infoGrid}>
              {[
                ['Name', profile.name],
                ['Email', profile.email],
                ['Role', profile.isMentor ? 'Learner + Mentor' : 'Learner'],
                ['Member Since', new Date(profile.createdAt || Date.now()).toLocaleDateString()],
                ['Trust Score', `${profile.trustScore}/100`],
                ['Wallet', `${profile.walletBalance} tokens`],
              ].map(([k, v]) => (
                <div key={k} style={s.infoRow}>
                  <span style={s.infoLabel}>{k}</span>
                  <span style={s.infoValue}>{v}</span>
                </div>
              ))}
            </div>

            {profile.teachingSkills?.length > 0 && (
              <div style={s.section}>
                <div style={s.sectionTitle}>Skills I Teach</div>
                <div style={s.skillsRow}>
                  {profile.teachingSkills.map(s2 => (
                    <span key={s2} style={s.skillChip}>{s2}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: Teaching Skills */}
        {activeTab === 'teaching' && (
          <div style={s.tabContent}>
            <p style={{ color: '#666', marginBottom: 16 }}>
              Add or remove skills you can teach. Learners will find you when they search for these skills.
            </p>

            {/* Custom skill input */}
            <div style={s.customRow}>
              <input
                style={{ ...s.input, flex: 1, margin: 0 }}
                placeholder="Type a skill not in the list below..."
                value={customSkill}
                onChange={e => setCustomSkill(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addCustomSkill()}
              />
              <button style={s.addBtn} onClick={addCustomSkill}>+ Add</button>
            </div>

            {/* Skills grid */}
            <div style={s.skillsGrid}>
              {allSkills.map(skill => {
                const selected = teachingSkills.includes(skill);
                const isCustom = !DEFAULT_SKILLS.includes(skill);
                return (
                  <button key={skill}
                    style={{
                      ...s.skillBtn,
                      backgroundColor: selected ? '#1e1b4b' : '#0f0f1e',
                      borderColor: selected ? '#6366f1' : isCustom ? '#f59e0b' : '#1e1e3a',
                      color: selected ? '#a5b4fc' : isCustom ? '#f59e0b' : '#666',
                    }}
                    onClick={() => toggleSkill(skill)}
                  >
                    {selected ? '✅ ' : isCustom ? '⭐ ' : ''}{skill}
                  </button>
                );
              })}
            </div>

            {/* Selected */}
            <div style={s.selectedBox}>
              {teachingSkills.length > 0 ? (
                <>
                  <span style={{ color: '#22c55e', fontWeight: 600 }}>
                    ✅ {teachingSkills.length} skill{teachingSkills.length > 1 ? 's' : ''} selected:
                  </span>
                  <span style={{ color: '#888', fontSize: 13 }}> {teachingSkills.join(', ')}</span>
                </>
              ) : (
                <span style={{ color: '#f59e0b' }}>⚠️ No skills selected — you won't appear as a mentor</span>
              )}
            </div>

            {saved && <div style={s.successMsg}>✅ Skills saved successfully!</div>}

            <button
              style={{ ...s.saveBtn, opacity: saving ? 0.6 : 1 }}
              onClick={saveSkills}
              disabled={saving}
            >
              {saving ? '⏳ Saving...' : '💾 Save Skills'}
            </button>
          </div>
        )}

        {/* TAB: Trust Score */}
        {activeTab === 'trust' && (
          <div style={s.tabContent}>
            <div style={s.trustCard}>
              <div style={{ ...s.trustScore, color: trustColor }}>{profile.trustScore}</div>
              <div style={s.trustLabel}>/ 100</div>
              <div style={{ ...s.trustStatus, color: trustColor }}>
                {profile.trustScore >= 80 ? '✅ Good Standing' : profile.trustScore >= 50 ? '⚠️ At Risk' : '❌ Restricted'}
              </div>
            </div>

            <div style={s.trustBar}>
              <div style={{ ...s.trustFill, width: `${profile.trustScore}%`, backgroundColor: trustColor }} />
            </div>

            <div style={s.section}>
              <div style={s.sectionTitle}>How Trust Score Works</div>
              {[
                ['✅ +1', 'Learner passes quiz'],
                ['✅ +2', 'Mentor when learner passes'],
                ['❌ -5', 'Learner fails quiz'],
                ['❌ -1', 'Mentor when learner fails (repeated)'],
              ].map(([change, reason]) => (
                <div key={reason} style={s.trustRow}>
                  <span style={{ color: change.includes('+') ? '#22c55e' : '#ef4444', fontWeight: 700, width: 50 }}>{change}</span>
                  <span style={{ color: '#888', fontSize: 13 }}>{reason}</span>
                </div>
              ))}
            </div>

            <div style={s.section}>
              <div style={s.sectionTitle}>Score Effects</div>
              {[
                ['80-100', '✅ Full access, normal fees'],
                ['50-79', '⚠️ Higher fees on fail'],
                ['30-49', '🚫 Booking restricted'],
                ['0-29', '❌ Account review'],
              ].map(([range, effect]) => (
                <div key={range} style={s.trustRow}>
                  <span style={{ color: '#a5b4fc', fontWeight: 700, width: 70 }}>{range}</span>
                  <span style={{ color: '#888', fontSize: 13 }}>{effect}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const s = {
  root:        { minHeight: '100vh', backgroundColor: '#080814', color: '#fff', fontFamily: 'system-ui, sans-serif' },
  nav:         { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 32px', backgroundColor: '#0d0d20', borderBottom: '1px solid #1a1a35' },
  logo:        { color: '#6366f1', margin: 0, fontSize: 18, fontWeight: 800 },
  backBtn:     { padding: '8px 16px', backgroundColor: 'transparent', border: '1px solid #2a2a4a', color: '#888', borderRadius: 8, cursor: 'pointer' },
  content:     { maxWidth: 800, margin: '0 auto', padding: '32px 24px' },
  center:      { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#080814' },
  spinner:     { width: 36, height: 36, border: '3px solid #1a1a2e', borderTop: '3px solid #6366f1', borderRadius: '50%' },
  profileHeader: { display: 'flex', gap: 20, alignItems: 'center', backgroundColor: '#0f0f1e', border: '1px solid #1e1e3a', borderRadius: 16, padding: 24, marginBottom: 16 },
  avatar:      { width: 72, height: 72, borderRadius: '50%', backgroundColor: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, fontWeight: 800, flexShrink: 0 },
  headerInfo:  { flex: 1 },
  name:        { margin: '0 0 4px', fontSize: 22, fontWeight: 800 },
  email:       { margin: '0 0 8px', color: '#666', fontSize: 14 },
  badges:      { display: 'flex', gap: 8 },
  learnerBadge:{ padding: '3px 10px', backgroundColor: '#12123a', border: '1px solid #6366f1', color: '#a5b4fc', borderRadius: 20, fontSize: 12 },
  mentorBadge: { padding: '3px 10px', backgroundColor: '#0d2e0d', border: '1px solid #22c55e', color: '#22c55e', borderRadius: 20, fontSize: 12 },
  statsBox:    { display: 'flex', gap: 20 },
  stat:        { textAlign: 'center' },
  statNum:     { fontSize: 24, fontWeight: 800, color: '#a5b4fc' },
  statLabel:   { fontSize: 11, color: '#555', marginTop: 2 },
  rewardCard:  { display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1a1500', border: '1px solid #f59e0b', borderRadius: 12, padding: '16px 20px', marginBottom: 20 },
  rewardBtn:   { padding: '10px 20px', backgroundColor: '#f59e0b', color: '#000', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700 },
  tabs:        { display: 'flex', gap: 0, marginBottom: 0, borderBottom: '1px solid #1e1e3a' },
  tab:         { padding: '12px 24px', background: 'none', border: 'none', borderBottom: '2px solid transparent', color: '#555', cursor: 'pointer', fontSize: 14 },
  tabActive:   { color: '#a5b4fc', borderBottomColor: '#6366f1' },
  tabContent:  { backgroundColor: '#0f0f1e', border: '1px solid #1e1e3a', borderTop: 'none', borderRadius: '0 0 16px 16px', padding: 24 },
  infoGrid:    { display: 'flex', flexDirection: 'column', gap: 0, border: '1px solid #1e1e3a', borderRadius: 10, overflow: 'hidden', marginBottom: 20 },
  infoRow:     { display: 'flex', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid #1a1a2e' },
  infoLabel:   { color: '#555', fontSize: 13 },
  infoValue:   { color: '#ccc', fontSize: 13, fontWeight: 500 },
  section:     { marginTop: 20 },
  sectionTitle:{ color: '#6366f1', fontWeight: 700, fontSize: 13, marginBottom: 12 },
  skillsRow:   { display: 'flex', flexWrap: 'wrap', gap: 8 },
  skillChip:   { padding: '6px 14px', backgroundColor: '#12123a', border: '1px solid #6366f1', color: '#a5b4fc', borderRadius: 20, fontSize: 13 },
  customRow:   { display: 'flex', gap: 8, marginBottom: 16 },
  input:       { padding: '10px 14px', backgroundColor: '#080814', border: '1px solid #2a2a4a', borderRadius: 8, color: '#fff', fontSize: 14, outline: 'none' },
  addBtn:      { padding: '10px 18px', backgroundColor: '#6366f1', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, whiteSpace: 'nowrap' },
  skillsGrid:  { display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16, maxHeight: 250, overflowY: 'auto' },
  skillBtn:    { padding: '7px 14px', border: '1px solid', borderRadius: 20, cursor: 'pointer', fontSize: 13 },
  selectedBox: { backgroundColor: '#080814', border: '1px solid #2a2a4a', borderRadius: 10, padding: '12px 14px', marginBottom: 16 },
  successMsg:  { backgroundColor: '#0a1f0a', border: '1px solid #22c55e', borderRadius: 8, padding: '10px 14px', color: '#22c55e', fontSize: 13, marginBottom: 12 },
  saveBtn:     { width: '100%', padding: 14, backgroundColor: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontSize: 15, fontWeight: 700 },
  trustCard:   { textAlign: 'center', padding: 24 },
  trustScore:  { fontSize: 72, fontWeight: 900 },
  trustLabel:  { color: '#555', fontSize: 18 },
  trustStatus: { fontSize: 16, fontWeight: 600, marginTop: 8 },
  trustBar:    { height: 8, backgroundColor: '#1e1e3a', borderRadius: 4, overflow: 'hidden', marginBottom: 24 },
  trustFill:   { height: '100%', borderRadius: 4, transition: 'width 0.5s' },
  trustRow:    { display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: '1px solid #1a1a2e' },
};