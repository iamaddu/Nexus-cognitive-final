import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../api/axios';

// 3 steps: enter email → enter code → set new password
const STEPS = { EMAIL: 'email', CODE: 'code', PASSWORD: 'password', DONE: 'done' };

export default function ForgotPassword() {
  const navigate = useNavigate();

  const [step,        setStep]        = useState(STEPS.EMAIL);
  const [email,       setEmail]       = useState('');
  const [resetCode,   setResetCode]   = useState('');
  const [inputCode,   setInputCode]   = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass,    setShowPass]    = useState(false);
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState('');
  const [devCode,     setDevCode]     = useState(''); // shown in dev mode

  // Step 1: Request reset code
  const handleRequestCode = async () => {
    if (!email.trim()) { setError('Please enter your email.'); return; }
    if (!/\S+@\S+\.\S+/.test(email)) { setError('Please enter a valid email.'); return; }
    setLoading(true); setError('');
    try {
      const res = await API.post('/auth/forgot-password', { email });
      // In dev, the code comes back in response
      if (res.data.resetCode) setDevCode(res.data.resetCode);
      setStep(STEPS.CODE);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Try again.');
    } finally { setLoading(false); }
  };

  // Step 2: Verify code
  const handleVerifyCode = async () => {
    if (!inputCode.trim()) { setError('Please enter the reset code.'); return; }
    setLoading(true); setError('');
    try {
      await API.post('/auth/verify-reset-code', { resetCode: inputCode });
      setResetCode(inputCode);
      setStep(STEPS.PASSWORD);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired code.');
    } finally { setLoading(false); }
  };

  // Step 3: Set new password
  const handleResetPassword = async () => {
    if (!newPassword) { setError('Please enter a new password.'); return; }
    if (newPassword.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (newPassword !== confirmPass) { setError('Passwords do not match.'); return; }
    setLoading(true); setError('');
    try {
      await API.post('/auth/reset-password', { resetCode, newPassword });
      setStep(STEPS.DONE);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reset password.');
    } finally { setLoading(false); }
  };

  const stepNum = { email: 1, code: 2, password: 3, done: 3 }[step];

  return (
    <div style={s.root}>
      <div style={s.card}>
        {/* Logo */}
        <div style={s.logo}>⚡ NEXUS-COGNITIVE</div>

        {/* Progress bar */}
        {step !== STEPS.DONE && (
          <div style={s.progress}>
            {[1, 2, 3].map(n => (
              <div key={n} style={s.progressRow}>
                <div style={{ ...s.dot, backgroundColor: stepNum >= n ? '#6366f1' : '#1e1e3a', border: stepNum >= n ? '2px solid #6366f1' : '2px solid #333' }}>
                  {stepNum > n ? '✓' : n}
                </div>
                {n < 3 && <div style={{ ...s.line, backgroundColor: stepNum > n ? '#6366f1' : '#1e1e3a' }} />}
              </div>
            ))}
          </div>
        )}

        {/* ── STEP 1: Email ── */}
        {step === STEPS.EMAIL && (
          <>
            <h2 style={s.title}>Forgot Password?</h2>
            <p style={s.subtitle}>Enter your registered email. We'll generate a reset code for you.</p>

            <div style={s.field}>
              <label style={s.label}>Email Address</label>
              <input
                style={s.input}
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={e => { setEmail(e.target.value); setError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleRequestCode()}
                autoFocus
              />
            </div>

            {error && <div style={s.error}>⚠️ {error}</div>}

            <button style={{ ...s.btn, opacity: loading ? 0.6 : 1 }} onClick={handleRequestCode} disabled={loading}>
              {loading ? '⏳ Sending...' : '📨 Get Reset Code'}
            </button>

            <button style={s.linkBtn} onClick={() => navigate('/login')}>← Back to Login</button>
          </>
        )}

        {/* ── STEP 2: Enter Code ── */}
        {step === STEPS.CODE && (
          <>
            <h2 style={s.title}>Enter Reset Code</h2>
            <p style={s.subtitle}>A 6-digit code has been generated for <strong style={{ color: '#a5b4fc' }}>{email}</strong></p>

            {/* Dev mode: show code directly */}
            {devCode && (
              <div style={s.devBanner}>
                <div style={{ color: '#f59e0b', fontWeight: 700, marginBottom: 4 }}>🔧 Development Mode</div>
                <div style={{ color: '#888', fontSize: 13, marginBottom: 8 }}>
                  In production this would be sent to your email. For now, your code is:
                </div>
                <div style={s.codeDisplay}>{devCode}</div>
                <button style={s.copyBtn} onClick={() => { setInputCode(devCode); }}>
                  📋 Auto-fill Code
                </button>
              </div>
            )}

            <div style={s.field}>
              <label style={s.label}>6-Digit Reset Code</label>
              <input
                style={{ ...s.input, fontSize: 22, letterSpacing: 8, textAlign: 'center', fontWeight: 700 }}
                type="text"
                placeholder="000000"
                maxLength={6}
                value={inputCode}
                onChange={e => { setInputCode(e.target.value.replace(/\D/g, '')); setError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleVerifyCode()}
                autoFocus
              />
            </div>

            {error && <div style={s.error}>⚠️ {error}</div>}

            <button style={{ ...s.btn, opacity: loading ? 0.6 : 1 }} onClick={handleVerifyCode} disabled={loading}>
              {loading ? '⏳ Verifying...' : '✅ Verify Code'}
            </button>

            <button style={s.linkBtn} onClick={() => { setStep(STEPS.EMAIL); setDevCode(''); setInputCode(''); setError(''); }}>
              ← Try a different email
            </button>
          </>
        )}

        {/* ── STEP 3: New Password ── */}
        {step === STEPS.PASSWORD && (
          <>
            <h2 style={s.title}>Set New Password</h2>
            <p style={s.subtitle}>Choose a strong password for your account.</p>

            <div style={s.field}>
              <label style={s.label}>New Password</label>
              <div style={s.passWrap}>
                <input
                  style={{ ...s.input, paddingRight: 44 }}
                  type={showPass ? 'text' : 'password'}
                  placeholder="Min 6 characters"
                  value={newPassword}
                  onChange={e => { setNewPassword(e.target.value); setError(''); }}
                  autoFocus
                />
                <button style={s.eyeBtn} onClick={() => setShowPass(p => !p)}>
                  {showPass ? '🙈' : '👁️'}
                </button>
              </div>
              {/* Strength indicator */}
              {newPassword && (
                <div style={s.strengthRow}>
                  {['Weak', 'Fair', 'Good', 'Strong'].map((label, i) => {
                    const strength = newPassword.length >= 10 && /[A-Z]/.test(newPassword) && /[0-9]/.test(newPassword) && /[^a-zA-Z0-9]/.test(newPassword) ? 4
                      : newPassword.length >= 8 && /[A-Z]/.test(newPassword) && /[0-9]/.test(newPassword) ? 3
                      : newPassword.length >= 6 && /[A-Z0-9]/.test(newPassword) ? 2 : 1;
                    const colors = ['#ef4444', '#f59e0b', '#6366f1', '#22c55e'];
                    return (
                      <div key={label} style={{ flex: 1 }}>
                        <div style={{ height: 3, borderRadius: 2, backgroundColor: i < strength ? colors[strength - 1] : '#1e1e3a', marginBottom: 3 }} />
                        {i === strength - 1 && <div style={{ fontSize: 10, color: colors[strength - 1], textAlign: 'center' }}>{label}</div>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={s.field}>
              <label style={s.label}>Confirm Password</label>
              <input
                style={{ ...s.input, borderColor: confirmPass && confirmPass !== newPassword ? '#ef4444' : '#2a2a4a' }}
                type={showPass ? 'text' : 'password'}
                placeholder="Repeat your password"
                value={confirmPass}
                onChange={e => { setConfirmPass(e.target.value); setError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleResetPassword()}
              />
              {confirmPass && confirmPass !== newPassword && (
                <div style={{ color: '#ef4444', fontSize: 12, marginTop: 4 }}>Passwords don't match</div>
              )}
            </div>

            {error && <div style={s.error}>⚠️ {error}</div>}

            <button
              style={{ ...s.btn, opacity: (loading || newPassword !== confirmPass) ? 0.6 : 1 }}
              onClick={handleResetPassword}
              disabled={loading || newPassword !== confirmPass}
            >
              {loading ? '⏳ Resetting...' : '🔐 Reset Password'}
            </button>
          </>
        )}

        {/* ── DONE ── */}
        {step === STEPS.DONE && (
          <div style={s.doneBox}>
            <div style={{ fontSize: 56, marginBottom: 16 }}>🎉</div>
            <h2 style={{ ...s.title, color: '#22c55e' }}>Password Reset!</h2>
            <p style={s.subtitle}>Your password has been changed successfully. You can now log in with your new password.</p>
            <button style={s.btn} onClick={() => navigate('/login')}>
              🚀 Go to Login
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const s = {
  root:        { minHeight: '100vh', backgroundColor: '#080814', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui, sans-serif', padding: 16 },
  card:        { backgroundColor: '#0f0f1e', border: '1px solid #1e1e3a', borderRadius: 20, padding: '36px 32px', width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 16 },
  logo:        { color: '#6366f1', fontWeight: 800, fontSize: 18, textAlign: 'center', marginBottom: 4 },
  progress:    { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0, marginBottom: 8 },
  progressRow: { display: 'flex', alignItems: 'center' },
  dot:         { width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: '#fff' },
  line:        { width: 48, height: 2 },
  title:       { margin: 0, fontSize: 22, fontWeight: 800, color: '#fff', textAlign: 'center' },
  subtitle:    { margin: 0, color: '#666', fontSize: 14, textAlign: 'center', lineHeight: 1.5 },
  field:       { display: 'flex', flexDirection: 'column', gap: 6 },
  label:       { color: '#888', fontSize: 13, fontWeight: 500 },
  input:       { padding: '12px 14px', backgroundColor: '#080814', border: '1px solid #2a2a4a', borderRadius: 10, color: '#fff', fontSize: 15, outline: 'none', transition: 'border-color 0.2s' },
  passWrap:    { position: 'relative' },
  eyeBtn:      { position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16 },
  strengthRow: { display: 'flex', gap: 4, marginTop: 6 },
  btn:         { padding: '13px', backgroundColor: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontSize: 15, fontWeight: 700, width: '100%' },
  linkBtn:     { background: 'none', border: 'none', color: '#6366f1', cursor: 'pointer', fontSize: 14, textAlign: 'center', padding: '4px 0' },
  error:       { backgroundColor: '#2d0a0a', border: '1px solid #ef4444', borderRadius: 8, padding: '10px 14px', color: '#ef4444', fontSize: 13 },
  devBanner:   { backgroundColor: '#1a1400', border: '1px solid #f59e0b', borderRadius: 10, padding: 16, textAlign: 'center' },
  codeDisplay: { fontSize: 32, fontWeight: 900, letterSpacing: 10, color: '#f59e0b', margin: '8px 0', fontFamily: 'monospace' },
  copyBtn:     { padding: '6px 16px', backgroundColor: '#1a1400', border: '1px solid #f59e0b', color: '#f59e0b', borderRadius: 6, cursor: 'pointer', fontSize: 13 },
  doneBox:     { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '16px 0' },
};