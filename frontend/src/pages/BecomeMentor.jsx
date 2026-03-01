import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../api/axios';

const ALL_SKILLS = [
  'Python', 'JavaScript', 'React', 'Node.js', 'Java', 'C++',
  'Machine Learning', 'Data Science', 'SQL', 'MongoDB',
  'HTML/CSS', 'TypeScript', 'Flutter', 'Django', 'DSA'
];

export default function BecomeMentor() {
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const toggleSkill = (skill) => {
    setSelectedSkills(prev =>
      prev.includes(skill) ? prev.filter(s => s !== skill) : [...prev, skill]
    );
  };

  const handleSubmit = async () => {
    if (selectedSkills.length === 0) {
      setError('Please select at least one skill.');
      return;
    }
    setLoading(true);
    try {
      await API.patch('/users/become-mentor', { teachingSkills: selectedSkills });
      alert('🎉 You are now a mentor!');
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed. Try again.');
    }
    setLoading(false);
  };

  return (
    <div style={s.container}>
      <div style={s.navbar}>
        <h1 style={s.logo}>⚡ NEXUS-COGNITIVE</h1>
        <button style={s.backBtn} onClick={() => navigate('/dashboard')}>← Dashboard</button>
      </div>

      <div style={s.content}>
        <div style={s.card}>
          <div style={s.iconBox}>🎓</div>
          <h2 style={s.title}>Become a Mentor</h2>
          <p style={s.subtitle}>
            Share your knowledge, earn tokens, and help others learn.
            Select the skills you can teach:
          </p>

          <div style={s.skillsGrid}>
            {ALL_SKILLS.map(skill => (
              <button
                key={skill}
                style={{
                  ...s.skillBtn,
                  ...(selectedSkills.includes(skill) ? s.skillBtnActive : {})
                }}
                onClick={() => toggleSkill(skill)}
              >
                {selectedSkills.includes(skill) ? '✅ ' : ''}{skill}
              </button>
            ))}
          </div>

          {selectedSkills.length > 0 && (
            <div style={s.selectedBox}>
              <p style={s.selectedLabel}>Selected: {selectedSkills.join(', ')}</p>
            </div>
          )}

          {error && <div style={s.error}>{error}</div>}

          <div style={s.rules}>
            <h3 style={s.rulesTitle}>📋 Mentor Rules</h3>
            <p style={s.rule}>• You earn 90% of session tokens when learner passes</p>
            <p style={s.rule}>• 8% goes to platform, 2% to your teachers (Heritage)</p>
            <p style={s.rule}>• Your trust score increases when learners pass</p>
            <p style={s.rule}>• Only YOU can end a session</p>
          </div>

          <button
            style={{ ...s.submitBtn, opacity: loading ? 0.6 : 1 }}
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? '⏳ Saving...' : '🚀 Become a Mentor'}
          </button>
        </div>
      </div>
    </div>
  );
}

const s = {
  container:     { minHeight: '100vh', backgroundColor: '#080814', color: '#fff' },
  navbar:        { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 32px', backgroundColor: '#0d0d20', borderBottom: '1px solid #1a1a35' },
  logo:          { color: '#6366f1', margin: 0, fontSize: 18, fontWeight: 800 },
  backBtn:       { padding: '8px 16px', backgroundColor: 'transparent', border: '1px solid #2a2a4a', color: '#888', borderRadius: 8, cursor: 'pointer' },
  content:       { display: 'flex', justifyContent: 'center', padding: '40px 24px' },
  card:          { backgroundColor: '#0f0f1e', border: '1px solid #1e1e3a', borderRadius: 16, padding: 40, maxWidth: 600, width: '100%' },
  iconBox:       { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title:         { textAlign: 'center', fontSize: 28, fontWeight: 800, margin: '0 0 8px', color: '#a5b4fc' },
  subtitle:      { textAlign: 'center', color: '#666', marginBottom: 32, lineHeight: 1.6 },
  skillsGrid:    { display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 24 },
  skillBtn:      { padding: '10px 18px', backgroundColor: '#12122a', border: '1px solid #2a2a4a', color: '#888', borderRadius: 10, cursor: 'pointer', fontSize: 14 },
  skillBtnActive:{ backgroundColor: '#1e1b4b', border: '1px solid #6366f1', color: '#a5b4fc' },
  selectedBox:   { backgroundColor: '#12122a', border: '1px solid #2a2a4a', borderRadius: 10, padding: '12px 16px', marginBottom: 16 },
  selectedLabel: { color: '#a5b4fc', margin: 0, fontSize: 14 },
  error:         { backgroundColor: '#2d0a0a', border: '1px solid #ef4444', borderRadius: 8, padding: 12, color: '#ef4444', fontSize: 14, marginBottom: 16 },
  rules:         { backgroundColor: '#0d0d20', border: '1px solid #1a1a35', borderRadius: 10, padding: 20, marginBottom: 24 },
  rulesTitle:    { margin: '0 0 12px', color: '#6366f1', fontSize: 15 },
  rule:          { color: '#666', fontSize: 13, margin: '6px 0' },
  submitBtn:     { width: '100%', padding: '14px', backgroundColor: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontSize: 16, fontWeight: 700 },
};