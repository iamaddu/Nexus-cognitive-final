import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API from '../api/axios';

export default function Quiz() {
  const { sessionId } = useParams();
  const navigate = useNavigate();

  const [questions, setQuestions] = useState(null);
  const [answers, setAnswers] = useState({});
  const [current, setCurrent] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [timeLeft, setTimeLeft] = useState(15);

  useEffect(() => {
    generateQuiz();
  }, []);

  useEffect(() => {
    if (!questions || result) return;
    if (timeLeft === 0) {
      handleAnswer('TIMEOUT');
      return;
    }
    const timer = setTimeout(() => setTimeLeft(t => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [timeLeft, questions, result, current]);

  const generateQuiz = async () => {
    try {
      const res = await API.post(`/quiz/generate/${sessionId}`);
      setQuestions(res.data.questions);
      setTimeLeft(15);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate quiz. Try again later.');
    }
    setLoading(false);
  };

  const handleAnswer = (answer) => {
    const newAnswers = { ...answers, [current]: answer };
    setAnswers(newAnswers);

    if (current + 1 < questions.length) {
      setCurrent(c => c + 1);
      setTimeLeft(15);
    } else {
      submitQuiz(newAnswers);
    }
  };

  const submitQuiz = async (finalAnswers) => {
    setSubmitting(true);
    try {
      const res = await API.post(`/quiz/submit/${sessionId}`, {
        answers: finalAnswers,
        questions
      });
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Submission failed');
    }
    setSubmitting(false);
  };

  if (loading) return (
    <div style={s.center}>
      <div style={s.spinner} />
      <p style={{ color: '#888', marginTop: 16 }}>🤖 AI is generating your quiz...</p>
      <p style={{ color: '#555', fontSize: 13 }}>This may take 10-15 seconds</p>
    </div>
  );

  if (error) return (
    <div style={s.center}>
      <div style={s.errorCard}>
        <h2 style={{ color: '#ef4444', margin: '0 0 12px' }}>⚠️ Error</h2>
        <p style={{ color: '#888', margin: '0 0 20px' }}>{error}</p>
        <button style={s.btn} onClick={() => navigate('/my-sessions')}>← Back to Sessions</button>
      </div>
    </div>
  );

  if (submitting) return (
    <div style={s.center}>
      <div style={s.spinner} />
      <p style={{ color: '#888', marginTop: 16 }}>Calculating your results...</p>
    </div>
  );

  if (result) return (
    <div style={s.center}>
      <div style={s.resultCard}>
        <div style={s.resultIcon}>{result.passed ? '🎉' : '😔'}</div>
        <h1 style={{ color: result.passed ? '#22c55e' : '#ef4444', margin: '0 0 8px' }}>
          {result.passed ? 'You Passed!' : 'Not Passed'}
        </h1>
        <p style={s.score}>{result.score}</p>

        {result.passed ? (
          <div style={s.paymentBox}>
            <h3 style={{ color: '#22c55e', margin: '0 0 12px' }}>💰 Payment Released!</h3>
            <p style={s.payRow}>Mentor received: <strong>{result.payment?.mentorReceived} tokens</strong></p>
            <p style={s.payRow}>Platform fee: <strong>{result.payment?.platformFee} tokens</strong></p>
            <p style={s.payRow}>Heritage: <strong>{result.payment?.heritageAmount} tokens</strong></p>
          </div>
        ) : (
          <div style={s.refundBox}>
            <h3 style={{ color: '#f59e0b', margin: '0 0 12px' }}>💸 Refund Processed</h3>
            <p style={s.payRow}>Refunded to you: <strong>{result.refund?.refunded} tokens</strong></p>
            <p style={s.payRow}>Platform fee: <strong>{result.refund?.platformFee} tokens</strong></p>
            <p style={{ color: '#888', fontSize: 13, marginTop: 8 }}>You can retry with the same mentor after 24 hours.</p>
          </div>
        )}

        <p style={{ color: '#888', fontSize: 13, margin: '12px 0' }}>
          Trust score updated: {result.passed ? '+1 🎓' : '-5 📉'}
        </p>

        <button style={s.btn} onClick={() => navigate('/dashboard')}>
          Back to Dashboard
        </button>
      </div>
    </div>
  );

  const q = questions[current];
  const progress = ((current) / questions.length) * 100;
  const timerColor = timeLeft <= 5 ? '#ef4444' : timeLeft <= 10 ? '#f59e0b' : '#22c55e';

  return (
    <div style={s.container}>
      <div style={s.header}>
        <h2 style={s.headerTitle}>🧠 Knowledge Quiz</h2>
        <div style={s.counter}>{current + 1} / {questions.length}</div>
      </div>

      <div style={s.progressBar}>
        <div style={{ ...s.progressFill, width: `${progress}%` }} />
      </div>

      <div style={s.quizBody}>
        <div style={s.timerBox}>
          <div style={{ ...s.timer, color: timerColor, borderColor: timerColor }}>
            {timeLeft}s
          </div>
          <div style={s.timerBar}>
            <div style={{
              ...s.timerFill,
              width: `${(timeLeft / 15) * 100}%`,
              backgroundColor: timerColor
            }} />
          </div>
        </div>

        <div style={s.questionCard}>
          <p style={s.questionText}>{q.question}</p>

          <div style={s.options}>
            {Object.entries(q.options).map(([key, value]) => (
              <button
                key={key}
                style={s.option}
                onClick={() => handleAnswer(key)}
              >
                <span style={s.optionKey}>{key}</span>
                <span style={s.optionText}>{value}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const s = {
  container:    { minHeight: '100vh', backgroundColor: '#0f0f1a', color: '#fff' },
  center:       { minHeight: '100vh', backgroundColor: '#0f0f1a', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24 },
  spinner:      { width: 40, height: 40, border: '3px solid #1a1a2e', borderTop: '3px solid #6366f1', borderRadius: '50%', animation: 'spin 1s linear infinite' },
  header:       { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 32px', backgroundColor: '#1a1a2e', borderBottom: '1px solid #333' },
  headerTitle:  { margin: 0, color: '#6366f1' },
  counter:      { color: '#888', fontSize: 16 },
  progressBar:  { height: 4, backgroundColor: '#1a1a2e' },
  progressFill: { height: '100%', backgroundColor: '#6366f1', transition: 'width 0.3s' },
  quizBody:     { maxWidth: 700, margin: '40px auto', padding: '0 24px' },
  timerBox:     { marginBottom: 24 },
  timer:        { display: 'inline-block', padding: '8px 20px', borderRadius: 30, border: '2px solid', fontSize: 20, fontWeight: 700, marginBottom: 8 },
  timerBar:     { height: 4, backgroundColor: '#1a1a2e', borderRadius: 2, overflow: 'hidden' },
  timerFill:    { height: '100%', transition: 'width 1s linear, background-color 0.3s' },
  questionCard: { backgroundColor: '#1a1a2e', borderRadius: 16, padding: 32, border: '1px solid #333' },
  questionText: { fontSize: 20, lineHeight: 1.6, marginBottom: 32, color: '#fff' },
  options:      { display: 'flex', flexDirection: 'column', gap: 12 },
  option:       { display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px', backgroundColor: '#0f0f1a', border: '1px solid #333', borderRadius: 12, cursor: 'pointer', color: '#fff', textAlign: 'left', transition: 'all 0.2s' },
  optionKey:    { width: 32, height: 32, borderRadius: '50%', backgroundColor: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, flexShrink: 0 },
  optionText:   { fontSize: 15 },
  errorCard:    { backgroundColor: '#1a1a2e', padding: 32, borderRadius: 16, border: '1px solid #ef4444', textAlign: 'center', maxWidth: 400 },
  resultCard:   { backgroundColor: '#1a1a2e', padding: 40, borderRadius: 16, border: '1px solid #333', textAlign: 'center', maxWidth: 480, width: '100%' },
  resultIcon:   { fontSize: 64, marginBottom: 16 },
  score:        { fontSize: 28, fontWeight: 700, color: '#fff', margin: '0 0 24px' },
  paymentBox:   { backgroundColor: '#0a1f0a', border: '1px solid #22c55e', borderRadius: 12, padding: 20, marginBottom: 16, textAlign: 'left' },
  refundBox:    { backgroundColor: '#1a1500', border: '1px solid #f59e0b', borderRadius: 12, padding: 20, marginBottom: 16, textAlign: 'left' },
  payRow:       { color: '#888', margin: '6px 0', fontSize: 14 },
  btn:          { padding: '12px 32px', backgroundColor: '#6366f1', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 16, marginTop: 8 },
};