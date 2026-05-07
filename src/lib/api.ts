export async function apiFetch(path: string, options: RequestInit = {}) {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const res = await fetch(path, {
      ...options,
      headers,
    });
    
    if (!res.ok) {
      const text = await res.text();
      let errorData;
      try {
        errorData = JSON.parse(text);
      } catch (e) {
        // Handle HTML or non-JSON errors
        if (text.toLowerCase().includes('<html')) {
          throw new Error(`Server returned HTML error (${res.status}). Possible server crash or block. Try again in a moment.`);
        }
        errorData = { error: text };
      }
      const error = new Error(errorData.error || errorData.message || text || 'API Error');
      (error as any).status = res.status;
      throw error;
    }
    return res.json();
  } catch (err) {
    if (err instanceof TypeError && err.message === 'Failed to fetch') {
      console.error(`Network error or CORS failure fetching ${path}. Check server status and cross-origin settings.`);
    }
    throw err;
  }
}

export const api = {
  login: (email: string, password: string) => 
    apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
    
  register: (email: string, password: string, name: string, securityAnswer: string, botTrap: string) =>
    apiFetch('/api/auth/register', { method: 'POST', body: JSON.stringify({ email, password, name, securityAnswer, botTrap }) }),
  
  getUser: (id: string) => 
    apiFetch(`/api/users/${id}`),
    
  updateUser: (id: string, data: any) => 
    apiFetch(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    
  getPosts: (params: { userId?: string; hashtag?: string } = {}) => {
    const filteredParams = Object.fromEntries(
      Object.entries(params).filter(([_, v]) => v != null && v !== 'undefined' && v !== '')
    );
    const search = new URLSearchParams(filteredParams as any).toString();
    return apiFetch(`/api/posts${search ? '?' + search : ''}`);
  },
  
  createPost: (data: any) => 
    apiFetch('/api/posts', { method: 'POST', body: JSON.stringify(data) }),

  deletePost: (id: string, userId: string) =>
    apiFetch(`/api/posts/${id}`, { method: 'DELETE', body: JSON.stringify({ userId }) }),
  
  getAdminUsers: () => apiFetch('/api/admin/users'),

  adminUserAction: (userId: string, type: 'ban' | 'warn' | 'verify') =>
    apiFetch(`/api/admin/users/${userId}/action`, { method: 'POST', body: JSON.stringify({ type }) }),
    
  adminResetPassword: (userId: string, newPassword: string) =>
    apiFetch(`/api/admin/users/${userId}/reset-password`, { method: 'POST', body: JSON.stringify({ newPassword }) }),
    
  getLikeStatus: (postId: string, userId: string) => 
    apiFetch(`/api/posts/${postId}/likes/${userId}`),
    
  toggleLike: (postId: string, userId: string) => 
    apiFetch(`/api/posts/${postId}/likes`, { method: 'POST', body: JSON.stringify({ userId }) }),

  getRepostStatus: (postId: string, userId: string) =>
    apiFetch(`/api/posts/${postId}/reposts/${userId}`),
  
  toggleRepost: (postId: string, userId: string) =>
    apiFetch(`/api/posts/${postId}/reposts`, { method: 'POST', body: JSON.stringify({ userId }) }),
  
  getComments: (postId: string) =>
    apiFetch(`/api/posts/${postId}/comments`),
  
  createComment: (postId: string, userId: string, content: string) =>
    apiFetch(`/api/posts/${postId}/comments`, { method: 'POST', body: JSON.stringify({ authorId: userId, content }) }),
    
  getTrends: () => 
    apiFetch('/api/trends'),
    
  getUserStats: (userId: string) => 
    apiFetch(`/api/users/${userId}/stats`),
    
  getNotifications: (userId: string) =>
    apiFetch(`/api/notifications/${userId}`),
  
  markNotificationsRead: (userId: string) =>
    apiFetch('/api/notifications/read', { method: 'POST', body: JSON.stringify({ userId }) }),
  
  toggleFollow: (followerId: string, followingId: string) =>
    apiFetch('/api/follows', { method: 'POST', body: JSON.stringify({ followerId, followingId }) }),
  
  getFollowStatus: (followerId: string, followingId: string) =>
    apiFetch(`/api/following/${followerId}/${followingId}`),
    
  search: (query: string) =>
    apiFetch(`/api/search?q=${encodeURIComponent(query)}`),

  getSystemStatus: () =>
    apiFetch('/api/system/status'),

  // Messaging
  getConversations: (userId: string) =>
    apiFetch(`/api/conversations?userId=${userId}`),

  createConversation: (members: string[], name?: string, isGroup: boolean = false) =>
    apiFetch('/api/conversations', { method: 'POST', body: JSON.stringify({ members, name, isGroup }) }),

  getMessages: (conversationId: string) =>
    apiFetch(`/api/conversations/${conversationId}/messages`),

  sendMessage: (conversationId: string, senderId: string, content: string) =>
    apiFetch(`/api/conversations/${conversationId}/messages`, { method: 'POST', body: JSON.stringify({ senderId, content }) }),

  updateConversation: (id: string, name: string) =>
    apiFetch(`/api/conversations/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) }),

  removeConversationMember: (id: string, userId: string) =>
    apiFetch(`/api/conversations/${id}/members/${userId}`, { method: 'DELETE' }),

  acceptConversation: (id: string, userId: string) =>
    apiFetch(`/api/conversations/${id}/accept`, { method: 'POST', body: JSON.stringify({ userId }) }),
};
