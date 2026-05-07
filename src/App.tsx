import { AuthProvider, useAuth } from './components/AuthContext';
import Sidebar from './components/Sidebar';
import Feed from './components/Feed';
import CreatePost from './components/CreatePost';
import ProfileView from './components/ProfileView';
import AdminPanel from './components/AdminPanel';
import NotificationsView from './components/NotificationsView';
import { MessagesView } from './components/MessagesView';
import SearchView from './components/SearchView';
import SystemStatus from './components/SystemStatus';
import Trends from './components/Trends';
import Loader42 from './components/Loader42';
import { Search, Mail, Home, Bell, Activity, User, LifeBuoy, Plus, Shield } from 'lucide-react';
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';

import { PRIVACY_POLICY, USER_AGREEMENT } from './constants/legal';

function LandingPage() {
  const { signIn, register, isBannedError, clearBanError } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [botTrap, setBotTrap] = useState(''); // Honeypot
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Legal states
  const [agreedToPrivacy, setAgreedToPrivacy] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState<{title: string, content: string} | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRegister && (!agreedToPrivacy || !agreedToTerms)) {
      setError('Нужно принять условия епта!');
      return;
    }
    setError('');
    setLoading(true);
    try {
      if (isRegister) {
        if (securityAnswer !== '42') {
          setError('Неправильный ответ на главный вопрос жизни, вселенной и всего такого!');
          setLoading(false);
          return;
        }
        await register(email, password, name, securityAnswer, botTrap);
      } else {
        await signIn(email, password);
      }
    } catch (err: any) {
      const msg = err.message || 'Ошибка авторизации';
      if (!msg.includes('забанен')) {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-white dark:bg-zinc-950 p-4 overflow-hidden relative">
      <AnimatePresence>
        {isBannedError && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/80 backdrop-blur-xl"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-[40px] p-10 relative shadow-2xl border-4 border-red-500 text-center"
            >
              <div className="mb-6 inline-flex p-6 bg-red-500/10 rounded-full">
                <div className="text-6xl font-black text-red-500">42</div>
              </div>
              <h2 className="text-4xl font-black text-red-500 mb-4 uppercase tracking-tighter text-balance">ДОСТУП ОГРАНИЧЕН</h2>
              <div className="text-gray-500 dark:text-zinc-400 mb-8 font-medium leading-relaxed">
                Твой аккаунт был заблокирован администрацией за нарушение правил сообщества епта.<br/>
                Если ты считаешь, что это ошибка — значит ты ошибся дверью.
              </div>
              <button 
                onClick={clearBanError}
                className="px-12 py-4 bg-red-500 text-white rounded-full font-black text-xl hover:bg-red-600 transition-all active:scale-95 shadow-[0_0_30px_rgba(239,68,68,0.4)]"
              >
                ПОНЯЛ, УХОЖУ
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showLegalModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLegalModal(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white dark:bg-zinc-900 w-full max-w-2xl rounded-[32px] p-8 md:p-10 relative shadow-2xl border dark:border-zinc-800 flex flex-col max-h-[80vh]"
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-black dark:text-white uppercase tracking-tight leading-none">{showLegalModal.title}</h2>
                <button 
                   onClick={() => setShowLegalModal(null)}
                   className="p-2 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-full transition-colors font-black"
                >✕</button>
              </div>
              <div className="flex-1 overflow-y-auto pr-4 custom-scrollbar text-gray-600 dark:text-zinc-400 whitespace-pre-wrap leading-relaxed font-medium">
                {showLegalModal.content}
              </div>
              <button 
                onClick={() => setShowLegalModal(null)}
                className="mt-8 w-full py-4 bg-black dark:bg-white text-white dark:text-black rounded-full font-bold hover:opacity-90 transition-all"
              >
                ЯСНО, ПРИНЯТО
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Moving 42s */}
      {[...Array(15)].map((_, i) => (
        <motion.div
          key={i}
          initial={{ 
            x: Math.random() * window.innerWidth, 
            y: Math.random() * window.innerHeight,
            opacity: 0.1,
            scale: 0.5 + Math.random()
          }}
          animate={{ 
            x: [null, Math.random() * window.innerWidth],
            y: [null, Math.random() * window.innerHeight],
            rotate: [0, 360]
          }}
          transition={{ 
            duration: 10 + Math.random() * 20, 
            repeat: Infinity, 
            ease: "linear" 
          }}
          className="absolute pointer-events-none select-none text-8xl font-black text-black/5 dark:text-white/5"
        >
          42
        </motion.div>
      ))}

      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 gap-12 items-center relative z-10">
        <div className="flex justify-center md:justify-start">
          <h1 className="text-[120px] font-black tracking-tighter leading-none select-none dark:text-white">ЕПТА</h1>
        </div>
        <div className="flex flex-col space-y-8">
          <h2 className="text-6xl font-black tracking-tight leading-tight dark:text-white">Будь во всём<br/>в курсе.</h2>
          
          <div className="text-gray-500 dark:text-zinc-400 font-medium max-w-sm leading-relaxed">
            ЕПТА — это социальная сеть для сообщества 42.<br/>
            Следите за самыми интересными людьми и событиями.<br/>
            Создавайте аккаунт и делитесь своим творчеством.<br/>
            Сорок два
          </div>

          <div className="space-y-6 max-w-sm">
            <h3 className="text-2xl font-bold dark:text-white">
              {isRegister ? 'Присоединяйтесь сегодня.' : 'С возвращением!'}
            </h3>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              {isRegister && (
                <input
                  type="text"
                  placeholder="Твое имя"
                  className="w-full p-4 border border-gray-200 dark:border-zinc-800 rounded-xl bg-transparent dark:text-white outline-none focus:ring-2 focus:ring-black dark:focus:ring-white transition-all"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              )}
              <input
                type="email"
                placeholder="Твоя почта (email)"
                className="w-full p-4 border border-gray-200 dark:border-zinc-800 rounded-xl bg-transparent dark:text-white outline-none focus:ring-2 focus:ring-black dark:focus:ring-white transition-all"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <input
                type="password"
                placeholder="Пароль"
                className="w-full p-4 border border-gray-200 dark:border-zinc-800 rounded-xl bg-transparent dark:text-white outline-none focus:ring-2 focus:ring-black dark:focus:ring-white transition-all"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              
              {isRegister && (
                <>
                  <input
                    type="text"
                    placeholder="Главный ответ на всё (число)"
                    className="w-full p-4 border border-gray-200 dark:border-zinc-800 rounded-xl bg-transparent dark:text-white outline-none focus:ring-2 focus:ring-black dark:focus:ring-white transition-all font-bold placeholder:font-normal"
                    value={securityAnswer}
                    onChange={(e) => setSecurityAnswer(e.target.value)}
                    required
                  />
                  {/* Honeypot field - bot protection */}
                  <input
                    type="text"
                    className="hidden"
                    value={botTrap}
                    onChange={(e) => setBotTrap(e.target.value)}
                    autoComplete="off"
                    tabIndex={-1}
                  />
                </>
              )}
              
              {isRegister && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-start space-x-3">
                    <input 
                      type="checkbox" 
                      id="privacy" 
                      checked={agreedToPrivacy}
                      onChange={(e) => setAgreedToPrivacy(e.target.checked)}
                      className="mt-1 w-4 h-4 rounded border-gray-300 text-black focus:ring-black"
                    />
                    <label htmlFor="privacy" className="text-sm text-gray-500 dark:text-zinc-400">
                      Я согласен с{" "}
                      <button 
                        type="button"
                        onClick={() => setShowLegalModal(PRIVACY_POLICY)}
                        className="text-black dark:text-white font-bold hover:underline"
                      >
                        Политикой конфиденциальности
                      </button>
                    </label>
                  </div>
                  <div className="flex items-start space-x-3">
                    <input 
                      type="checkbox" 
                      id="terms" 
                      checked={agreedToTerms}
                      onChange={(e) => setAgreedToTerms(e.target.checked)}
                      className="mt-1 w-4 h-4 rounded border-gray-300 text-black focus:ring-black"
                    />
                    <label htmlFor="terms" className="text-sm text-gray-500 dark:text-zinc-400">
                      Я принимаю{" "}
                      <button 
                        type="button"
                        onClick={() => setShowLegalModal(USER_AGREEMENT)}
                        className="text-black dark:text-white font-bold hover:underline"
                      >
                        Пользовательское соглашение
                      </button>
                    </label>
                  </div>
                </div>
              )}
              
              {error && <p className="text-red-500 text-sm font-bold">{error}</p>}
              {!isRegister && (
                <p className="text-xs text-gray-400 dark:text-zinc-600 font-mono text-center">
                  Админка: admin@epta.com / admin_epta_42
                </p>
              )}
              
              <button 
                type="submit"
                disabled={loading}
                className="w-full bg-black dark:bg-white text-white dark:text-black hover:opacity-90 py-4 rounded-full font-bold transition-all shadow-lg active:scale-95 disabled:opacity-50"
              >
                {loading ? 'Загрузка...' : isRegister ? 'Создать аккаунт' : 'Войти'}
              </button>
            </form>
            
            <div className="pt-4 border-t border-gray-100 dark:border-zinc-800">
              <p className="text-gray-500 text-center mb-4">
                {isRegister ? 'Уже есть аккаунт?' : 'Еще нет аккаунта?'}
              </p>
              <button 
                onClick={() => setIsRegister(!isRegister)}
                className="w-full border border-gray-200 dark:border-zinc-800 dark:text-white hover:bg-gray-50 dark:hover:bg-zinc-900 py-4 rounded-full font-bold transition-all"
              >
                {isRegister ? 'Войти' : 'Зарегистрироваться'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MainContent() {
  const { user, profile, loading, signOut } = useAuth();
  const [activeView, setActiveView] = useState('feed');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const [activeHashtag, setActiveHashtag] = useState<string | null>(null);
  const [initialPartnerId, setInitialPartnerId] = useState<string | null>(null);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [theme] = useState<'dark'>('dark');
  const createPostRef = useRef<HTMLDivElement>(null);

  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = () => setRefreshKey(prev => prev + 1);

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const toggleTheme = () => {};

  const handleProfileClick = (userId: string) => {
    setSelectedUserId(userId);
    setActiveView('profile');
  };

  const changeView = (view: string) => {
    if (view !== 'profile') setSelectedUserId(null);
    if (view !== 'messages') setInitialPartnerId(null);
    setActiveView(view);
  };

  const handleMessageUser = (targetId: string) => {
    setInitialPartnerId(targetId);
    setActiveView('messages');
  };

  const scrollCompose = () => {
    changeView('feed');
    setTimeout(() => {
      createPostRef.current?.scrollIntoView({ behavior: 'smooth' });
      createPostRef.current?.querySelector('textarea')?.focus();
    }, 100);
  };

  const handleTrendClick = (tag: string) => {
    setActiveHashtag(tag);
    setActiveView('hashtag');
  };

  if (loading) return <div className="h-screen flex items-center justify-center bg-white dark:bg-zinc-950"><Loader42 /></div>;
  if (!user) return <LandingPage />;

  return (
    <div className="min-h-screen selection:bg-black selection:text-white dark:selection:bg-white dark:selection:text-black bg-white dark:bg-zinc-950 text-black dark:text-white">
      <div className="fixed inset-0 pointer-events-none select-none z-0 overflow-hidden flex justify-between px-2 md:px-6">
        <div className="text-[15vw] font-black text-black/[0.03] dark:text-white/[0.03] flex items-center h-screen writing-vertical-rl rotate-180 transition-opacity duration-1000">42</div>
        <div className="text-[15vw] font-black text-black/[0.03] dark:text-white/[0.03] flex items-center h-screen writing-vertical-rl transition-opacity duration-1000">42</div>
      </div>

      <div className="relative z-10 flex min-h-screen max-w-7xl mx-auto w-full dark:bg-zinc-950/20 backdrop-blur-[2px] transition-colors duration-300">
        <div className="hidden md:block w-full max-w-[280px]">
          <Sidebar 
            activeView={activeView === 'hashtag' ? 'search' : activeView} 
            setActiveView={(view) => { changeView(view); setActiveHashtag(null); }} 
            onComposeClick={scrollCompose} 
            onSupportClick={() => setShowSupportModal(true)}
          />
        </div>
        
        <main className={`flex-1 ${activeView === 'messages' ? 'max-w-none' : 'max-w-[600px]'} w-full border-r border-gray-50 dark:border-zinc-900/30 min-h-screen pb-24 md:pb-6 overflow-x-hidden`}>
          {activeView === 'feed' && (
            <>
            <header className="sticky top-0 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md z-20 p-4 border-b border-gray-50 dark:border-zinc-900/20 flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <button 
                    onClick={() => setIsMobileMenuOpen(true)}
                    className="md:hidden w-8 h-8 rounded-full overflow-hidden border border-gray-200 dark:border-zinc-800 ring-2 ring-violet-500/20"
                  >
                    <img src={profile?.avatar} alt="" className="w-full h-full object-cover" />
                  </button>
                  <h2 className="text-xl font-bold dark:text-white uppercase tracking-tight">ЕПТА</h2>
                </div>
                <div className="md:hidden flex items-center space-x-4">
                   <button onClick={() => changeView('status')} className="text-gray-500">
                     <Activity size={20} className={activeView === 'status' ? 'text-violet-500' : ''} />
                   </button>
                </div>
              </header>
              <div ref={createPostRef}>
                <CreatePost onPostCreated={triggerRefresh} />
              </div>
              <Feed 
                refreshTrigger={refreshKey} 
                onHashtagClick={handleTrendClick} 
                onProfileClick={handleProfileClick}
              />
            </>
          )}

          {activeView === 'admin' && (
            <AdminPanel onBack={() => changeView('feed')} />
          )}

          {activeView === 'profile' && (
            <ProfileView 
              userId={selectedUserId || undefined} 
              onBack={() => changeView('feed')} 
              onHashtagClick={handleTrendClick} 
              onMessage={handleMessageUser}
            />
          )}

          {activeView === 'hashtag' && activeHashtag && (
            <>
              <header className="sticky top-0 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md z-10 p-4 border-b border-gray-50 dark:border-zinc-900/20 flex items-center space-x-6">
                <button onClick={() => changeView('feed')} className="p-2 hover:bg-gray-100 dark:hover:bg-zinc-900 rounded-full transition-colors dark:text-white">
                  <Search size={20} className="rotate-180" />
                </button>
                <h2 className="text-xl font-bold dark:text-white">#{activeHashtag}</h2>
              </header>
              <Feed 
                refreshTrigger={refreshKey} 
                hashtag={activeHashtag} 
                onHashtagClick={handleTrendClick} 
                onProfileClick={handleProfileClick}
              />
            </>
          )}

          {activeView === 'search' && (
            <SearchView 
              onProfileClick={handleProfileClick} 
              onHashtagClick={handleTrendClick} 
              onMenuOpen={() => setIsMobileMenuOpen(true)} 
            />
          )}

          {activeView === 'notifications' && (
            <NotificationsView userId={profile.userId} onMenuOpen={() => setIsMobileMenuOpen(true)} />
          )}

          {activeView === 'messages' && (
            <MessagesView 
              initialPartnerId={initialPartnerId || undefined} 
              onMenuOpen={() => setIsMobileMenuOpen(true)} 
            />
          )}

          {activeView === 'status' && (
            <SystemStatus />
          )}
        </main>

      {activeView !== 'messages' && (
        <aside className="hidden lg:block w-[350px] p-4 sticky top-0 h-screen overflow-y-auto">
          <div className="relative mb-6">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
              type="text" 
              placeholder="Поиск"
              onFocus={() => changeView('search')}
              className="w-full bg-gray-100 dark:bg-zinc-900/50 border-none rounded-full py-3 pl-12 focus:ring-1 focus:ring-black dark:focus:ring-white outline-none transition-all dark:text-white"
            />
          </div>

          <div className="bg-gray-50 dark:bg-zinc-900/30 rounded-2xl p-4">
            <h3 className="text-xl font-bold mb-4 dark:text-white">Актуальное для вас</h3>
            <Trends onTrendClick={handleTrendClick} />
            <button className="text-blue-500 text-sm mt-4 hover:underline">Показать еще</button>
          </div>
        </aside>
      )}

      {/* Mobile Bottom Nav - Standard and Fixed */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white/90 dark:bg-zinc-950/95 backdrop-blur-xl border-t border-gray-100 dark:border-zinc-900 z-50 pb-safe">
        <div className="flex items-center justify-around h-16">
          {[
            { id: 'feed', icon: Home },
            { id: 'search', icon: Search },
            { id: 'notifications', icon: Bell },
            { id: 'messages', icon: Mail },
            { id: 'profile', icon: User },
          ].map(item => (
            <button 
              key={item.id}
              onClick={() => changeView(item.id)}
              className={`p-3 transition-all active:scale-90 ${activeView === item.id ? 'text-violet-500 scale-110' : 'text-gray-400'}`}
            >
              <item.icon size={26} strokeWidth={activeView === item.id ? 2.5 : 2} />
            </button>
          ))}
        </div>
      </div>

      {/* Floating Action Button for Mobile */}
      <div className="md:hidden fixed bottom-20 right-4 z-40">
        <button 
          onClick={scrollCompose}
          className="w-14 h-14 bg-violet-600 text-white rounded-full flex items-center justify-center shadow-lg shadow-violet-500/40 active:scale-95 transition-transform"
        >
          <Plus size={28} />
        </button>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] md:hidden"
            />
            <motion.div 
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 w-[280px] bg-white dark:bg-zinc-950 z-[70] md:hidden shadow-2xl"
            >
              <Sidebar 
                activeView={activeView} 
                isMobile={true}
                setActiveView={(view) => { 
                  changeView(view); 
                  setIsMobileMenuOpen(false); 
                }} 
                onComposeClick={() => {
                  scrollCompose();
                  setIsMobileMenuOpen(false);
                }} 
                onSupportClick={() => {
                  setShowSupportModal(true);
                  setIsMobileMenuOpen(false);
                }}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Support Modal */}
      <AnimatePresence>
        {showSupportModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSupportModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-zinc-50 dark:bg-zinc-950 w-full max-w-sm rounded-[40px] p-10 relative shadow-2xl border dark:border-zinc-800 text-center"
            >
              <div className="mb-6 inline-flex p-4 bg-black dark:bg-white rounded-3xl">
                <LifeBuoy className="w-10 h-10 text-white dark:text-black" />
              </div>
              <h2 className="text-3xl font-black dark:text-white mb-2 uppercase tracking-tight">Поддержка</h2>
              <p className="text-gray-500 dark:text-zinc-500 text-xs font-mono uppercase tracking-[0.2em] mb-8">Support Center 42</p>
              
              <div className="space-y-4 text-left">
                <a 
                  href="https://t.me/g0sting_goi" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex items-center space-x-4 p-4 bg-white dark:bg-zinc-900 rounded-2xl border dark:border-zinc-800 hover:scale-[1.02] transition-transform"
                >
                  <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white">
                    <span className="font-bold">TG</span>
                  </div>
                  <div>
                    <p className="font-bold dark:text-white text-sm">Telegram</p>
                    <p className="text-xs text-gray-500">@g0sting_goi</p>
                  </div>
                </a>

                <a 
                  href="mailto:gorev-ilia@mail.ru"
                  className="flex items-center space-x-4 p-4 bg-white dark:bg-zinc-900 rounded-2xl border dark:border-zinc-800 hover:scale-[1.02] transition-transform"
                >
                  <div className="w-10 h-10 bg-red-500 rounded-full flex items-center justify-center text-white">
                    <Mail size={20} />
                  </div>
                  <div>
                    <p className="font-bold dark:text-white text-sm">Email</p>
                    <p className="text-xs text-gray-500">gorev-ilia@mail.ru</p>
                  </div>
                </a>
              </div>

              <button 
                onClick={() => setShowSupportModal(false)}
                className="mt-10 w-full py-4 bg-black dark:bg-white text-white dark:text-black rounded-full font-black text-sm uppercase tracking-widest"
              >
                Закрыть
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  </div>
);
}

export default function App() {
  return (
    <AuthProvider>
      <MainContent />
    </AuthProvider>
  );
}
