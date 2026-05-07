import React, { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../lib/api';
import { Search as SearchIcon, X } from 'lucide-react';
import PostCard from './PostCard';
import Loader42 from './Loader42';

interface SearchResults {
  posts: any[];
  users: any[];
}

export default function SearchView({ onProfileClick, onHashtagClick, onMenuOpen }: { onProfileClick: (userId: string) => void, onHashtagClick?: (tag: string) => void, onMenuOpen?: () => void }) {
  const { profile } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults>({ posts: [], users: [] });
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim()) {
        performSearch();
      } else {
        setResults({ posts: [], users: [] });
        setHasSearched(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [query]);

  const performSearch = async () => {
    setLoading(true);
    try {
      const data = await api.search(query);
      setResults(data);
      setHasSearched(true);
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <header className="sticky top-0 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md z-20 p-4 border-b border-gray-50 dark:border-zinc-900/20 flex items-center space-x-4">
        <button 
          onClick={onMenuOpen}
          className="md:hidden w-8 h-8 rounded-full overflow-hidden border border-gray-200 dark:border-zinc-800 shrink-0"
        >
          <img src={profile?.avatar} alt="" className="w-full h-full object-cover" />
        </button>
        <div className="relative flex-1">
          <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input 
            type="text" 
            placeholder="Поиск..." 
            className="w-full bg-gray-100 dark:bg-zinc-900 rounded-full py-3 pl-12 pr-12 focus:outline-none focus:ring-1 ring-blue-500 dark:text-white text-lg"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          {query && (
            <button 
              onClick={() => setQuery('')}
              className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-200 dark:hover:bg-zinc-800 rounded-full transition-colors text-gray-500"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </header>

      <div className="flex-1">
        {loading ? (
          <div className="p-10 flex justify-center"><Loader42 /></div>
        ) : hasSearched ? (
          <div className="divide-y divide-gray-50 dark:divide-zinc-900/30">
            {results.users.length > 0 && (
              <div className="p-4 bg-gray-50/50 dark:bg-zinc-900/10">
                <h3 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-4">Пользователи</h3>
                <div className="space-y-4">
                  {results.users.map(u => (
                    <div 
                      key={u.id} 
                      className="flex items-center justify-between p-2 hover:bg-white dark:hover:bg-zinc-900 rounded-2xl cursor-pointer transition-all border border-transparent hover:border-gray-100 dark:hover:border-zinc-800"
                      onClick={() => onProfileClick(u.id)}
                    >
                      <div className="flex items-center space-x-3">
                        <img src={u.avatar} className="w-12 h-12 rounded-full object-cover" alt="" />
                        <div>
                          <div className="flex items-center space-x-1">
                            <span className="font-bold dark:text-white">{u.name}</span>
                            {u.isVerified === 1 && (
                              <span className="text-[#FFD700] font-black text-[10px]">42</span>
                            )}
                          </div>
                          <p className="text-sm text-gray-500">@{u.handle}</p>
                        </div>
                      </div>
                      <button className="bg-black dark:bg-white text-white dark:text-black rounded-full px-4 py-1.5 text-sm font-bold">
                        Перейти
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {results.posts.length > 0 ? (
              <div className="p-0">
                <h3 className="text-sm font-bold text-gray-500 uppercase tracking-widest p-4 pb-0">Епты</h3>
                {results.posts.map(post => (
                  <PostCard 
                    key={post.id} 
                    post={post} 
                    onProfileClick={onProfileClick} 
                    onHashtagClick={onHashtagClick}
                  />
                ))}
              </div>
            ) : results.users.length === 0 ? (
              <div className="p-20 text-center text-gray-500">
                Ничего не найдено...
              </div>
            ) : null}
          </div>
        ) : (
          <div className="p-20 text-center text-gray-500">
            Находите людей и их епты!
          </div>
        )}
      </div>
    </div>
  );
}
