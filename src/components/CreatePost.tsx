import React, { useState, useRef } from 'react';
import { Image as ImageIcon, X } from 'lucide-react';
import { useAuth } from './AuthContext';
import { api } from '../lib/api';

export default function CreatePost({ onPostCreated }: { onPostCreated?: () => void }) {
  const { profile, signOut } = useAuth();
  const [content, setContent] = useState('');
  const [media, setMedia] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const extractHashtags = (text: string) => {
    const hashtags = text.match(/#[\wа-яА-Я0-9_]+/g);
    return hashtags ? hashtags.map(h => h.toLowerCase().replace('#', '')) : [];
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert("Файл слишком большой. Максимальный размер — 5 МБ.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setMedia(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!content.trim() && !media) || !profile || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const hashtags = extractHashtags(content);
      
      await api.createPost({
        content: content.trim(),
        media: media,
        authorId: profile.userId,
        hashtags: hashtags,
      });

      setContent('');
      setMedia(null);
      if (onPostCreated) onPostCreated();
    } catch (error: any) {
      console.error("Create post error:", error);
      const status = error.status;
      const errorMsg = error.message || String(error);
      
      if (status === 401 || status === 404 || errorMsg.includes('User does not exist') || errorMsg.includes('not found')) {
        alert("Сессия истекла или пользователь не найден. Пожалуйста, войдите снова.");
        signOut();
      } else {
        alert("Не удалось опубликовать пост. Попробуйте еще раз.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="p-3 md:p-4 border-b border-gray-50 dark:border-zinc-900/30 flex space-x-3 md:space-x-4">
      <img src={profile.avatar} alt={profile.name} className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-gray-200 dark:bg-zinc-800 object-cover aspect-square shrink-0" />
      <div className="flex-1 min-w-0">
        <form onSubmit={handleSubmit}>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Что происходит?"
            className="w-full text-lg md:text-xl border-none focus:ring-0 placeholder-gray-500 resize-none min-h-[60px] bg-transparent dark:text-white"
          />
          
          {media && (
            <div className="relative mt-2 mb-4 rounded-2xl overflow-hidden border border-gray-50 dark:border-zinc-900/50">
              <img src={media} alt="Upload preview" className="w-full max-h-[400px] object-cover" />
              <button 
                type="button"
                onClick={() => setMedia(null)}
                className="absolute top-2 right-2 p-1.5 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-gray-50 dark:border-transparent mt-2">
            <div className="flex space-x-1 md:space-x-2 text-black dark:text-white opacity-40">
              <button 
                type="button" 
                onClick={() => fileInputRef.current?.click()}
                className="p-1.5 md:p-2 hover:bg-gray-100 dark:hover:bg-zinc-900 rounded-full transition-colors"
              >
                <ImageIcon size={18} />
              </button>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                className="hidden" 
                accept="image/*"
              />
            </div>
            <button
              type="submit"
              disabled={(!content.trim() && !media) || isSubmitting}
              className="px-4 py-1.5 md:px-6 md:py-2 bg-black dark:bg-white dark:text-black text-white rounded-full font-bold disabled:opacity-50 hover:bg-gray-800 dark:hover:bg-gray-200 transition-all text-sm md:text-base whitespace-nowrap"
            >
              {isSubmitting ? '...' : 'Опубликовать'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
