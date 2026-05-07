import { Home, Search, Bell, Mail, User as UserIcon, LogOut, Shield, Activity, LifeBuoy } from 'lucide-react';
import { useAuth } from './AuthContext';

export default function Sidebar({ activeView, setActiveView, onComposeClick, onSupportClick, isMobile }: { activeView: string; setActiveView: (view: string) => void; onComposeClick?: () => void, onSupportClick?: () => void, isMobile?: boolean }) {
  const { profile, signOut } = useAuth();

  const navItems = [
    { id: 'feed', icon: Home, label: 'Главная' },
    { id: 'search', icon: Search, label: 'Поиск' },
    { id: 'notifications', icon: Bell, label: 'Уведомления' },
    { id: 'messages', icon: Mail, label: 'Сообщения' },
    { id: 'profile', icon: UserIcon, label: 'Профиль' },
    { id: 'status', icon: Activity, label: 'Статус' },
  ];

  if (profile?.role === 'admin') {
    navItems.push({ id: 'admin', icon: Shield, label: 'Админка' });
  }

  return (
    <div className={`flex flex-col h-screen sticky top-0 px-4 py-4 border-r border-gray-50 dark:border-zinc-900/30 max-w-[280px] w-full ${isMobile ? 'bg-white dark:bg-zinc-950' : ''}`}>
      <div className="mb-8 px-4 cursor-pointer" onClick={() => setActiveView('feed')}>
        <h1 className="text-3xl font-black tracking-tighter text-black dark:text-white select-none">ЕПТА</h1>
      </div>
      
      <nav className="flex-1 space-y-2">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveView(item.id)}
            className={`flex items-center space-x-4 w-full px-4 py-3 rounded-full transition-all group ${
              activeView === item.id 
                ? 'font-bold bg-gray-50 dark:bg-zinc-900 text-black dark:text-white' 
                : 'hover:bg-gray-50 dark:hover:bg-zinc-950 text-gray-600 dark:text-zinc-400'
            }`}
          >
            <item.icon size={26} className="group-hover:scale-110 transition-transform" />
            <span className={`text-xl ${isMobile ? 'block' : 'hidden md:block'}`}>{item.label}</span>
          </button>
        ))}

        <button 
          onClick={onComposeClick}
          className={`w-full bg-black dark:bg-white text-white dark:text-black rounded-full py-4 mt-6 text-lg font-bold hover:opacity-90 transition-all shadow-lg active:scale-95 ${isMobile ? 'block' : 'hidden md:block'}`}
        >
          Опубликовать
        </button>

        <button 
          onClick={onSupportClick}
          className="flex items-center space-x-2 text-[10px] uppercase tracking-widest font-bold text-gray-400 hover:text-black dark:hover:text-white transition-colors pt-8 pl-4"
        >
          <LifeBuoy size={14} />
          <span>Поддержка</span>
        </button>
      </nav>

      {profile && (
        <div className="mt-auto mb-4">
          <div className="flex items-center justify-between p-3 rounded-full hover:bg-gray-50 dark:hover:bg-zinc-900 transition-all cursor-pointer group">
            <div className="flex items-center space-x-3">
              <img src={profile.avatar} alt={profile.name} className="w-10 h-10 rounded-full bg-gray-200 dark:bg-zinc-800 object-cover aspect-square" />
              <div className={isMobile ? 'block' : 'hidden md:block'}>
                <p className="font-bold text-sm leading-tight truncate max-w-[120px] dark:text-white">{profile.name}</p>
                <p className="text-gray-500 text-xs truncate max-w-[120px]">@{profile.handle}</p>
              </div>
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                signOut();
              }}
              className={`p-2 text-gray-400 hover:text-red-500 transition-colors ${isMobile ? 'block' : 'hidden md:block'}`}
              title="Выйти"
            >
              <LogOut size={20} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
