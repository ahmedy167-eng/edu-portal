import { useEffect, useState } from 'react';

export function Clock() {
  const [time, setTime] = useState<{ hour: number; minute: number; second: number }>({ hour: 0, minute: 0, second: 0 });
  const [date, setDate] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hour = now.getHours() % 12;
      const minute = now.getMinutes();
      const second = now.getSeconds();
      setTime({ hour, minute, second });
      setDate(now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }));
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Calculate rotation angles (in degrees)
  const secondDegrees = (time.second * 6) % 360;
  const minuteDegrees = ((time.minute * 6) + (time.second * 0.1)) % 360;
  const hourDegrees = ((time.hour * 30) + (time.minute * 0.5)) % 360;

  return (
    <div className="flex flex-col items-center gap-3 px-6 py-4 rounded-lg bg-gradient-to-br from-blue-500/20 to-blue-500/5 border border-blue-500/20">
      {/* Analog Clock */}
      <svg width="80" height="80" viewBox="0 0 80 80" className="drop-shadow-lg">
        {/* Clock face */}
        <circle cx="40" cy="40" r="38" fill="white" className="dark:fill-slate-900" stroke="rgb(37, 99, 235)" strokeWidth="4" />
        
        {/* Hour markers */}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((hour) => {
          const angle = (hour * 30) * (Math.PI / 180);
          const x1 = 40 + 32 * Math.sin(angle);
          const y1 = 40 - 32 * Math.cos(angle);
          const x2 = 40 + 36 * Math.sin(angle);
          const y2 = 40 - 36 * Math.cos(angle);
          return (
            <line
              key={hour}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="rgb(37, 99, 235)"
              strokeWidth="1.5"
            />
          );
        })}
        
        {/* Hour hand */}
        <line
          x1="40"
          y1="40"
          x2="40"
          y2="16"
          stroke="rgb(37, 99, 235)"
          strokeWidth="2.5"
          strokeLinecap="round"
          style={{
            transform: `rotate(${hourDegrees}deg)`,
            transformOrigin: '40px 40px',
            transition: 'transform 0.5s cubic-bezier(0.4, 0.0, 0.2, 1)',
          }}
        />
        
        {/* Minute hand */}
        <line
          x1="40"
          y1="40"
          x2="40"
          y2="12"
          stroke="rgb(59, 130, 246)"
          strokeWidth="2"
          strokeLinecap="round"
          style={{
            transform: `rotate(${minuteDegrees}deg)`,
            transformOrigin: '40px 40px',
            transition: 'transform 0.5s cubic-bezier(0.4, 0.0, 0.2, 1)',
          }}
        />
        
        {/* Second hand */}
        <line
          x1="40"
          y1="40"
          x2="40"
          y2="10"
          stroke="rgb(239, 68, 68)"
          strokeWidth="1"
          strokeLinecap="round"
          style={{
            transform: `rotate(${secondDegrees}deg)`,
            transformOrigin: '40px 40px',
            transition: 'transform 0.1s linear',
          }}
        />
        
        {/* Center dot */}
        <circle cx="40" cy="40" r="2.5" fill="rgb(37, 99, 235)" />
      </svg>

      {/* Date */}
      <p className="text-xs text-muted-foreground text-center">{date}</p>
    </div>
  );
}
