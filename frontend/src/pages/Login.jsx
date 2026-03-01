import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import API from '../api/axios';

export default function Login() {
  const [form,     setForm]     = useState({ email: '', password: '' });
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const [showPass, setShowPass] = useState(false);
  const { login } = useAuth();
  const navigate  = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await API.post('/auth/login', form);
      login(res.data.user, res.data.token);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    }
    setLoading(false);
  };

  return (
    <div style={styles.container}>
      <div style={styles.glow} />
      <div style={styles.card}>
        <h1 style={styles.title}>⚡ NEXUS-COGNITIVE</h1>
        <h2 style={styles.subtitle}>Welcome Back</h2>

        {error && <div style={styles.error}>⚠️ {error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <input
            style={styles.input}
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })}
            required
          />

          <div style={styles.passWrap}>
            <input
              style={{ ...styles.input, marginBottom: 0, paddingRight: 44 }}
              type={showPass ? 'text' : 'password'}
              placeholder="Password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              required
            />
            <button type="button" style={styles.eyeBtn} onClick={() => setShowPass(p => !p)}>
              {showPass ? '🙈' : '👁️'}
            </button>
          </div>

          {/* Forgot password — ONLY ONE, right-aligned */}
          <div style={{ textAlign: 'right', marginTop: -6 }}>
            <button
              type="button"
              style={styles.forgotBtn}
              onClick={() => navigate('/forgot-password')}
            >
              Forgot Password?
            </button>
          </div>

          <button style={{ ...styles.button, opacity: loading ? 0.7 : 1 }} type="submit" disabled={loading}>
            {loading ? '⏳ Logging in...' : 'Login'}
          </button>
        </form>

        <p style={styles.link}>
          No account? <Link to="/register" style={{ color: '#6366f1', fontWeight: 600 }}>Register</Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  container:  { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#080814', fontFamily: 'system-ui, sans-serif', padding: 16, position: 'relative', overflow: 'hidden' },
  glow:       { position: 'absolute', top: '35%', left: '50%', transform: 'translate(-50%,-50%)', width: 500, height: 500, borderRadius: '50%', background: 'radial-gradient(circle, rgba(99,102,241,0.1) 0%, transparent 70%)', pointerEvents: 'none' },
  card:       { backgroundColor: '#0f0f1e', padding: '40px 36px', borderRadius: 20, width: '100%', maxWidth: 400, boxShadow: '0 0 40px rgba(99,102,241,0.2)', border: '1px solid #1e1e3a', position: 'relative', zIndex: 1 },
  title:      { color: '#6366f1', textAlign: 'center', fontSize: 20, fontWeight: 800, margin: '0 0 6px', letterSpacing: 1 },
  subtitle:   { color: '#fff', textAlign: 'center', fontSize: 22, fontWeight: 700, margin: '0 0 24px' },
  input:      { width: '100%', padding: '12px 14px', borderRadius: 10, border: '1px solid #2a2a4a', backgroundColor: '#080814', color: '#fff', fontSize: 15, boxSizing: 'border-box', outline: 'none' },
  passWrap:   { position: 'relative' },
  eyeBtn:     { position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, padding: 0 },
  forgotBtn:  { background: 'none', border: 'none', color: '#6366f1', cursor: 'pointer', fontSize: 13, padding: 0, textDecoration: 'underline' },
  button:     { width: '100%', padding: '13px', backgroundColor: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, fontSize: 16, fontWeight: 700, cursor: 'pointer' },
  error:      { backgroundColor: '#2d0a0a', border: '1px solid #ef4444', borderRadius: 8, padding: '10px 14px', color: '#ef4444', fontSize: 13, marginBottom: 8 },
  link:       { color: '#666', textAlign: 'center', marginTop: 20, fontSize: 14 },
};