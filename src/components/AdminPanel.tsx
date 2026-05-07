import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { UserProfile } from '../types';
import { Shield, Ban, AlertTriangle, CheckCircle, ArrowLeft, KeySquare } from 'lucide-react';

export default function AdminPanel({ onBack }: { onBack: () => void }) {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [newPass, setNewPass] = useState("");

  const fetchUsers = async () => {
    try {
      const data = await api.getAdminUsers();
      setUsers(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleAction = async (userId: string, type: 'ban' | 'warn' | 'verify') => {
    setActionLoading(true);
    try {
      await api.adminUserAction(userId, type);
      await fetchUsers();
    } catch (e) {
      alert("Ошибка действия епта");
    } finally {
      setActionLoading(false);
    }
  };

  const handleResetPassword = async (userId: string) => {
    if (!newPass || newPass.length < 4) {
      alert("Пароль слишком короткий, епта! Минимум 4 символа.");
      return;
    }

    setActionLoading(true);
    try {
      await api.adminResetPassword(userId, newPass);
      alert("Пароль успешно изменен!");
      setResettingId(null);
      setNewPass("");
      fetchUsers();
    } catch (e: any) {
      alert(`Ошибка: ${e.message || "Не удалось сбросить пароль"}`);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="flex-1 dark:bg-zinc-950 min-h-screen">
      <header className="sticky top-0 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md z-10 p-4 border-b border-gray-50 dark:border-zinc-900/20 flex items-center space-x-4">
        <button onClick={onBack} className="p-2 hover:bg-gray-100 dark:hover:bg-zinc-900 rounded-full transition-colors dark:text-white">
          <ArrowLeft size={20} />
        </button>
        <h2 className="text-xl font-bold dark:text-white flex items-center space-x-2">
          <Shield className="text-red-500" size={24} />
          <span>Админка Епты</span>
        </h2>
      </header>

      <div className="p-4">
        {loading ? (
          <div className="text-center py-10 dark:text-white">Загружаем грешников...</div>
        ) : (
          <div className="space-y-4">
            {users.map(u => (
              <div key={u.id} className="p-4 bg-gray-50 dark:bg-zinc-900/40 rounded-2xl border border-gray-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 group transition-all">
                <div className="flex items-center space-x-3 overflow-hidden">
                  <img src={u.avatar} className="w-10 h-10 md:w-12 md:h-12 rounded-full object-cover shrink-0" alt="" />
                  <div className="min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold dark:text-white truncate">{u.name}</span>
                      {u.isVerified === 1 && (
                        <span className="text-[#FFD700] font-black text-[10px] drop-shadow-[0_0_1px_rgba(255,215,0,0.5)] shrink-0">42</span>
                      )}
                      {u.isBanned === 1 && <Ban size={14} className="text-red-500 shrink-0" />}
                    </div>
                    <div className="text-xs md:text-sm text-gray-500 truncate">@{u.handle} · {u.email}</div>
                    <div className="text-[10px] md:text-xs text-orange-500 mt-1 font-bold">Предупреждений: {u.warnings}</div>
                  </div>
                </div>

                <div className="flex items-center space-x-2 w-full sm:w-auto justify-end border-t sm:border-t-0 pt-3 sm:pt-0 border-gray-100 dark:border-zinc-800">
                  {resettingId === u.id ? (
                    <div className="flex items-center space-x-2 bg-white dark:bg-zinc-800 p-1 rounded-lg border border-violet-200 dark:border-violet-900/30">
                      <input 
                        type="text" 
                        value={newPass}
                        onChange={(e) => setNewPass(e.target.value)}
                        placeholder="Новый пароль"
                        className="bg-transparent text-sm px-2 py-1 outline-none dark:text-white w-24"
                        autoFocus
                      />
                      <button 
                        onClick={() => handleResetPassword(u.id)}
                        disabled={actionLoading}
                        className="bg-violet-500 text-white text-xs px-2 py-1 rounded disabled:opacity-50"
                      >
                        {actionLoading ? '...' : 'ОК'}
                      </button>
                      <button 
                        onClick={() => { setResettingId(null); setNewPass(""); }}
                        className="text-gray-400 text-xs px-2 py-1"
                      >
                        Х
                      </button>
                    </div>
                  ) : (
                    <>
                      <button 
                        onClick={() => handleAction(u.id, 'verify')}
                        disabled={actionLoading}
                        className={`p-2 rounded-full transition-colors ${u.isVerified ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/20' : 'hover:bg-blue-100 dark:hover:bg-blue-900/20 text-blue-500'} disabled:opacity-50`}
                        title="Выдать галочку"
                      >
                        <CheckCircle size={20} />
                      </button>
                      <button 
                        onClick={() => { setResettingId(u.id); setNewPass(""); }}
                        className="p-2 hover:bg-violet-100 dark:hover:bg-violet-900/30 text-violet-500 rounded-full transition-colors"
                        title="Сбросить пароль"
                      >
                        <KeySquare size={20} />
                      </button>
                      <button 
                        onClick={() => handleAction(u.id, 'warn')}
                        disabled={actionLoading}
                        className="p-2 hover:bg-orange-100 dark:hover:bg-orange-900/20 text-orange-500 rounded-full transition-colors disabled:opacity-50"
                        title="Выдать пред"
                      >
                        <AlertTriangle size={20} />
                      </button>
                      <button 
                        onClick={() => handleAction(u.id, 'ban')}
                        disabled={actionLoading}
                        className={`p-2 rounded-full transition-colors ${u.isBanned ? 'bg-red-500 text-white shadow-lg shadow-red-500/20' : 'hover:bg-red-100 dark:hover:bg-red-900/20 text-red-500'} disabled:opacity-50`}
                        title="Забанить/Разбанить"
                      >
                        <Ban size={20} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
