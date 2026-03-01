import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../api/axios';

export default function AddTokens() {
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleAddTokens = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');
    try {
      const res = await API.post('/wallet/add', { amount: Number(amount) });
      setMessage(`✅ ${res.data.newBalance} tokens in your wallet!`);
      setTimeout(() => navigate('/dashboard'), 2000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add tokens');
    }
    setLoading(false);
  };

  const quickAmounts = [50, 100, 200, 500];

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>💰 Add Tokens</h1>
        <p style={styles.subtitle}>1 Token = $1 equivalent</p>

        {message && <p style={styles.success}>{message}</p>}
        {error && <p style={styles.error}>{error}</p>}

        <div style={styles.quickAmounts}>
          {quickAmounts.map(q => (
            <button
              key={q}
              style={amount == q ? styles.quickBtnActive : styles.quickBtn}
              onClick={() => setAmount(q)}
            >
              {q} Tokens
            </button>
          ))}
        </div>

        <form onSubmit={handleAddTokens}>
          <input
            style={styles.input}
            type="number"
            placeholder="Or enter custom amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            min="1"
            required
          />
          <button style={styles.button} type="submit" disabled={loading}>
            {loading ? 'Adding...' : `Add ${amount || 0} Tokens`}
          </button>
        </form>

        <button style={styles.backBtn} onClick={() => navigate('/dashboard')}>
          ← Back to Dashboard
        </button>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f0f1a',
  },
  card: {
    backgroundColor: '#1a1a2e',
    padding: '40px',
    borderRadius: '12px',
    width: '450px',
    boxShadow: '0 0 30px rgba(99, 102, 241, 0.3)',
  },
  title: {
    color: '#6366f1',
    textAlign: 'center',
    marginBottom: '8px',
  },
  subtitle: {
    color: '#888',
    textAlign: 'center',
    marginBottom: '24px',
  },
  quickAmounts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '8px',
    marginBottom: '16px',
  },
  quickBtn: {
    padding: '10px',
    backgroundColor: '#0f0f1a',
    border: '1px solid #333',
    color: '#fff',
    borderRadius: '8px',
    cursor: 'pointer',
  },
  quickBtnActive: {
    padding: '10px',
    backgroundColor: '#6366f1',
    border: '1px solid #6366f1',
    color: '#fff',
    borderRadius: '8px',
    cursor: 'pointer',
  },
  input: {
    width: '100%',
    padding: '12px',
    marginBottom: '16px',
    borderRadius: '8px',
    border: '1px solid #333',
    backgroundColor: '#0f0f1a',
    color: '#fff',
    fontSize: '16px',
    boxSizing: 'border-box',
  },
  button: {
    width: '100%',
    padding: '12px',
    backgroundColor: '#6366f1',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    cursor: 'pointer',
  },
  backBtn: {
    width: '100%',
    padding: '12px',
    backgroundColor: 'transparent',
    border: '1px solid #333',
    color: '#888',
    borderRadius: '8px',
    fontSize: '14px',
    cursor: 'pointer',
    marginTop: '12px',
  },
  success: {
    color: '#22c55e',
    textAlign: 'center',
    marginBottom: '16px',
  },
  error: {
    color: '#ef4444',
    textAlign: 'center',
    marginBottom: '16px',
  }
};