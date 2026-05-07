import React, { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../lib/api';
import { Heart, MessageCircle, Repeat2, UserPlus, Award, AlertTriangle } from 'lucide-react';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';
import Loader42 from './Loader42';

interface Note {
  id: string;
  type: 'like' | 'repost' | 'follow' | 'comment' | 'milestone' | 'warning';
  actorName?: string;
  actorHandle?: string;
  actorAvatar?: string;
  postContent?: string;
  content?: string;
  createdAt: string;
  status: 'unread' | 'read';
}

export default function NotificationsView({ userId, onMenuOpen }: { userId: string, onMenuOpen?: () => void }) {
  const [notifications, setNotifications] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth();

  useEffect(() => {
    const fetchNotes = async () => {
      try {
        const data = await api.getNotifications(userId);
        setNotifications(data);
        await api.markNotificationsRead(userId);
      } catch (error) {
        console.error("Failed to fetch notifications:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchNotes();
  }, [userId]);

  if (loading) return <div className="p-10 flex justify-center"><Loader42 /></div>;

  if (notifications.length === 0) {
    return (
      <div className="p-20 text-center text-gray-500 dark:text-gray-400">
        Уведомлений пока нет.
      </div>
    );
  }

  const getIcon = (type: Note['type']) => {
    switch (type) {
      case 'like': return <Heart size={20} className="text-red-500 fill-red-500" />;
      case 'repost': return <Repeat2 size={20} className="text-green-500" />;
      case 'follow': return <UserPlus size={20} className="text-blue-500" />;
      case 'comment': return <MessageCircle size={20} className="text-blue-500" />;
      case 'milestone': return <Award size={20} className="text-yellow-500" />;
      case 'warning': return <AlertTriangle size={20} className="text-orange-600" />;
    }
  };

  const getMessage = (note: Note) => {
    switch (note.type) {
      case 'like': return `оценил(а) ваш епт`;
      case 'repost': return `репостнул(а) ваш епт`;
      case 'follow': return `подписался(ась) на вас`;
      case 'comment': return `прокомментировал(а) ваш епт`;
      case 'milestone': return `Достижение! 500 подписчиков!`;
      case 'warning': return `Внимание: Вы получили предупреждение!`;
    }
  };

  const getSafeDate = (dateStr: any) => {
    if (!dateStr) return new Date();
    try {
      let dateString = String(dateStr);
      if (!dateString.includes('Z') && !dateString.includes('+')) {
        if (!dateString.includes('T')) {
          dateString = dateString.replace(' ', 'T');
        }
        dateString += 'Z';
      }
      const parsed = parseISO(dateString);
      return isNaN(parsed.getTime()) ? new Date() : parsed;
    } catch (e) {
      return new Date();
    }
  };

  return (
    <div className="divide-y divide-gray-50 dark:divide-zinc-900/30">
      <header className="sticky top-0 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md z-20 p-4 border-b border-gray-50 dark:border-zinc-900/20 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button 
            onClick={onMenuOpen}
            className="md:hidden w-8 h-8 rounded-full overflow-hidden border border-gray-200 dark:border-zinc-800"
          >
            <img src={profile?.avatar} alt="" className="w-full h-full object-cover" />
          </button>
          <h2 className="text-xl font-bold dark:text-white">Уведомления</h2>
        </div>
      </header>
      {notifications.map(note => (
        <div key={note.id} className={`p-4 flex space-x-4 hover:bg-gray-50 dark:hover:bg-zinc-900/30 transition-colors ${note.status === 'unread' ? 'bg-blue-50/30 dark:bg-blue-900/10' : ''}`}>
          <div className="mt-1">{getIcon(note.type)}</div>
          <div className="flex-1 min-w-0">
            {note.type === 'milestone' || note.type === 'warning' ? (
              <div className="text-sm">
                <span className="font-black dark:text-white block mb-1 uppercase tracking-tight">{getMessage(note)}</span>
                <p className="text-gray-600 dark:text-zinc-400 font-medium leading-relaxed bg-zinc-50 dark:bg-zinc-900/50 p-3 rounded-2xl border dark:border-zinc-800">
                  {note.content}
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center space-x-3 mb-1">
                  <img src={note.actorAvatar} className="w-8 h-8 rounded-full object-cover" alt="" />
                  <div className="text-sm">
                    <span className="font-bold dark:text-white">{note.actorName}</span>
                    <span className="text-gray-500"> @{note.actorHandle} </span>
                    <span className="dark:text-zinc-300">{getMessage(note)}</span>
                  </div>
                </div>
                {note.postContent && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mt-1 italic">
                    "{note.postContent}"
                  </p>
                )}
              </>
            )}
            <p className="text-xs text-gray-400 mt-2">
              {formatDistanceToNow(getSafeDate(note.createdAt), { addSuffix: true, locale: ru })}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
