import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import ChatApp from './pages/ChatApp';

function App() {
  const [auth, setAuth] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = sessionStorage.getItem('damchat_token');
    const username = sessionStorage.getItem('damchat_username');
    const userId = sessionStorage.getItem('damchat_userId');
    const theme = sessionStorage.getItem('damchat_theme') || 'dark';
    
    if (theme === 'light') { document.documentElement.classList.add('light'); }
    else { document.documentElement.classList.remove('light'); }

    if (token && username && userId) {
      setAuth({ token, username, userId, theme });
    }
    setLoading(false);
  }, []);

  if (loading) return <div className="h-screen w-full bg-secondary flex items-center justify-center text-white">Cargando...</div>;

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={!auth ? <Login setAuth={setAuth} /> : <Navigate to="/" />} />
        <Route path="/" element={auth ? <ChatApp auth={auth} setAuth={setAuth} /> : <Navigate to="/login" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
