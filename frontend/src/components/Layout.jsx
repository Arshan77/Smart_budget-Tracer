import { useEffect, useState, useRef, useContext } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Receipt, PieChart, LogOut, Wallet, Moon, Sun, Camera, X, Bot, PiggyBank } from 'lucide-react';
import { BudgetContext } from '../context/BudgetContext';

const Layout = () => {
  const navigate = useNavigate();
  const { userProfile, updateUserProfile } = useContext(BudgetContext);
  
  // Initialize theme from localStorage or default to dark
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('smartSaver_theme') !== 'light';
  });

  // Profile Edit Modal State
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [tempName, setTempName] = useState('');
  const [tempAvatar, setTempAvatar] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    // Apply theme class to document element dynamically
    if (isDarkMode) {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('smartSaver_theme', 'dark');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
      localStorage.setItem('smartSaver_theme', 'light');
    }
  }, [isDarkMode]);

  const handleLogout = () => {
    navigate('/');
  };

  const getInitials = (name) => {
    if (!name) return 'JD';
    const parts = name.split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
  };

  const openProfileEdit = () => {
    setTempName(userProfile.name);
    setTempAvatar(userProfile.avatar);
    setShowProfileModal(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setTempAvatar(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const saveProfile = (e) => {
    e.preventDefault();
    updateUserProfile(tempName, tempAvatar);
    setShowProfileModal(false);
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', padding: '0 1rem' }}>
          <Wallet size={32} color="var(--accent-primary)" />
          <h2 style={{ fontSize: '1.25rem', margin: 0 }} className="text-gradient">SmartSaver</h2>
        </div>
        
        <nav className="sidebar-nav">
          <NavLink to="/dashboard" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
            <LayoutDashboard size={20} />
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/transactions" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
            <Receipt size={20} />
            <span>Transactions</span>
          </NavLink>
          <NavLink to="/budgets" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
            <PieChart size={20} />
            <span>Budgets</span>
          </NavLink>
          <NavLink to="/savings" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
            <PiggyBank size={20} />
            <span>Savings Goals</span>
          </NavLink>
          <NavLink to="/chat" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
            <Bot size={20} />
            <span>AI Assistant</span>
          </NavLink>
        </nav>

        <div style={{ marginTop: 'auto', padding: '0 1rem' }}>
          <button className="btn btn-secondary" style={{ width: '100%', display: 'flex', gap: '0.5rem' }} onClick={handleLogout}>
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="main-content animate-fade-in" style={{ position: 'relative' }}>
        
        {/* Profile Edit Modal Overlay */}
        {showProfileModal && (
          <div className="modal-overlay">
            <div className="glass-panel" style={{ padding: '2rem', maxWidth: '400px', width: '90%', position: 'relative' }}>
              <button 
                onClick={() => setShowProfileModal(false)}
                style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <X size={24} />
              </button>
              <h3 className="heading-md" style={{ marginTop: 0, marginBottom: '1.5rem', textAlign: 'center' }}>Edit Profile</h3>
              
              <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', alignItems: 'center' }}>
                {/* Avatar Upload */}
                <div style={{ position: 'relative' }}>
                  <div 
                    onClick={() => fileInputRef.current.click()}
                    style={{ 
                      width: '100px', height: '100px', borderRadius: '50%', 
                      background: tempAvatar ? `url(${tempAvatar}) center/cover` : 'var(--accent-glow)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '2rem', fontWeight: 'bold', color: 'white',
                      cursor: 'pointer', border: '2px dashed var(--accent-primary)',
                      position: 'relative', overflow: 'hidden'
                    }}
                  >
                    {!tempAvatar && getInitials(tempName || 'JD')}
                    <div style={{ 
                      position: 'absolute', bottom: 0, left: 0, right: 0, 
                      background: 'rgba(0,0,0,0.5)', padding: '0.2rem 0',
                      display: 'flex', justifyContent: 'center'
                    }}>
                      <Camera size={16} color="white" />
                    </div>
                  </div>
                  <input 
                    type="file" 
                    accept="image/*" 
                    ref={fileInputRef} 
                    style={{ display: 'none' }} 
                    onChange={handleFileChange}
                  />
                  <p className="text-muted" style={{ fontSize: '0.8rem', textAlign: 'center', marginTop: '0.5rem' }}>Click to upload photo</p>
                </div>

                <div className="input-group" style={{ width: '100%', marginBottom: 0 }}>
                  <label className="input-label">Display Name</label>
                  <input 
                    type="text" 
                    value={tempName} 
                    onChange={e => setTempName(e.target.value)} 
                    className="input-field" 
                    required 
                  />
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Save Changes</button>
              </form>
            </div>
          </div>
        )}

        <header className="top-header">
          <div>
            <p className="text-muted" style={{ margin: 0, fontSize: '0.9rem' }}>Welcome back,</p>
            <h1 className="heading-md" style={{ margin: 0 }}>{userProfile.name}</h1>
          </div>
          <div className="user-profile">
            {/* Theme Toggle Button */}
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)} 
              className="btn btn-secondary"
              style={{ padding: '0.5rem', borderRadius: '50%' }}
              title="Toggle Theme"
            >
              {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            
            {/* Clickable Profile Avatar */}
            <div 
              className="avatar" 
              onClick={openProfileEdit}
              title="Edit Profile"
              style={{ 
                cursor: 'pointer', 
                background: userProfile.avatar ? `url(${userProfile.avatar}) center/cover` : 'var(--accent-glow)',
                boxShadow: '0 0 10px rgba(139, 92, 246, 0.3)',
                transition: 'transform 0.2s'
              }}
              onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.1)'}
              onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
            >
              {!userProfile.avatar && getInitials(userProfile.name)}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
