
"use client";

import { useEffect, useState, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  BarChart3, 
  MapPin, 
  Calendar, 
  TrendingUp, 
  ArrowLeft, 
  Home, 
  Loader2, 
  Search,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Wifi
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Link from 'next/link';
import { useFirestore, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection } from 'firebase/firestore';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

/**
 * @fileOverview Asistencia Maestra Consolidada - Tablero de Control Territorial.
 * Supervisión de los niveles de participación por territorio.
 */

export default function AttendanceMasterPage() {
  const db = useFirestore();
  const { user } = useUser();
  const [searchTerm, setSearchTerm] = useState('');
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const accessQ = useMemoFirebase(() => (db && user) ? collection(db, 'communityAccess') : null, [db, user]);
  const { data: accessData, isLoading: loadingAccess } = useCollection(accessQ);

  const attendanceQ = useMemoFirebase(() => (db && user) ? collection(db, 'attendanceRecords') : null, [db, user]);
  const { data: allAttendance, isLoading: loadingAttendance } = useCollection(attendanceQ);

  const censusQ = useMemoFirebase(() => (db && user) ? collection(db, 'censusRecords') : null, [db, user]);
  const { data: censusData } = useCollection(censusQ);

  const consolidatedStats = useMemo(() => {
    if (!accessData || !allAttendance || !censusData || !isMounted) return [];

    return accessData.map(acc => {
      const communityName = acc.community.toUpperCase();
      
      const communityAttendance = allAttendance.filter(a => a.community?.toUpperCase() === communityName);
      
      const totalJefes = censusData.filter(r => 
        (r["COMUNIDAD INDIGENA"] || "").toString().toUpperCase() === communityName && 
        (r["PARENTESCO"] || "").toString().toUpperCase().trim() === 'JEFE DE FAMILIA'
      ).length;

      let avgAttendance = 0;
      if (communityAttendance.length > 0) {
        const sumPercentages = communityAttendance.reduce((acc, curr) => {
          const presentCount = curr.presentIds?.length || 0;
          const totalAtTime = curr.totalJefesAtTime || totalJefes || 1;
          return acc + (presentCount / totalAtTime);
        }, 0);
        avgAttendance = Math.round((sumPercentages / communityAttendance.length) * 100);
      }

      return {
        id: acc.id,
        name: acc.community,
        governor: acc.governorName,
        municipio: acc.municipio,
        sessions: communityAttendance.length,
        avgAttendance,
        totalJefes
      };
    }).sort((a, b) => b.avgAttendance - a.avgAttendance);
  }, [accessData, allAttendance, censusData, isMounted]);

  const filteredStats = consolidatedStats.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.governor.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!isMounted) return null;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dashboard">
            <Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10">
              <ArrowLeft className="w-6 h-6 text-primary" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 font-black text-[9px] uppercase tracking-widest px-2 animate-pulse">
                <Wifi className="w-3 h-3 mr-1" /> Monitoreo Territorial Activo
              </Badge>
            </div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3">
              <BarChart3 className="w-8 h-8" /> Asistencia Maestra Consolidada
            </h1>
            <p className="text-muted-foreground font-semibold">Supervisión Territorial de la Participación en Asamblea.</p>
          </div>
        </div>
        <Link href="/dashboard">
          <Button variant="outline" className="gap-2 border-primary text-primary font-bold h-11 px-6 rounded-xl shadow-sm">
            <Home className="w-4 h-4" /> Inicio
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-none shadow-md bg-primary text-white rounded-3xl overflow-hidden">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-3 bg-white/10 rounded-2xl"><Building2 className="w-8 h-8 text-accent" /></div>
            <div>
              <p className="text-[10px] font-black uppercase opacity-70 tracking-widest">Parcialidades Monitoreadas</p>
              <p className="text-3xl font-black">{consolidatedStats.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-md bg-accent text-accent-foreground rounded-3xl overflow-hidden">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-3 bg-black/5 rounded-2xl"><Calendar className="w-8 h-8 text-primary" /></div>
            <div>
              <p className="text-[10px] font-black uppercase opacity-70 tracking-widest">Listados Registrados</p>
              <p className="text-3xl font-black">{allAttendance?.length || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-md bg-white border-l-4 border-l-emerald-600 rounded-3xl overflow-hidden">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-3 bg-emerald-50 rounded-2xl"><TrendingUp className="w-8 h-8 text-emerald-600" /></div>
            <div>
              <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Cumplimiento Global</p>
              <p className="text-3xl font-black text-primary">
                {consolidatedStats.length > 0 ? Math.round(consolidatedStats.reduce((acc, curr) => acc + curr.avgAttendance, 0) / consolidatedStats.length) : 0}%
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-none shadow-xl overflow-hidden bg-white rounded-[40px]">
        <div className="p-6 bg-muted/30 border-b flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <MapPin className="w-6 h-6 text-primary" />
            <h2 className="text-xl font-bold text-primary uppercase">Ranking de Cumplimiento por Territorio</h2>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input 
              placeholder="Buscar comunidad o gobernador..." 
              className="w-full pl-10 h-11 rounded-xl border border-muted bg-white px-3 focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        <CardContent className="p-0">
          {loadingAccess || loadingAttendance ? (
            <div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-primary w-10 h-10" /></div>
          ) : (
            <ScrollArea className="h-[500px]">
              <Table>
                <TableHeader className="bg-muted/50 sticky top-0 z-10">
                  <TableRow>
                    <TableHead className="font-black uppercase text-[10px] tracking-widest">Comunidad / Municipio</TableHead>
                    <TableHead className="font-black uppercase text-[10px] tracking-widest">Gobernador</TableHead>
                    <TableHead className="text-center font-black uppercase text-[10px] tracking-widest">Sesiones</TableHead>
                    <TableHead className="text-center font-black uppercase text-[10px] tracking-widest">Población (Jefes)</TableHead>
                    <TableHead className="text-right font-black uppercase text-[10px] tracking-widest">Cumplimiento</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStats.map((stat) => (
                    <TableRow key={stat.id} className="hover:bg-muted/5 transition-colors">
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-black text-primary text-sm uppercase">{stat.name}</span>
                          <span className="text-[9px] font-bold text-muted-foreground uppercase">{stat.municipio}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs font-bold uppercase">{stat.governor}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className="font-bold border-primary/20 text-primary">
                          {stat.sessions} Listados
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center font-black text-primary/60">{stat.totalJefes}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          <div className="flex items-center gap-2">
                            <span className={cn(
                              "font-black text-sm",
                              stat.avgAttendance >= 80 ? "text-emerald-600" : stat.avgAttendance >= 50 ? "text-accent" : "text-destructive"
                            )}>
                              {stat.avgAttendance}%
                            </span>
                            {stat.avgAttendance >= 80 ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : stat.avgAttendance < 30 ? <AlertTriangle className="w-4 h-4 text-destructive" /> : null}
                          </div>
                          <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                            <div 
                              className={cn(
                                "h-full transition-all duration-1000",
                                stat.avgAttendance >= 80 ? "bg-emerald-600" : stat.avgAttendance >= 50 ? "bg-accent" : "bg-destructive"
                              )}
                              style={{ width: `${stat.avgAttendance}%` }}
                            />
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
