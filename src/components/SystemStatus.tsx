import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Activity, Server, Clock, Zap, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';

interface StatusData {
  uptime: number;
  load: string;
  ping: number;
  workLevel: string;
  status: string;
  lastRestart: string;
  requestsPerMinute: number;
}

export default function SystemStatus() {
  const [data, setData] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await api.getSystemStatus();
        setData(res);
      } catch (e) {
        console.error("Status fetch fail", e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, []);

  const formatUptime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h}h ${m}m ${s}s`;
  };

  if (loading) return (
    <div className="flex h-screen items-center justify-center">
      <div className="animate-pulse flex flex-col items-center">
        <Activity className="w-12 h-12 text-black dark:text-white mb-4" />
        <span className="font-mono text-sm tracking-widest uppercase opacity-50">Checking Core Systems...</span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white dark:bg-black font-sans text-black dark:text-white p-4 md:p-8">
      <header className="mb-12">
        <h1 className="text-4xl md:text-6xl font-black uppercase tracking-tighter mb-2">Статус ЕПТЫ</h1>
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse" />
          <span className="font-mono text-sm uppercase opacity-50 tracking-widest">All Systems Operational</span>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatusCard 
          icon={<Server className="w-5 h-5"/>} 
          label="Work Level" 
          value={`${data?.workLevel}%`} 
          subtext="Оценка работоспособности"
          trend={data ? Number(data.workLevel) > 99 ? 'Perfect' : 'Good' : 'N/A'}
        />
        <StatusCard 
          icon={<Zap className="w-5 h-5"/>} 
          label="Ping" 
          value={`${data?.ping}ms`} 
          subtext="Отклик сервера"
        />
        <StatusCard 
          icon={<ShieldCheck className="w-5 h-5"/>} 
          label="Status" 
          value={data?.status || 'Active'} 
          subtext="Текущее состояние"
        />
        <StatusCard 
          icon={<Clock className="w-5 h-5"/>} 
          label="Uptime" 
          value={data ? formatUptime(data.uptime) : '0h'} 
          subtext="Время работы"
        />
      </div>

      <div className="border border-black/10 dark:border-white/10 rounded-3xl p-6 md:p-8 bg-gray-50/50 dark:bg-zinc-900/30 overflow-hidden relative">
        <h3 className="font-mono text-xs uppercase opacity-30 tracking-[0.3em] mb-8">Metrics / Network Flow</h3>
        
        <div className="space-y-6">
          <MetricLine label="Requests Per Minute" value={data?.requestsPerMinute || 0} max={100} />
          <MetricLine label="CPU Load" value={parseFloat(data?.load || '0') * 100} max={100} />
          <MetricLine label="Memory Usage" value={42} max={100} />
        </div>

        <div className="mt-12 flex flex-col md:flex-row md:items-center justify-between text-xs font-mono opacity-40 uppercase tracking-widest">
            <span>Last Restart: {data?.lastRestart ? new Date(data.lastRestart).toLocaleString() : 'N/A'}</span>
            <span className="mt-2 md:mt-0">Server Location: EU-WEST-42</span>
        </div>

        {/* Technical background decoration */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-black/5 dark:bg-white/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none" />
      </div>

      <div className="mt-8 text-center">
        <p className="text-[10px] font-mono opacity-20 uppercase tracking-[0.5em]">Powered by Antigravity Core 4.2.0</p>
      </div>
    </div>
  );
}

function StatusCard({ icon, label, value, subtext, trend }: { icon: React.ReactNode, label: string, value: string, subtext: string, trend?: string }) {
  return (
    <motion.div 
      whileHover={{ y: -4 }}
      className="p-6 bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/5 rounded-3xl shadow-sm"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="p-2 bg-black dark:bg-white text-white dark:text-black rounded-xl">
          {icon}
        </div>
        {trend && (
          <span className="text-[10px] font-mono bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 px-2 py-1 rounded-full uppercase tracking-widest">
            {trend}
          </span>
        )}
      </div>
      <h4 className="font-mono text-[10px] uppercase opacity-40 tracking-wider mb-1">{label}</h4>
      <div className="text-2xl font-black tracking-tight">{value}</div>
      <p className="text-[10px] opacity-30 mt-2">{subtext}</p>
    </motion.div>
  );
}

function MetricLine({ label, value, max }: { label: string, value: number, max: number }) {
  const percentage = Math.min((value / max) * 100, 100);
  return (
    <div>
      <div className="flex justify-between text-[11px] font-mono uppercase tracking-widest mb-2">
        <span className="opacity-50">{label}</span>
        <span className="font-black">{value.toFixed(0)}</span>
      </div>
      <div className="h-1 bg-black/5 dark:bg-white/5 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          className="h-full bg-black dark:bg-white"
        />
      </div>
    </div>
  );
}
