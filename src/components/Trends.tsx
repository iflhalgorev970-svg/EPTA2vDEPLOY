import { useEffect, useState } from 'react';
import { api } from '../lib/api';

interface Trend {
  tag: string;
  count: number;
}

interface TrendsProps {
  onTrendClick?: (tag: string) => void;
}

export default function Trends({ onTrendClick }: TrendsProps) {
  const [trends, setTrends] = useState<Trend[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTrends = async () => {
      try {
        const data = await api.getTrends();
        setTrends(data);
      } catch (error) {
        console.error("Trends error:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchTrends();
    const interval = setInterval(fetchTrends, 60000);
    return () => clearInterval(interval);
  }, []);

  if (loading && trends.length === 0) return <div className="text-sm text-gray-500 animate-pulse">Загрузка трендов...</div>;

  return (
    <div className="space-y-4">
      {trends.length === 0 ? (
        <div className="text-gray-500 text-sm">Трендов пока нет. Используй хештеги в постах!</div>
      ) : (
        trends.map(trend => (
          <div key={trend.tag} onClick={() => onTrendClick?.(trend.tag)} className="group cursor-pointer">
            <p className="text-gray-500 text-xs">Тренды · В России</p>
            <p className="font-bold group-hover:underline dark:text-white">#{trend.tag}</p>
            <p className="text-gray-500 text-xs">{trend.count} постов</p>
          </div>
        ))
      )}
    </div>
  );
}
