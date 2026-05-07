import { Heart, MessageCircle, Repeat2, Share, MoreHorizontal } from 'lucide-react';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Post } from '../types';
import { useAuth } from './AuthContext';
import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';

interface PostCardProps {
  post: Post & { media?: string; hashtags?: string[] };
  onHashtagClick?: (tag: string) => void;
  key?: any;
}

export default function PostCard({ post, onHashtagClick, onProfileClick }: PostCardProps & { onProfileClick?: (userId: string) => void }) {
  const { user, profile } = useAuth();
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount);
  const [isReposted, setIsReposted] = useState(false);
  const [repostsCount, setRepostsCount] = useState(post.repostsCount);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (user) {
      api.getLikeStatus(post.id, user.uid)
        .then(res => setIsLiked(res.liked))
        .catch(() => {});
      
      api.getRepostStatus(post.id, user.uid)
        .then(res => setIsReposted(res.reposted))
        .catch(() => {});
    }
  }, [user, post.id]);

  useEffect(() => {
    if (showComments) {
      api.getComments(post.id)
        .then(res => setComments(res))
        .catch(() => {});
    }
  }, [showComments, post.id]);

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;

    try {
      const res = await api.toggleLike(post.id, user.uid);
      setIsLiked(res.liked);
      setLikesCount(prev => res.liked ? prev + 1 : prev - 1);
    } catch (error) {
      console.error("Like error:", error);
    }
  };

  const handleRepost = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    try {
      const res = await api.toggleRepost(post.id, user.uid);
      setIsReposted(res.reposted);
      setRepostsCount(prev => res.reposted ? prev + 1 : prev - 1);
    } catch (error) {
      console.error("Repost error:", error);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newComment.trim() || isSubmittingComment) return;

    setIsSubmittingComment(true);
    try {
      const comment = await api.createComment(post.id, user.id, newComment);
      setComments(prev => [...prev, comment]);
      setNewComment('');
    } catch (error) {
      console.error("Comment error:", error);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleDelete = async () => {
    if (!user || isDeleting) return;
    const canDelete = user.uid === post.authorId || profile?.role === 'admin';
    if (!canDelete) return;

    setIsDeleting(true);
    try {
      await api.deletePost(post.id, user.id);
      setIsDeleted(true);
    } catch (error) {
      console.error("Delete error:", error);
      alert("Ошибка при удалении поста.");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isDeleted) return null;

  const getSafeDate = (dateStr: any) => {
    if (!dateStr) return new Date();
    try {
      let dateString = String(dateStr);
      // Ensure ISO format and UTC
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

  const formattedDate = post.createdAt 
    ? formatDistanceToNow(getSafeDate(post.createdAt), { addSuffix: true, locale: ru }) 
    : 'только что';

  const renderContent = (text: string) => {
    return text.split(/(\s+)/).map((part, i) => {
      if (part.startsWith('#')) {
        const tag = part.replace(/[.,!?;:]+$/, '');
        return (
          <span 
            key={i} 
            onClick={(e) => {
              e.stopPropagation();
              onHashtagClick?.(tag.replace('#', ''));
            }}
            className="text-blue-500 hover:underline cursor-pointer"
          >
            {part}
          </span>
        );
      }
      return part;
    });
  };

  return (
    <div className="p-4 border-b border-gray-50 dark:border-zinc-900/30 hover:bg-gray-50/50 dark:hover:bg-zinc-900/20 transition-colors cursor-pointer flex space-x-3 group animate-in fade-in duration-500">
      <img src={post.authorAvatar} alt={post.authorName} className="w-12 h-12 rounded-full flex-shrink-0 bg-gray-200 dark:bg-zinc-800 object-cover aspect-square" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-1 truncate font-medium">
            <span 
              onClick={(e) => { e.stopPropagation(); onProfileClick?.(post.authorId); }}
              className="font-bold hover:underline dark:text-white cursor-pointer"
            >
              {post.authorName}
            </span>
            {post.authorVerified && (
              <span className="text-[#FFD700] font-black text-xs drop-shadow-[0_0_2px_rgba(255,215,0,0.5)] select-none antialiased" title="Золотая 42">
                42
              </span>
            )}
            <span 
              onClick={(e) => { e.stopPropagation(); onProfileClick?.(post.authorId); }}
              className="text-gray-500 truncate cursor-pointer hover:underline"
            >
              @{post.authorHandle}
            </span>
            <span className="text-gray-500">·</span>
            <span className="text-gray-500 text-sm">{formattedDate}</span>
          </div>
          <div className="relative">
            <button 
              onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}
              className="text-gray-400 hover:text-black dark:hover:text-white p-2 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-full transition-colors flex-shrink-0"
            >
              <MoreHorizontal size={18} />
            </button>
            {showMenu && user && (user.uid === post.authorId || profile?.role === 'admin') && (
              <>
                <div 
                  className="fixed inset-0 z-10" 
                  onClick={(e) => { e.stopPropagation(); setShowMenu(false); }}
                />
                <div className="absolute right-0 top-full mt-1 z-20">
                  <div className="bg-white dark:bg-zinc-900 shadow-2xl rounded-2xl border border-gray-100 dark:border-zinc-800 py-1 w-48 overflow-hidden animate-in zoom-in-95 duration-100 origin-top-right">
                    <button 
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        setShowMenu(false);
                        handleDelete(); 
                      }}
                      disabled={isDeleting}
                      className="w-full text-left px-4 py-3 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors flex items-center space-x-2 font-bold disabled:opacity-50"
                    >
                      <span>{isDeleting ? 'Удаляем...' : 'Удалить'}</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
        
        <p className="mt-1 text-[15px] leading-normal whitespace-pre-wrap break-words text-gray-800 dark:text-zinc-200">
          {renderContent(post.content)}
        </p>

        {post.media && (
          <div className="mt-3 rounded-2xl overflow-hidden border border-gray-50 dark:border-zinc-900/50">
            <img src={post.media} alt="Media content" className="w-full max-h-[500px] object-cover" />
          </div>
        )}
        
        <div className="flex justify-between mt-3 max-w-md text-gray-500">
          <button 
            onClick={(e) => { e.stopPropagation(); setShowComments(!showComments); }}
            className={`flex items-center space-x-2 group/icon transition-colors ${showComments ? 'text-blue-500' : 'hover:text-blue-500'}`}
          >
            <div className={`p-2 transition-colors ${showComments ? 'bg-blue-50 dark:bg-blue-900/10 rounded-full' : 'group-hover/icon:bg-blue-50 dark:group-hover/icon:bg-blue-900/10 rounded-full'}`}>
              <MessageCircle size={18} fill={showComments ? "currentColor" : "none"} />
            </div>
            <span className="text-xs">{post.commentsCount + comments.length}</span>
          </button>
          
          <button 
            onClick={handleRepost}
            className={`flex items-center space-x-2 group/icon transition-colors ${isReposted ? 'text-green-500' : 'hover:text-green-500'}`}
          >
            <div className={`p-2 transition-colors ${isReposted ? 'bg-green-50 dark:bg-green-900/10 rounded-full' : 'group-hover/icon:bg-green-50 dark:group-hover/icon:bg-green-900/10 rounded-full'}`}>
              <Repeat2 size={18} />
            </div>
            <span className="text-xs">{repostsCount}</span>
          </button>
          
          <button 
            onClick={handleLike}
            className={`flex items-center space-x-2 group/icon transition-colors ${isLiked ? 'text-red-500' : 'hover:text-red-500'}`}
          >
            <div className={`p-2 transition-colors ${isLiked ? 'bg-red-50 dark:bg-red-900/10 rounded-full' : 'group-hover/icon:bg-red-50 dark:group-hover/icon:bg-red-900/10 rounded-full'}`}>
              <Heart size={18} fill={isLiked ? "currentColor" : "none"} />
            </div>
            <span className="text-xs">{likesCount}</span>
          </button>
          
          <button 
            onClick={(e) => {
              e.stopPropagation();
              navigator.clipboard.writeText(`${window.location.origin}/post/${post.id}`);
              alert('Ссылка скопирована!');
            }}
            className="flex items-center space-x-2 group/icon hover:text-blue-500 transition-colors"
          >
            <div className="p-2 group-hover/icon:bg-blue-50 dark:group-hover/icon:bg-blue-900/10 rounded-full transition-colors">
              <Share size={18} />
            </div>
          </button>
        </div>

        {showComments && (
          <div className="mt-4 space-y-4 animate-in slide-in-from-top-2 duration-200">
            {user && (
              <form onSubmit={handleAddComment} onClick={(e) => e.stopPropagation()} className="flex items-center space-x-2">
                <img src={profile?.avatar} className="w-8 h-8 rounded-full object-cover" alt="" />
                <input 
                  type="text" 
                  placeholder="Твой коммент..." 
                  className="flex-1 bg-gray-100 dark:bg-zinc-800 rounded-full py-1.5 px-4 text-sm focus:outline-none focus:ring-1 ring-blue-500 dark:text-white"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                />
                <button 
                  type="submit"
                  disabled={!newComment.trim() || isSubmittingComment}
                  className="bg-blue-500 text-white px-4 py-1.5 rounded-full text-xs font-bold disabled:opacity-50"
                >
                  Отправить
                </button>
              </form>
            )}
            <div className="space-y-4 pt-2">
              {comments.map(c => (
                <div key={c.id} className="flex space-x-3 text-sm">
                  <img src={c.authorAvatar} className="w-8 h-8 rounded-full object-cover flex-shrink-0" alt="" />
                  <div className="bg-gray-50 dark:bg-zinc-900/50 p-3 rounded-2xl flex-1">
                    <div className="flex items-center space-x-1 mb-1">
                      <span className="font-bold dark:text-white">{c.authorName}</span>
                      <span className="text-gray-500 text-xs">@{c.authorHandle}</span>
                    </div>
                    <p className="text-gray-800 dark:text-zinc-300">{c.content}</p>
                  </div>
                </div>
              ))}
              {comments.length === 0 && !isSubmittingComment && (
                <p className="text-center text-xs text-gray-500 py-2">Здесь пока тихо...</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
