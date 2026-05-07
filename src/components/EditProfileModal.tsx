import React, { useState, useRef } from 'react';
import { X, Camera } from 'lucide-react';
import { useAuth } from './AuthContext';
import { api } from '../lib/api';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function EditProfileModal({ isOpen, onClose }: EditProfileModalProps) {
  const { profile } = useAuth();
  const [name, setName] = useState(profile?.name || '');
  const [handle, setHandle] = useState(profile?.handle || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [squad, setSquad] = useState(profile?.squad || '');
  const [city, setCity] = useState(profile?.city || '');
  const [avatar, setAvatar] = useState(profile?.avatar || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen || !profile) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      alert("Файл слишком большой, максимум 2МБ!");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setAvatar(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      await api.updateUser(profile.userId, {
        name: name.trim(),
        handle: handle.trim().toLowerCase(),
        bio: bio.trim(),
        squad: squad.trim(),
        city: city.trim(),
        avatar: avatar.trim(),
      });
      // Update local state by reloading or manual update
      window.location.reload(); 
      onClose();
    } catch (error) {
      console.error("Update profile error:", error);
      alert("Ошибка при обновлении профиля. Возможно, юзернейм уже занят.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-gray-900 w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center space-x-4">
            <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors dark:text-white">
              <X size={20} />
            </button>
            <h2 className="text-xl font-bold dark:text-white">Изменить профиль</h2>
          </div>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-4 py-1.5 bg-black dark:bg-white text-white dark:text-black rounded-full font-bold hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors disabled:opacity-50"
          >
            {isSubmitting ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-6">
          <div className="relative group flex justify-center">
            <div className="relative cursor-pointer" onClick={handleAvatarClick}>
              <img src={avatar} alt="Avatar" className="w-24 h-24 rounded-full bg-gray-100 dark:bg-gray-800 object-cover border-4 border-white dark:border-gray-900 shadow-md aspect-square" />
              <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-full opacity-0 group-hover:opacity-100 transition-opacity text-white">
                <Camera size={24} />
              </div>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                className="hidden" 
                accept="image/*"
              />
            </div>
            <p className="absolute -bottom-6 text-xs text-gray-400">Нажми на фото, чтобы изменить аватар (макс. 2МБ)</p>
          </div>

          <div className="space-y-4 pt-4">
            <div className="relative">
              <label className="text-xs text-gray-500 absolute left-3 top-2">Имя</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pt-6 pb-2 px-3 border border-gray-200 dark:border-gray-800 rounded-md focus:border-black dark:focus:border-white outline-none transition-colors bg-transparent dark:text-white"
                maxLength={50}
                required
              />
            </div>

            <div className="relative">
              <label className="text-xs text-gray-500 absolute left-3 top-2">Юзернейм (@)</label>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                className="w-full pt-6 pb-2 px-3 border border-gray-200 dark:border-gray-800 rounded-md focus:border-black dark:focus:border-white outline-none transition-colors bg-transparent dark:text-white"
                maxLength={15}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="relative">
                <label className="text-xs text-gray-500 absolute left-3 top-2">Сквад</label>
                <input
                  type="text"
                  value={squad}
                  onChange={(e) => setSquad(e.target.value)}
                  placeholder="Ваш сквад"
                  className="w-full pt-6 pb-2 px-3 border border-gray-200 dark:border-gray-800 rounded-md focus:border-black dark:focus:border-white outline-none transition-colors bg-transparent dark:text-white"
                  maxLength={50}
                />
              </div>
              <div className="relative">
                <label className="text-xs text-gray-500 absolute left-3 top-2">Город</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ваш город"
                  className="w-full pt-6 pb-2 px-3 border border-gray-200 dark:border-gray-800 rounded-md focus:border-black dark:focus:border-white outline-none transition-colors bg-transparent dark:text-white"
                  maxLength={50}
                />
              </div>
            </div>

            <div className="relative">
              <label className="text-xs text-gray-500 absolute left-3 top-2">О себе</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full pt-6 pb-2 px-3 border border-gray-200 dark:border-gray-800 rounded-md focus:border-black dark:focus:border-white outline-none transition-colors resize-none h-24 bg-transparent dark:text-white"
                maxLength={160}
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
