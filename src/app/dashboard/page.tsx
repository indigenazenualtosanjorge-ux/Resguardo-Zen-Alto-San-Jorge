
"use client";

import { useEffect, useState, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { 
  FileText, 
  MapPin, 
  Loader2, 
  Baby, 
  Hospital, 
  UserPlus, 
  LayoutList, 
  Settings, 
  Users, 
  Wifi, 
  WifiOff, 
  ClipboardCheck, 
  Archive, 
  AlertTriangle, 
  Heart, 
  Droplets, 
  Home as HomeIcon, 
  ShieldCheck, 
  Gavel, 
  ArrowRightLeft,
  Scale,
  Copy
} from 'lucide-react';
import Link from 'next/link';
import { WELCOME_MESSAGES, calculateVigencia } from '@/lib/census-store';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useFirestore, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection } from 'firebase/firestore';
import { Badge } from '@/components/ui/badge';

/**
 * @fileOverview Panel de Control Territorial Zenú.
 * Centro de mando adaptativo según el rol de la autoridad.
 * Organización estratégica priorizando el Registro de Comuneros.
 * Acuerdo N°336 de 2014.
 */

export default function DashboardOverview() {
  const db = useFirestore();
  const { user } = useUser();
  const [userName, setUserName] = useState('');
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userCommunity, setUserCommunity] = useState<string | null>(null);
  const [userMunicipio, setUserMunicipio] = useState<string | null>(null);
  const [userDepartamento, setUserDepartamento] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [randomWelcome, setRandomWelcome] = useState('');
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const userDataStr = localStorage.getItem('zenu_user');
    if (userDataStr) {
      const userData = JSON.parse(userDataStr);
      setUserName(userData.name);
      setUserRole(userData.role);
      setUserCommunity(userData.community);
      setUserMunicipio(userData.municipio);
      setUserDepartamento(userData.departamento);
      setRandomWelcome(WELCOME_MESSAGES[Math.floor(Math.random() * WELCOME_MESSAGES.length)]);
    }

    const handleStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', handleStatus);
    window.addEventListener('offline', handleStatus);
    setIsOnline(navigator.onLine);
    return () => { 
      window.removeEventListener('online', handleStatus); 
      window.removeEventListener('offline', handleStatus); 
    };
  }, []);

  const censusQuery = useMemoFirebase(() => (db && user) ? collection(db, 'censusRecords') : null, [db, user]);
  const { data: censusData, isLoading: isCensusLoading } = useCollection(censusQuery);

  const accessQuery = useMemoFirebase(() => (db && user) ? collection(db, 'communityAccess') : null, [db, user]);
  const { data: accessData, isLoading: isAccessLoading } = useCollection(accessQuery);

  const stats = useMemo(() => {
    if (!censusData || !accessData) return { population: 0, families: 0, communities: 0, victims: 0, risks: 0, conflicts: 0 };
    
    let filtered = censusData;
    let relevantCommunities: Set<string> | null = null;

    if (userRole === 'alcaldia' && userMunicipio) {
      relevantCommunities = new Set(accessData.filter(a => (a.municipio || "").toUpperCase() === userMunicipio.toUpperCase()).map(a => (a.community || "").toUpperCase()));
    } else if (userRole === 'veeduria_dept' && userDepartamento) {
      relevantCommunities = new Set(accessData.filter(a => (a.departamento || "").toUpperCase() === userDepartamento.toUpperCase()).map(a => (a.community || "").toUpperCase()));
    }

    if (userRole === 'gobernador' && userCommunity) {
      filtered = filtered.filter(r => (r["COMUNIDAD INDIGENA"] || "").toString().toUpperCase().trim() === userCommunity.toUpperCase().trim());
    } else if (relevantCommunities) {
      filtered = filtered.filter(r => relevantCommunities.has((r["COMUNIDAD INDIGENA"] || "").toString().toUpperCase().trim()));
    }

    let jefesCount = 0;
    let victimsCount = 0;
    let risksCount = 0;

    filtered.forEach(r => {
      const parentesco = (r["PARENTESCO"] || "").toString().toUpperCase().trim();
      const isVictima = (r["VICTIMA CONFLICTO"] || "").toString().toUpperCase().trim() === 'SI';
      const isRiesgo = (r["ZONA DE RIESGO"] || "").toString().toUpperCase().trim() === 'SI';
      
      if (parentesco === 'JEFE DE FAMILIA') {
        jefesCount++;
        if (isRiesgo) risksCount++;
      }
      if (isVictima) victimsCount++;
    });

    // Auditoría de Conflictos (Doble Pertenencia)
    const identityGroups: Record<string, Set<string>> = {};
    censusData.forEach(r => {
      const docNum = (r["NUMERO DOCUMENTO"] || "").toString().trim();
      const names = `${(r["NOMBRES"] || "").toString().trim()} ${(r["APELLIDOS"] || "").toString().trim()}`.toUpperCase();
      const birth = (r["FECHA NACIMIENTO"] || "").toString().trim();
      const key = docNum ? `DOC_${docNum}` : `NOM_${names}_${birth}`;
      const comm = (r["COMUNIDAD INDIGENA"] || "").toString().toUpperCase().trim();
      
      if (!identityGroups[key]) identityGroups[key] = new Set();
      if (comm) identityGroups[key].add(comm);
    });
    const conflictsCount = Object.values(identityGroups).filter(comms => comms.size > 1).length;

    return { 
      population: filtered.length, 
      families: jefesCount, 
      communities: relevantCommunities ? relevantCommunities.size : accessData.length, 
      victims: victimsCount, 
      risks: risksCount,
      conflicts: conflictsCount
    };
  }, [censusData, accessData, userRole, userCommunity, userMunicipio, userDepartamento]);

  const statCards = useMemo(() => {
    const isAlc = userRole === 'alcaldia';
    const isDept = userRole === 'veeduria_dept';
    const isSec = userRole === 'secretario';
    
    const base = [
      { label: isSec ? 'Población Global' : 'Población Territorial', value: stats.population, icon: Users, color: 'text-indigo-600' },
      { label: 'Familias Registradas', value: stats.families, icon: FileText, color: 'text-accent' },
      { label: 'Familias en Riesgo', value: stats.risks, icon: AlertTriangle, color: 'text-rose-600' }
    ];

    if (!isAlc) {
      base.push({ label: `Población Víctima`, value: stats.victims, icon: Heart, color: 'text-purple-600' });
    }

    if (isSec || isDept) {
      base.push({ label: 'Territorios Activos', value: stats.communities, icon: MapPin, color: 'text-primary' });
    }

    if (isSec) {
      base.push({ label: 'Conflictos Identidad', value: stats.conflicts, icon: Copy, color: 'text-rose-700', href: '/dashboard/duplicates' });
    }
    
    return base;
  }, [stats, userRole]);

  if (!isMounted || isCensusLoading || isAccessLoading) return <div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge className={cn("font-black text-[9px] uppercase tracking-widest px-2", isOnline ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : "bg-amber-500/10 text-amber-600 border-amber-500/20")}>
              {isOnline ? <><Wifi className="w-3 h-3 mr-1" /> Conexión Activa</> : <><WifiOff className="w-3 h-3 mr-1" /> Modo Territorio</>}
            </Badge>
            <Badge variant="outline" className="border-primary/20 text-primary font-black text-[9px] uppercase tracking-widest px-2">Vigencia {calculateVigencia()}</Badge>
            {userRole === 'alcaldia' && <Badge className="bg-amber-100 text-amber-800 border-amber-200 font-black text-[9px] uppercase">Veeduría: {userMunicipio}</Badge>}
            {userRole === 'veeduria_dept' && <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200 font-black text-[9px] uppercase">Veeduría: {userDepartamento}</Badge>}
          </div>
          <h1 className="text-2xl md:text-3xl font-bold font-headline text-primary">Panel de Control Territorial</h1>
          <p className="text-sm md:text-base text-muted-foreground font-medium italic">{randomWelcome}</p>
        </div>
      </div>

      <Card className="border-none bg-gradient-to-r from-primary to-primary/90 text-white rounded-[32px] overflow-hidden shadow-xl mb-8">
        <CardContent className="p-8 md:p-10 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-4 text-center md:text-left">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/20 rounded-full text-[10px] font-black uppercase tracking-[0.2em] border border-white/20"><ShieldCheck className="w-3.5 h-3.5" /> Soberanía Digital Zenú</div>
            <h2 className="text-2xl md:text-4xl font-black uppercase leading-tight">{userRole === 'alcaldia' ? `Veeduría de ${userMunicipio}` : userRole === 'veeduria_dept' ? `Veeduría de ${userDepartamento}` : 'Gestión Oficial del Censo'} <br className="hidden md:block" /> Alto San Jorge</h2>
          </div>
          <div className="flex flex-col items-center justify-center p-6 bg-white/10 rounded-[40px] border border-white/20 min-w-[200px] backdrop-blur-sm"><span className="text-6xl font-black text-[#FFD700]">{calculateVigencia()}</span><span className="text-[8px] font-bold uppercase mt-2 opacity-80">NIT: 900876151-8</span></div>
        </CardContent>
      </Card>

      <div className={cn("grid gap-4", userRole === 'secretario' ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6" : userRole === 'veeduria_dept' ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4")}>
        {statCards.map((stat, i) => (
          <Card key={i} className={cn("border-none shadow-sm overflow-hidden bg-white rounded-3xl transition-transform hover:scale-[1.02]", stat.href && "cursor-pointer")}>
            <Link href={stat.href || "#"} className={cn("h-full block", !stat.href && "pointer-events-none")}>
              <CardContent className="p-6 flex items-center gap-4">
                <div className={cn("p-3 rounded-2xl bg-muted/50", stat.color)}><stat.icon className="w-6 h-6" /></div>
                <div className="flex flex-col"><p className="text-[10px] uppercase font-black text-muted-foreground tracking-widest leading-none mb-1">{stat.label}</p><p className="text-2xl font-black leading-none">{stat.value}</p></div>
              </CardContent>
            </Link>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[
          { title: 'REGISTRO DE COMUNEROS', desc: `Captura y Unificación`, href: '/dashboard/census', bg: 'bg-[#FFD700] text-[#1A1A1A]', icon: UserPlus, role: ['gobernador', 'secretario'] },
          { title: 'LISTADO CENSAL OFICIAL', desc: 'Consulta nominal de familias', href: '/dashboard/list', bg: 'bg-[#8B4513] text-white', icon: LayoutList },
          { title: 'ASISTENCIA TERRITORIAL', desc: 'Control de asamblea y firma', href: '/dashboard/attendance', bg: 'bg-emerald-700 text-white', icon: ClipboardCheck, role: ['secretario', 'gobernador'] },
          { title: 'VULNERABILIDADES', desc: 'Mapa de Riesgo Territorial', href: '/dashboard/risk-zones', bg: 'bg-rose-700 text-white', icon: AlertTriangle, role: ['secretario', 'gobernador', 'alcaldia', 'veeduria_dept'] },
          { title: 'RESTITUCIÓN DE DERECHOS', desc: 'Gestión de Víctimas del Conflicto', href: '/dashboard/victims', bg: 'bg-purple-700 text-white', icon: Scale, role: ['secretario', 'gobernador', 'veeduria_dept'] },
          { title: 'SANEAMIENTO BÁSICO', desc: 'Calidad de vida y servicios', href: '/dashboard/sanitation', bg: 'bg-teal-700 text-white', icon: Droplets, role: ['secretario', 'gobernador'] },
          { title: 'VIVIENDA Y ENTORNO', desc: 'Infraestructura habitacional', href: '/dashboard/housing', bg: 'bg-amber-700 text-white', icon: HomeIcon, role: ['secretario', 'gobernador'] },
          { title: 'ETAPAS DEL DESARROLLO', desc: 'Análisis de ciclos vitales', href: '/dashboard/development-stages', bg: 'bg-emerald-600 text-white', icon: Baby, role: ['secretario', 'gobernador'] },
          { title: 'AFILIACIÓN EPS', desc: 'Control de salud territorial', href: '/dashboard/eps', bg: 'bg-white border-2 border-primary text-primary', icon: Hospital, role: ['secretario', 'gobernador'] },
          { title: 'ARCHIVO DE ACTAS', desc: 'Evidencias y documentos oficiales', href: '/dashboard/actas', bg: 'bg-amber-800 text-white', icon: Archive, role: ['secretario', 'gobernador'] },
          { title: 'CRUCE ACCIONES COMUNALES', desc: 'Detección de doble pertenencia', href: '/dashboard/jac-crossover', bg: 'bg-indigo-700 text-white', icon: ArrowRightLeft, role: ['alcaldia'] },
          { title: 'HALLAZGOS JAC', desc: 'Auditoría de radicación municipal', href: '/dashboard/jac-reports', bg: 'bg-indigo-900 text-white', icon: ShieldCheck, role: 'secretario' },
          { title: 'GESTIÓN TERRITORIAL', desc: 'Control de mandos', href: '/dashboard/management', bg: 'bg-primary text-white', icon: Settings, role: 'secretario' },
        ].filter(a => {
          if (!a.role) return true;
          if (Array.isArray(a.role)) return a.role.includes(userRole as string);
          return a.role === userRole;
        }).map((action) => (
          <Link key={action.title} href={action.href} className="group">
            <Card className={`${action.bg} border-none h-40 flex flex-col justify-center items-center text-center p-8 shadow-lg group-hover:scale-[1.01] transition-all rounded-[32px]`}>
              <div className="p-3 bg-white/10 rounded-2xl mb-2"><action.icon className="w-8 h-8" /></div>
              <h3 className="text-xl font-bold uppercase tracking-tighter">{action.title}</h3>
              <p className="text-xs opacity-90 font-medium italic">{action.desc}</p>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
