import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../lib/api';
import { Search, Send, Users, Plus, ArrowLeft, MoreVertical } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';
import { motion, AnimatePresence } from 'motion/react';

interface Member {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  status: 'pending' | 'accepted';
}

interface Conversation {
  id: string;
  name: string | null;
  isGroup: number; // Stored as 0 or 1 in SQLite
  createdBy: string | null;
  members: Member[];
  lastMessage: string | null;
  lastMessageTime: string | null;
}

interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
  senderName: string;
  senderHandle: string;
  senderAvatar: string;
}

interface MessagesViewProps {
  initialConversationId?: string;
  initialPartnerId?: string;
  onMenuOpen?: () => void;
}

export const MessagesView: React.FC<MessagesViewProps> = ({ initialConversationId, initialPartnerId, onMenuOpen }) => {
  const { user, profile } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<any[]>([]);
  const [groupName, setGroupName] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingGroupName, setEditingGroupName] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      loadConversations().then((convs) => {
        if (!convs || !Array.isArray(convs)) return;
        if (initialConversationId) {
          const found = convs.find((c: any) => c.id === initialConversationId);
          if (found) setActiveConv(found);
        } else if (initialPartnerId) {
          handleInitialPartner(initialPartnerId, convs);
        }
      });
    }
  }, [user, initialConversationId, initialPartnerId]);

  const handleInitialPartner = async (partnerId: string, currentConvs: Conversation[]) => {
    if (!user || !currentConvs || !Array.isArray(currentConvs)) return;
    // Check if we already have a 1-on-1 chat
    const existing = currentConvs.find(c => c.isGroup === 0 && c.members && Array.isArray(c.members) && c.members.some(m => m.id === partnerId));
    if (existing) {
      setActiveConv(existing);
    } else {
      // Create a new one
      try {
        const newConv = await api.createConversation([user.id, partnerId], undefined, false);
        await loadConversations();
        setActiveConv(newConv);
      } catch (e) {
        console.error("Failed to auto-create conversation:", e);
      }
    }
  };

  const loadConversations = async () => {
    if (!user) return [];
    try {
      const data = await api.getConversations(user.id);
      setConversations(data);
      return data;
    } catch (e) {
      console.error("Load conversations error:", e);
      return [];
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeConv) {
      loadMessages(activeConv.id);
      const interval = setInterval(() => loadMessages(activeConv.id), 3000);
      return () => clearInterval(interval);
    }
  }, [activeConv]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadMessages = async (convId: string) => {
    try {
      const data = await api.getMessages(convId);
      setMessages(data);
    } catch (e) {
      console.error("Load messages error:", e);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeConv || !user) return;

    // Check if direct chat is accepted
    if (activeConv.isGroup === 0) {
      const pending = activeConv.members.some(m => m.status === 'pending');
      if (pending) {
        alert('Подожди пока чел примет заявку, епта!');
        return;
      }
    }

    try {
      const msg = await api.sendMessage(activeConv.id, user.id, newMessage.trim());
      setMessages(prev => [...prev, msg]);
      setNewMessage('');
      loadConversations(); // Update last message in list
    } catch (e: any) {
      alert(e.message || "Ошибка отправки");
      console.error("Send error:", e);
    }
  };

  const searchUsers = async (q: string) => {
    setSearchQuery(q);
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    try {
      const data = await api.search(q);
      setSearchResults(data.users.filter((u: any) => u.id !== user?.id));
    } catch (e) {
      console.error("Search error:", e);
    }
  };

  const toggleMemberSelection = (u: any) => {
    if (selectedMembers.find(m => m.id === u.id)) {
      setSelectedMembers(prev => prev.filter(m => m.id !== u.id));
    } else {
      setSelectedMembers(prev => [...prev, u]);
    }
  };

  const startConversation = async () => {
    if (!user || selectedMembers.length === 0) return;

    const memberIds = [user.id, ...selectedMembers.map(m => m.id)];
    const isGroup = selectedMembers.length > 1 || groupName !== '';
    
    try {
      const conv = await api.createConversation(memberIds, groupName || null, isGroup);
      await loadConversations();
      setActiveConv(conv);
      setIsCreating(false);
      setSelectedMembers([]);
      setGroupName('');
      setSearchQuery('');
    } catch (e) {
      console.error("Start chat error:", e);
    }
  };

  const getOtherMember = (conv: Conversation) => {
    if (!conv.members || !Array.isArray(conv.members)) return undefined;
    return conv.members.find(m => m.id !== user?.id);
  };

  const getChatName = (conv: Conversation) => {
    if (conv.isGroup === 1) return conv.name || "Групповой чат";
    const other = getOtherMember(conv);
    if (!other) return "Разговор";
    return other.name && other.name !== '0' ? other.name : `@${other.handle}`;
  };

  const getChatAvatar = (conv: Conversation) => {
    if (conv.isGroup === 1) return `https://api.dicebear.com/7.x/identicon/svg?seed=${conv.id}`;
    const other = getOtherMember(conv);
    return other?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${conv.id}`;
  };

  const handleUpdateGroupName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !editingGroupName.trim()) return;
    try {
      await api.updateConversation(activeConv.id, editingGroupName.trim());
      setActiveConv(prev => prev ? { ...prev, name: editingGroupName.trim() } : null);
      loadConversations();
      setIsSettingsOpen(false);
    } catch (e) {
      console.error("Update group name error:", e);
    }
  };

  const handleAcceptRequest = async () => {
    if (!activeConv || !user) return;
    try {
      await api.acceptConversation(activeConv.id, user.id);
      // Update local state
      setActiveConv(prev => {
        if (!prev) return null;
        return {
          ...prev,
          members: prev.members.map(m => m.id === user.id ? { ...m, status: 'accepted' as const } : m)
        };
      });
      loadConversations();
    } catch (e) {
      console.error("Accept error:", e);
    }
  };

  const handleRemoveMember = async (targetUserId: string) => {
    if (!activeConv || !profile) {
      alert("Ошибка: нет данных чата или профиля");
      return;
    }
    
    if (!window.confirm("Выгнать этого типа из группы?")) return;

    try {
      console.log(`[DEBUG] Removing member ${targetUserId} from conv ${activeConv.id}`);
      await api.removeConversationMember(activeConv.id, targetUserId);
      
      // Update local state immediately
      setActiveConv(prev => {
        if (!prev) return null;
        console.log("[DEBUG] Updating local state, removing member:", targetUserId);
        return {
          ...prev,
          members: prev.members.filter(m => m.id !== targetUserId)
        };
      });
      
      // Refresh conversation list to be sure
      await loadConversations();
      alert("Пользователь выгнан из группы");
    } catch (e: any) {
      alert("Не удалось выгнать: " + (e.message || "Ошибка сервера"));
      console.error("Remove member error:", e);
    }
  };

  const isGroupAdmin = activeConv?.createdBy === profile?.userId || profile?.role === 'admin';
  const isPendingForMe = activeConv?.isGroup === 0 && activeConv.members.find(m => m.id === user?.id)?.status === 'pending';
  const isPendingForOther = activeConv?.isGroup === 0 && activeConv.members.find(m => m.id !== user?.id)?.status === 'pending';

  if (loading) return <div className="p-10 text-center">Загрузка...</div>;

  return (
    <div className="flex h-[calc(100vh-64px)] md:h-screen overflow-hidden bg-white dark:bg-zinc-950 border-l border-r dark:border-zinc-900">
      {/* Conversations List */}
      <div className={`w-full md:w-80 border-r dark:border-zinc-900 flex flex-col bg-zinc-50 dark:bg-zinc-900/20 ${activeConv ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b dark:border-zinc-900 flex items-center justify-between bg-white dark:bg-transparent z-20">
          <div className="flex items-center space-x-3">
            <button 
              onClick={onMenuOpen}
              className="md:hidden w-8 h-8 rounded-full overflow-hidden border border-gray-200 dark:border-zinc-800"
            >
              <img src={profile?.avatar} alt="" className="w-full h-full object-cover" />
            </button>
            <h2 className="text-xl font-black dark:text-white uppercase tracking-tight">Сообщения</h2>
          </div>
          <button 
            onClick={() => setIsCreating(true)}
            className="p-2 hover:bg-gray-100 dark:hover:bg-zinc-900 rounded-full transition-colors dark:text-white"
          >
            <Plus size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="p-10 text-center text-gray-500 text-sm">
              Нет чатов. Начните общаться!
            </div>
          ) : (
            conversations.map(conv => (
              <button
                key={conv.id}
                onClick={() => setActiveConv(conv)}
                className={`w-full p-4 flex items-center space-x-3 hover:bg-gray-50 dark:hover:bg-zinc-900/50 transition-colors border-b dark:border-zinc-900/50 ${activeConv?.id === conv.id ? 'bg-gray-100 dark:bg-zinc-900' : ''}`}
              >
                <img src={getChatAvatar(conv)} alt="" className="w-12 h-12 rounded-full border dark:border-zinc-800" />
                <div className="flex-1 text-left min-w-0">
                  <div className="flex justify-between items-center">
                    <span className="font-bold dark:text-white truncate">{getChatName(conv)}</span>
                    {conv.lastMessageTime && (
                      <span className="text-[10px] text-gray-400">
                        {formatDistanceToNow(new Date(conv.lastMessageTime), { locale: ru })}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 truncate">{conv.lastMessage || 'Нет сообщений'}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className={`flex-1 flex flex-col relative ${!activeConv ? 'hidden md:flex items-center justify-center' : 'flex'}`}>
        {activeConv ? (
          <>
            {/* Header */}
            <div className="p-4 border-b dark:border-zinc-900 flex items-center justify-between bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md sticky top-0 z-10">
              <div className="flex items-center space-x-3">
                <button 
                  onClick={() => setActiveConv(null)}
                  className="md:hidden p-2 -ml-2 dark:text-white"
                >
                  <ArrowLeft size={20} />
                </button>
                <img src={getChatAvatar(activeConv)} alt="" className="w-10 h-10 rounded-full border dark:border-zinc-800" />
                <div>
                  <h3 className="font-bold dark:text-white leading-tight">{getChatName(activeConv)}</h3>
                  {activeConv.isGroup === 1 && activeConv.members && (
                    <p className="text-[10px] text-gray-500">{activeConv.members.length} участников</p>
                  )}
                </div>
              </div>
              <button 
                onClick={() => {
                  if (activeConv.isGroup === 1) {
                    setEditingGroupName(activeConv.name || '');
                    setIsSettingsOpen(true);
                  }
                }}
                className="p-2 hover:bg-gray-100 dark:hover:bg-zinc-900 rounded-full dark:text-white"
              >
                <MoreVertical size={20} />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white dark:bg-zinc-950">
              {isPendingForMe && (
                <div className="flex flex-col items-center justify-center p-8 bg-zinc-50 dark:bg-zinc-900 rounded-[32px] border dark:border-zinc-800 text-center">
                  <h4 className="text-lg font-black dark:text-white uppercase tracking-tight mb-2">Новая заявка на чат</h4>
                  <p className="text-xs text-gray-500 mb-6 max-w-[200px]">Этот чел хочет потереть с тобой. Принимаешь?</p>
                  <div className="flex space-x-2 w-full">
                    <button 
                      onClick={handleAcceptRequest}
                      className="flex-1 py-3 bg-black dark:bg-white text-white dark:text-black rounded-full font-bold text-sm"
                    >
                      Принять
                    </button>
                    <button 
                      onClick={() => setActiveConv(null)}
                      className="flex-1 py-3 border dark:border-zinc-800 dark:text-white rounded-full font-bold text-sm"
                    >
                      Игнорить
                    </button>
                  </div>
                </div>
              )}

              {isPendingForOther && (
                <div className="p-4 bg-zinc-50 dark:bg-zinc-900 rounded-2xl text-center text-xs text-gray-400 font-medium">
                  Ожидание принятия заявки собеседником...
                </div>
              )}

              {messages.map((msg, idx) => {
                const isMine = msg.senderId === user?.id;
                const prevMsg = idx > 0 ? messages[idx-1] : null;
                const showAvatar = !isMine && (!prevMsg || prevMsg.senderId !== msg.senderId);

                return (
                  <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'} items-end space-x-2`}>
                    {!isMine && (
                      <div className="w-8">
                        {showAvatar && (
                          <img src={msg.senderAvatar} alt="" className="w-8 h-8 rounded-full border dark:border-zinc-800" />
                        )}
                      </div>
                    )}
                    <div className={`max-w-[75%] px-4 py-2 rounded-2xl text-sm ${
                      isMine 
                        ? 'bg-zinc-800 dark:bg-zinc-100 text-white dark:text-zinc-950 rounded-br-none shadow-sm' 
                        : 'bg-zinc-100 dark:bg-zinc-800/60 dark:text-zinc-100 rounded-bl-none'
                    }`}>
                      {activeConv.isGroup === 1 && !isMine && showAvatar && (
                        <div className="text-[10px] font-bold mb-1 text-zinc-500 dark:text-zinc-400 uppercase tracking-tighter">
                          {msg.senderName && msg.senderName !== '0' ? msg.senderName : `@${msg.senderHandle}`}
                        </div>
                      )}
                      <div className="leading-relaxed">{msg.content}</div>
                      <div className={`text-[9px] mt-1 opacity-60 ${isMine ? 'text-right' : 'text-left'}`}>
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <form onSubmit={handleSendMessage} className={`p-4 border-t dark:border-zinc-900 bg-white dark:bg-zinc-950 ${(isPendingForMe || isPendingForOther) ? 'opacity-30 pointer-events-none' : ''}`}>
              <div className="flex items-center space-x-2 bg-gray-100 dark:bg-zinc-900 rounded-full px-4 py-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Написать сообщение..."
                  className="flex-1 bg-transparent border-none focus:ring-0 outline-none p-1 dark:text-white"
                />
                <button 
                  type="submit"
                  disabled={!newMessage.trim()}
                  className="text-black dark:text-white disabled:opacity-30 p-1"
                >
                  <Send size={20} />
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="text-center p-10 max-w-sm">
            <div className="w-16 h-16 bg-gray-100 dark:bg-zinc-900 rounded-full flex items-center justify-center mx-auto mb-4">
              <Send size={32} className="text-gray-400" />
            </div>
            <h3 className="text-2xl font-black dark:text-white mb-2 uppercase tracking-tight">Ваши сообщения</h3>
            <p className="text-gray-500 text-sm">Выберите чат из списка или начните новый разговор епта.</p>
            <button 
              onClick={() => setIsCreating(true)}
              className="mt-6 px-6 py-2 bg-black dark:bg-white text-white dark:text-black rounded-full font-bold shadow-lg"
            >
              Написать сообщение
            </button>
          </div>
        )}
      </div>

      {/* New Conversation Modal */}
      <AnimatePresence>
        {isCreating && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCreating(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-zinc-50 dark:bg-zinc-950 w-full max-w-md rounded-3xl overflow-hidden relative shadow-2xl border dark:border-zinc-800"
            >
              <div className="p-4 border-b dark:border-zinc-900 flex justify-between items-center">
                <h3 className="font-bold dark:text-white">Новое сообщение</h3>
                <button 
                  onClick={startConversation}
                  disabled={selectedMembers.length === 0}
                  className="px-4 py-1.5 bg-black dark:bg-white text-white dark:text-black rounded-full text-sm font-bold disabled:opacity-30"
                >
                  Далее
                </button>
              </div>

              <div className="p-4 border-b dark:border-zinc-900">
                <div className="flex items-center space-x-2 text-blue-500 mb-2 overflow-x-auto py-1">
                  <span className="text-gray-500 text-sm whitespace-nowrap">Кому:</span>
                  {selectedMembers.map(m => (
                    <span key={m.id} className="bg-blue-50 dark:bg-blue-900/30 px-3 py-1 rounded-full text-sm font-medium flex items-center space-x-1">
                      <span>{m.name}</span>
                      <button onClick={() => toggleMemberSelection(m)} className="p-0.5 hover:bg-blue-100 dark:hover:bg-blue-800 rounded-full">
                        <ArrowLeft size={12} className="rotate-45" />
                      </button>
                    </span>
                  ))}
                  <input 
                    type="text" 
                    value={searchQuery}
                    onChange={(e) => searchUsers(e.target.value)}
                    placeholder={selectedMembers.length === 0 ? "Поиск людей..." : ""}
                    className="flex-1 min-w-[120px] bg-transparent border-none outline-none focus:ring-0 dark:text-white text-sm"
                  />
                </div>
                {selectedMembers.length > 1 && (
                  <input 
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Название группы (необязательно)"
                    className="w-full mt-2 bg-gray-100 dark:bg-zinc-900 rounded-lg p-2 text-sm outline-none dark:text-white"
                  />
                )}
              </div>

              <div className="max-h-[300px] overflow-y-auto">
                {searchResults.length > 0 ? (
                  searchResults.map(u => (
                    <button
                      key={u.id}
                      onClick={() => toggleMemberSelection(u)}
                      className="w-full p-4 flex items-center space-x-3 hover:bg-gray-50 dark:hover:bg-zinc-900/50"
                    >
                      <img src={u.avatar} alt="" className="w-10 h-10 rounded-full" />
                      <div className="text-left">
                        <div className="font-bold dark:text-white">{u.name}</div>
                        <div className="text-xs text-gray-500">@{u.handle}</div>
                      </div>
                      <div className="flex-1 flex justify-end">
                        <div className={`w-5 h-5 rounded-full border ${selectedMembers.find(m => m.id === u.id) ? 'bg-blue-500 border-blue-500' : 'border-gray-300'}`} />
                      </div>
                    </button>
                  ))
                ) : searchQuery.length >= 2 ? (
                  <div className="p-10 text-center text-gray-500">Никого не найдено епта.</div>
                ) : (
                  <div className="p-10 text-center text-gray-500 text-sm italic">Ищите людей по имени или хэндлу</div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Group Settings Modal */}
      <AnimatePresence>
        {isSettingsOpen && activeConv && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSettingsOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-zinc-50 dark:bg-zinc-950 w-full max-w-sm rounded-3xl overflow-hidden relative shadow-2xl border dark:border-zinc-800"
            >
              <div className="p-4 border-b dark:border-zinc-900 flex justify-between items-center">
                <h3 className="font-bold dark:text-white">Настройки группы</h3>
                <button onClick={() => setIsSettingsOpen(false)} className="text-gray-500">
                  <ArrowLeft size={20} className="rotate-180" />
                </button>
              </div>

              <div className="p-4 space-y-4">
                {/* Rename Section */}
                {isGroupAdmin && (
                  <form onSubmit={handleUpdateGroupName} className="space-y-2">
                    <label className="text-xs font-bold text-gray-500 uppercase">Название группы</label>
                    <div className="flex space-x-2">
                      <input 
                        type="text"
                        value={editingGroupName}
                        onChange={(e) => setEditingGroupName(e.target.value)}
                        className="flex-1 bg-gray-100 dark:bg-zinc-900 rounded-lg p-2 text-sm outline-none dark:text-white"
                      />
                      <button className="px-4 py-1.5 bg-black dark:bg-white text-white dark:text-black rounded-lg text-xs font-bold">
                        Ок
                      </button>
                    </div>
                  </form>
                )}

                {/* Members List */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500 uppercase">Участники ({activeConv.members.length})</label>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto">
                    {activeConv.members.map(member => (
                      <div key={member.id} className="flex items-center justify-between p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-zinc-900">
                        <div className="flex items-center space-x-3">
                          <img src={member.avatar} alt="" className="w-8 h-8 rounded-full" />
                          <div className="text-xs">
                            <div className="font-bold dark:text-white">{member.name}</div>
                            <div className="text-gray-500">@{member.handle}</div>
                          </div>
                        </div>
                        {isGroupAdmin && member.id !== profile?.userId && (
                          <button 
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleRemoveMember(member.id);
                            }}
                            className="text-red-500 text-[10px] font-bold uppercase hover:underline p-1 cursor-pointer"
                          >
                            Выгнать
                          </button>
                        )}
                        {activeConv.createdBy === member.id && (
                          <span className="text-[10px] bg-zinc-200 dark:bg-zinc-800 px-2 py-0.5 rounded text-gray-500">Создатель</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
