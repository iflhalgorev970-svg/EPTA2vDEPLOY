import React, { useState, useEffect } from 'react';
import { ArrowLeft, Calendar } from 'lucide-react';
import { useAuth } from './AuthContext';
import EditProfileModal from './EditProfileModal';
import Feed from './Feed';
import { format, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';
import { api } from '../lib/api';
import Loader42 from './Loader42';

interface ProfileViewProps {
  onBack: () => void;
  onHashtagClick?: (tag: string) => void;
  userId?: string;
  onMessage?: (userId: string) => void;
}

export default function ProfileView({ onBack, onHashtagClick, userId, onMessage }: ProfileViewProps) {
  const { profile: loggedInProfile, user: currentUser } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [postCount, setPostCount] = useState(0);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);

  useEffect(() => {
    const loadProfile = async () => {
      setLoading(true);
      const targetUserId = userId || loggedInProfile?.userId;
      if (!targetUserId) return;

      try {
        const userData = await api.getUser(targetUserId);
        setProfile({
          ...userData,
          userId: userData.id
        });
        
        const stats = await api.getUserStats(targetUserId);
        setPostCount(stats.postCount);
        setFollowersCount(stats.followersCount || 0);
        setFollowingCount(stats.followingCount || 0);

        if (currentUser && targetUserId !== currentUser.uid) {
          const followStatus = await api.getFollowStatus(currentUser.uid, targetUserId);
          setIsFollowing(followStatus.following);
        }
      } catch (error) {
        console.error("Error loading profile:", error);
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, [userId, loggedInProfile, currentUser]);

  const handleFollow = async () => {
    if (!currentUser || !profile) return;
    const prevFollowing = isFollowing;
    
    // Optimistic update
    setIsFollowing(!prevFollowing);
    setFollowersCount(prev => prevFollowing ? prev - 1 : prev + 1);

    try {
      const res = await api.toggleFollow(currentUser.uid, profile.userId);
      // Confirm with server response
      setIsFollowing(res.following);
    } catch (error) {
      console.error("Follow error:", error);
      // Rollback on error
      setIsFollowing(prevFollowing);
      setFollowersCount(prev => prevFollowing ? prev : prev - 1);
    }
  };

  if (loading && !profile) return <Loader42 />;
  if (!profile) return <div className="p-10 text-center">User not found</div>;

  const isOwnProfile = currentUser && profile.userId === currentUser.uid;

  const joinedDate = profile.createdAt 
    ? format(parseISO(profile.createdAt), 'MMMM yyyy', { locale: ru })
    : 'недавно';

  if (loading) return <Loader42 />;

  return (
    <div className="min-h-screen pb-20 dark:bg-zinc-950">
      <header className="sticky top-0 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md z-10 px-4 py-2 border-b border-gray-50 dark:border-zinc-900/30 flex items-center space-x-6">
        <button onClick={onBack} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-900 rounded-full transition-colors dark:text-white">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h2 className="text-xl font-bold leading-tight dark:text-white">{profile.name}</h2>
          <p className="text-xs text-gray-500">{postCount} постов</p>
        </div>
      </header>

      <div className="relative">
        <div className="h-48 bg-gray-200 dark:bg-gray-800 w-full" />
        <div className="px-4">
          <div className="relative -mt-12 md:-mt-16 mb-4 flex justify-between items-end">
            <img 
              src={profile.avatar} 
              alt={profile.name} 
              className="w-24 h-24 md:w-32 md:h-32 rounded-full border-4 border-white dark:border-black bg-gray-100 dark:bg-gray-800 object-cover aspect-square" 
            />
            <div className="flex flex-col sm:flex-row items-end sm:items-center space-y-2 sm:space-y-0 sm:space-x-2 mb-2">
            {isOwnProfile ? (
              <button
                onClick={() => setIsEditModalOpen(true)}
                className="px-4 py-1.5 border border-gray-300 dark:border-gray-700 rounded-full font-bold hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors dark:text-white select-none text-sm md:text-base"
              >
                Изменить профиль
              </button>
            ) : (
              <div className="flex items-center space-x-2 mb-0">
                <button
                  onClick={() => onMessage?.(profile.userId)}
                  className="px-4 py-1.5 border border-gray-300 dark:border-zinc-700 rounded-full font-bold hover:bg-gray-50 dark:hover:bg-zinc-900 transition-colors dark:text-white select-none text-sm md:text-base"
                >
                  Написать
                </button>
                <button
                  onClick={handleFollow}
                  className={`px-6 py-2 rounded-full font-bold transition-all text-sm md:text-base ${
                    isFollowing 
                      ? 'border border-gray-300 dark:border-zinc-700 text-black dark:text-white hover:border-red-500 hover:text-red-500 hover:bg-red-50/10' 
                      : 'bg-black dark:bg-white text-white dark:text-black hover:opacity-90'
                  }`}
                >
                  {isFollowing ? 'Подписка' : 'Подписаться'}
                </button>
              </div>
            )}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h1 className="text-2xl font-black dark:text-white">{profile.name}</h1>
              <p className="text-gray-500">@{profile.handle}</p>
            </div>

            {profile.bio && <p className="text-[15px] leading-normal dark:text-gray-200">{profile.bio}</p>}
            
            <div className="flex flex-wrap gap-x-4 gap-y-1 py-1">
              {profile.squad && (
                <div className="flex items-center space-x-1 text-gray-500 text-sm">
                  <span className="font-bold text-black dark:text-white">Сквад:</span>
                  <span>{profile.squad}</span>
                </div>
              )}
              {profile.city && (
                <div className="flex items-center space-x-1 text-gray-500 text-sm">
                  <span className="font-bold text-black dark:text-white">Город:</span>
                  <span>{profile.city}</span>
                </div>
              )}
            </div>

            <div className="flex items-center space-x-2 text-gray-500 text-sm">
              <Calendar size={18} />
              <span>Регистрация: {joinedDate}</span>
            </div>

            <div className="flex space-x-4 text-sm pt-2">
              <button className="hover:underline flex items-center space-x-1 dark:text-white">
                <span className="font-bold">{followingCount}</span>
                <span className="text-gray-500 font-medium">Подписок</span>
              </button>
              <button className="hover:underline flex items-center space-x-1 dark:text-white">
                <span className="font-bold">{followersCount}</span>
                <span className="text-gray-500 font-medium">Подписчиков</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 border-b border-gray-100 dark:border-zinc-900/30 flex">
        <button className="flex-1 py-4 font-bold border-b-4 border-black dark:border-white transition-colors text-center dark:text-white">Посты</button>
      </div>

      <div>
        <Feed userId={profile.userId} onHashtagClick={onHashtagClick} />
      </div>

      <EditProfileModal 
        isOpen={isEditModalOpen} 
        onClose={() => setIsEditModalOpen(false)} 
      />
    </div>
  );
}
