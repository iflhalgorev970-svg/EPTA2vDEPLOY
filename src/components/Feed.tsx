import { useEffect, useState } from 'react';
import { Post } from '../types';
import PostCard from './PostCard';
import Loader42 from './Loader42';
import { api } from '../lib/api';

interface FeedProps {
  userId?: string;
  hashtag?: string;
  onHashtagClick?: (tag: string) => void;
  onProfileClick?: (userId: string) => void;
  refreshTrigger?: number;
}

export default function Feed({ userId, hashtag, onHashtagClick, onProfileClick, refreshTrigger }: FeedProps) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPosts = async () => {
      try {
        setLoading(true);
        const data = await api.getPosts({ userId, hashtag });
        setPosts(data);
      } catch (error) {
        console.error("Feed error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPosts();
    
    const interval = setInterval(fetchPosts, 5000); 
    return () => clearInterval(interval);
  }, [userId, hashtag, refreshTrigger]);

  if (loading && posts.length === 0) {
    return <Loader42 />;
  }

  return (
    <div>
      {posts.length === 0 ? (
        <div className="p-10 text-center text-gray-500">
          {hashtag ? `Постов с хештегом #${hashtag} не найдено.` : "Здесь пока пусто. Будь первым, кто ептнет!"}
        </div>
      ) : (
        posts.map(post => (
          <PostCard 
            key={post.id} 
            post={post} 
            onHashtagClick={onHashtagClick} 
            onProfileClick={onProfileClick}
          />
        ))
      )}
    </div>
  );
}
