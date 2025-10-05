import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import DocsPage from './pages/DocsPage';
import AskPage from './pages/AskPage';
import AdminPage from './pages/AdminPage';

function App() {
  return (
    <Router>
      <div className="min-h-screen gradient-bg">
        <Navbar />
        <main className="container mx-auto px-4 py-8">
          <Routes>
            <Route path="/docs" element={<DocsPage />} />
            <Route path="/ask" element={<AskPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/" element={<DocsPage />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;