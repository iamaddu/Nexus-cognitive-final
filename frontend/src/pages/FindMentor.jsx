import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../api/axios';

export default function FindMentor() {
  const [mentors, setMentors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [skill, setSkill] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchMentors();
  }, []);

  const fetchMentors = async () => {
    try {
      const res = await API.get('/users/mentors');
      setMentors(res.data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const filtered = mentors.filter(m =>
    skill === '' || 
    m.teachingSkills.some(s => 
      s.toLowerCase().includes(skill.toLowerCase())
    )
  );

  return (
    <div style={styles.container}>
      <div style={styles.navbar}>
        <h1 style={styles.logo}>NEXUS-COGNITIVE</h1>
        <button style={styles.backBtn} onClick={() => navigate('/dashboard')}>
          ← Dashboard
        </button>
      </div>

      <div style={styles.content}>
        <h2 style={styles.title}>Find a Mentor</h2>

        <input
          style={styles.search}
          type="text"
          placeholder="Search by skill (e.g. Python, React...)"
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
        />

        {loading ? (
          <p style={styles.loading}>Loading mentors...</p>
        ) : filtered.length === 0 ? (
          <p style={styles.loading}>No mentors found for "{skill}"</p>
        ) : (
          <div style={styles.grid}>
            {filtered.map(mentor => (
              <div key={mentor._id} style={styles.card}>
                <div style={styles.cardHeader}>
                  <div style={styles.avatar}>
                    {mentor.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 style={styles.mentorName}>{mentor.name}</h3>
                    <p style={styles.trustScore}>
                      Trust Score: {mentor.trustScore}/100
                    </p>
                  </div>
                </div>

                <div style={styles.skills}>
                  {mentor.teachingSkills.map((s, i) => (
                    <span key={i} style={styles.skillTag}>{s}</span>
                  ))}
                </div>

                <button
                  style={styles.bookBtn}
                  onClick={() => navigate(`/book/${mentor._id}`)}
                >
                  Book Session
                </button>
              </div>
            ))}
          </div>
        )}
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
  content: { padding: '32px', maxWidth: '1000px', margin: '0 auto' },
  title: { fontSize: '28px', marginBottom: '24px' },
  search: {
    width: '100%', padding: '14px', borderRadius: '8px',
    border: '1px solid #333', backgroundColor: '#1a1a2e',
    color: '#fff', fontSize: '16px', marginBottom: '32px',
    boxSizing: 'border-box',
  },
  loading: { color: '#888', textAlign: 'center', marginTop: '40px' },
  grid: {
    display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px'
  },
  card: {
    backgroundColor: '#1a1a2e', padding: '24px',
    borderRadius: '12px', border: '1px solid #333',
  },
  cardHeader: { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' },
  avatar: {
    width: '48px', height: '48px', borderRadius: '50%',
    backgroundColor: '#6366f1', display: 'flex',
    alignItems: 'center', justifyContent: 'center',
    fontSize: '20px', fontWeight: 'bold',
  },
  mentorName: { margin: 0, fontSize: '18px' },
  trustScore: { margin: '4px 0 0 0', color: '#888', fontSize: '14px' },
  skills: { display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' },
  skillTag: {
    padding: '4px 10px', backgroundColor: '#0f0f1a',
    border: '1px solid #6366f1', borderRadius: '20px',
    fontSize: '12px', color: '#6366f1',
  },
  bookBtn: {
    width: '100%', padding: '10px',
    backgroundColor: '#6366f1', color: '#fff',
    border: 'none', borderRadius: '8px', cursor: 'pointer',
  }
};