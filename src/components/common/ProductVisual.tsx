import { useState } from 'react';
import {
  Cpu,
  Droplets,
  HeartPulse,
  Lightbulb,
  PhoneCall,
  Router,
  ShieldCheck,
  Speaker,
  Thermometer,
  Wrench,
  Zap,
} from 'lucide-react';

interface ProductVisualProps {
  imageUrl?: string;
  name: string;
  category: string;
  className?: string;
}

function getCategoryIcon(category: string) {
  switch (category) {
    case 'Lighting':
      return Lightbulb;
    case 'Security':
      return ShieldCheck;
    case 'Intercom':
      return PhoneCall;
    case 'Elderly Care':
      return HeartPulse;
    case 'Climate':
      return Thermometer;
    case 'Energy':
      return Zap;
    case 'Water':
      return Droplets;
    case 'Entertainment':
      return Speaker;
    case 'Networking':
      return Router;
    case 'Services':
      return Wrench;
    default:
      return Cpu;
  }
}

export function ProductVisual({
  imageUrl,
  name,
  category,
  className = 'w-full h-44',
}: ProductVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const Icon = getCategoryIcon(category);

  if (imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200/80 flex flex-col items-center justify-center p-4 text-center ${className}`}
    >
      <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 mb-2">
        <Icon className="w-5 h-5" />
      </div>
      <span className="text-xs font-medium text-slate-500 max-w-[180px] truncate">{category}</span>
    </div>
  );
}
