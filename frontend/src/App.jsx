import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Register from './pages/Register';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import Dashboard from './pages/Dashboard';
import AddTokens from './pages/AddTokens';
import FindMentor from './pages/FindMentor';
import BookSession from './pages/BookSession';
import MySessions from './pages/MySessions';
import SessionWorkspace from './pages/SessionWorkspace';
import Quiz from './pages/Quiz';
import BecomeMentor from './pages/BecomeMentor';
import Profile from './pages/Profile';

const ProtectedRoute = ({ children }) => {
  const { token, loading } = useAuth();
  if (loading) return <div>Loading...</div>;
  return token ? children : <Navigate to="/login" />;
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/dashboard" element={
            <ProtectedRoute><Dashboard /></ProtectedRoute>
          } />
          <Route path="/add-tokens" element={
            <ProtectedRoute><AddTokens /></ProtectedRoute>
          } />
          <Route path="/profile" element={
            <ProtectedRoute><Profile /></ProtectedRoute>
          } />
          <Route path="/become-mentor" element={
            <ProtectedRoute><BecomeMentor /></ProtectedRoute>
          } />
          <Route path="/find-mentor" element={
            <ProtectedRoute><FindMentor /></ProtectedRoute>
          } />
          <Route path="/book/:mentorId" element={
            <ProtectedRoute><BookSession /></ProtectedRoute>
          } />
          <Route path="/my-sessions" element={
            <ProtectedRoute><MySessions /></ProtectedRoute>
          } />
          <Route path="/session/:sessionId" element={
            <ProtectedRoute><SessionWorkspace /></ProtectedRoute>
          } />
          <Route path="/quiz/:sessionId" element={
            <ProtectedRoute><Quiz /></ProtectedRoute>
          } />
          <Route path="/" element={<Navigate to="/login" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;