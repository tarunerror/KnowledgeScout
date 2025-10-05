import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FileText, MessageCircle, Settings, Sparkles } from 'lucide-react';

const Navbar = () => {
  const location = useLocation();

  const navItems = [
    { path: '/docs', label: 'Documents', icon: FileText },
    { path: '/ask', label: 'Ask', icon: MessageCircle },
    { path: '/admin', label: 'Admin', icon: Settings },
  ];

  return (
    <nav className="glass-effect border-b border-gray-200/50 shadow-soft sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            <Link to="/" className="flex items-center space-x-2 group">
              <div className="relative">
                <Sparkles className="text-primary-600 group-hover:text-primary-700 transition-colors" size={28} />
                <div className="absolute -inset-1 bg-primary-500/20 rounded-full blur-md group-hover:bg-primary-500/30 transition-all"></div>
              </div>
              <span className="text-2xl font-bold bg-gradient-to-r from-primary-600 to-primary-800 bg-clip-text text-transparent">
                KnowledgeScout
              </span>
            </Link>
          </div>

          <div className="flex space-x-2">
            {navItems.map(({ path, label, icon: Icon }) => (
              <Link
                key={path}
                to={path}
                className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-300 ${
                  location.pathname === path
                    ? 'text-white bg-gradient-to-r from-primary-600 to-primary-700 shadow-lg shadow-primary-500/30'
                    : 'text-gray-600 hover:text-primary-700 hover:bg-primary-50/80'
                }`}
              >
                <Icon size={18} />
                <span>{label}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;