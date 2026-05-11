
"use client";

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { 
  ClipboardCheck, 
  Home, 
  LogOut, 
  UserCircle,
  Archive,
  Settings,
  Baby,
  Hospital,
  LayoutList,
  UserPlus,
  AlertTriangle,
  Heart,
  Droplets,
  Home as HomeIcon,
  ArrowRightLeft,
  ShieldCheck,
  Landmark,
  Scale
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useEffect, useState } from 'react';

const navItems = [
  { label: 'Inicio', href: '/dashboard', icon: Home },
  { label: 'Registro Comunero', href: '/dashboard/census', icon: UserPlus, role: ['secretario', 'gobernador'] },
  { label: 'Listado Censal', href: '/dashboard/list', icon: LayoutList },
  { label: 'Asistencia', href: '/dashboard/attendance', icon: ClipboardCheck, role: ['secretario', 'gobernador'] },
  { label: 'Vulnerabilidades', href: '/dashboard/risk-zones', icon: AlertTriangle },
  { label: 'Restitución', href: '/dashboard/victims', icon: Scale, role: ['secretario', 'gobernador', 'veeduria_dept'] },
  { label: 'Saneamiento', href: '/dashboard/sanitation', icon: Droplets, role: ['secretario', 'gobernador'] },
  { label: 'Vivienda', href: '/dashboard/housing', icon: HomeIcon, role: ['secretario', 'gobernador'] },
  { label: 'Etapas Desarrollo', href: '/dashboard/development-stages', icon: Baby, role: ['secretario', 'gobernador'] },
  { label: 'Afiliación EPS', href: '/dashboard/eps', icon: Hospital, role: ['secretario', 'gobernador'] },
  { label: 'Archivo Actas', href: '/dashboard/actas', icon: Archive, role: ['secretario', 'gobernador'] },
  { label: 'Cruce JAC', href: '/dashboard/jac-crossover', icon: ArrowRightLeft, role: ['alcaldia'] },
  { label: 'Hallazgos JAC', href: '/dashboard/jac-reports', icon: ShieldCheck, role: 'secretario' },
  { label: 'Gestión', href: '/dashboard/management', icon: Settings, role: 'secretario' },
];

export function DashboardNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [userData, setUserData] = useState<{name: string, role: string} | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  
  useEffect(() => {
    setIsMounted(true);
    const data = localStorage.getItem('zenu_user');
    if (data) setUserData(JSON.parse(data));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('zenu_user');
    router.push('/');
  };

  const filteredNavItems = navItems.filter(item => {
    if (!item.role) return true;
    if (Array.isArray(item.role)) return item.role.includes(userData?.role as string);
    return item.role === userData?.role;
  });

  if (!isMounted) return <div className="w-64 h-full bg-primary" />;

  return (
    <div className="flex flex-col h-full bg-primary text-primary-foreground w-64 shadow-xl border-r border-white/5">
      <div className="p-6">
        <h2 className="text-[10px] font-black uppercase text-white/50">Mando Territorial</h2>
        <div className="h-0.5 w-8 bg-[#FFD700] mt-2" />
      </div>

      <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
        {filteredNavItems.map((item, idx) => (
          <Link key={`${item.href}-${idx}`} href={item.href}>
            <span className={cn(
              "flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all font-bold text-[11px] uppercase hover:bg-white/10",
              pathname === item.href ? "bg-[#FFD700] text-[#1A1A1A] shadow-lg" : "text-white/80"
            )}>
              <item.icon className="w-4 h-4 shrink-0" /> <span className="truncate">{item.label}</span>
            </span>
          </Link>
        ))}
      </nav>

      <div className="p-6">
        <div className="bg-white/5 rounded-[32px] p-5 mb-4">
          <div className="flex items-center gap-3 mb-3">
             {userData?.role === 'veeduria_dept' ? <Landmark className="w-6 h-6 text-[#FFD700]" /> : <UserCircle className="w-6 h-6 text-[#FFD700]" />}
             <div className="overflow-hidden">
               <p className="text-[10px] font-black truncate">{userData?.name || 'Autoridad'}</p>
               <p className="text-[8px] font-bold uppercase opacity-50">{userData?.role?.replace('_', ' ')}</p>
             </div>
          </div>
          <Button variant="ghost" onClick={handleLogout} className="w-full justify-start gap-3 text-white/50 hover:text-white h-10 rounded-xl">
            <LogOut className="w-4 h-4" /> <span className="text-[10px] font-black uppercase">Salir</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
