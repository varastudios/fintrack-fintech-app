import React from 'react';
import {
  Utensils,
  ShoppingBag,
  ShoppingCart,
  Train,
  Gamepad2,
  Receipt,
  Banknote,
  TrendingUp,
  HeartPulse,
  Laptop,
  Home,
  ShieldCheck,
  Plane,
} from 'lucide-react';

export function CategoryIcon({
  category,
  className = 'w-5 h-5',
}: {
  category: string;
  className?: string;
}) {
  switch (category) {
    case 'Dining':
    case 'utensils':
      return <Utensils className={className} />;
    case 'Shopping':
      return <ShoppingBag className={className} />;
    case 'Groceries':
      return <ShoppingCart className={className} />;
    case 'Transit':
    case 'train':
      return <Train className={className} />;
    case 'Fun':
    case 'gamepad':
      return <Gamepad2 className={className} />;
    case 'Bills':
      return <Receipt className={className} />;
    case 'Salary':
      return <Banknote className={className} />;
    case 'Invest':
    case 'trending':
      return <TrendingUp className={className} />;
    case 'Health & Well':
    case 'heart':
      return <HeartPulse className={className} />;
    case 'Technology':
    case 'laptop':
      return <Laptop className={className} />;
    case 'Housing':
    case 'home':
      return <Home className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'plane':
      return <Plane className={className} />;
    default:
      return <Receipt className={className} />;
  }
}
