import { useEffect } from 'react';
import { Route, Routes, Navigate } from 'react-router-dom';
import BoardPage from './components/BoardPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import { useAuthStore } from './state/authStore';

const ProtectedRoute = ({ element }: { element: JSX.Element }) => {
  const { accessToken } = useAuthStore();
  return accessToken ? element : <Navigate to="/login" replace />;
};

const App = () => {
  const { loadFromStorage } = useAuthStore();

  useEffect(() => {
    loadFromStorage();
  }, [loadFromStorage]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/" element={<ProtectedRoute element={<BoardPage />} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default App;
