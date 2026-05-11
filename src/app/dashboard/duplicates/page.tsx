
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Users, 
  ArrowLeft, 
  Loader2, 
  UserCheck, 
  Copy, 
  RefreshCw, 
  Trash2, 
  AlertTriangle,
  MapPin,
  ShieldCheck,
  Fingerprint,
  CheckCircle2
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import Link from 'next/link';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { deleteDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { calculateVigencia } from '@/lib/census-store';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from "@/components/ui/alert";

/**
 * @fileOverview Auditoría de Registros Múltiples - Duplicados Nacionales Zenú.
 * Identifica comuneros registrados en múltiples parcialidades para unificación soberana.
 * Vigencia Automática según año en curso.
 */

export default function DuplicatesPage() {
  const router = useRouter();
  const db = useFirestore();
  const currentYear = calculateVigencia();
  const [isMounted, setIsMounted] = useState(false);
  const [isUnifying, setIsUnifying] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    setIsMounted(true);
    const userData = localStorage.getItem('zenu_user');
    if (userData) {
      const parsed = JSON.parse(userData);
      setUserRole(parsed.role);
      if (parsed.role !== 'secretario') {
        toast({ variant: "destructive", title: "Acceso Denegado" });
        router.push('/dashboard');
      }
    } else {
      router.push('/login');
    }
  }, [router]);

  const censusQuery = useMemoFirebase(() => db ? collection(db, 'censusRecords') : null, [db]);
  const { data: censusData, isLoading: isCensusLoading } = useCollection(censusQuery);

  const duplicateGroups = useMemo(() => {
    if (!censusData || !isMounted) return [];
    const groups: Record<string, any[]> = {};
    censusData.forEach(r => {
      const docNum = (r["NUMERO DOCUMENTO"] || "").toString().trim();
      const names = `${(r["NOMBRES"] || "").toString().trim()} ${(r["APELLIDOS"] || "").toString().trim()}`.toUpperCase();
      const birth = (r["FECHA NACIMIENTO"] || "").toString().trim();
      const key = docNum ? `DOC_${docNum}` : `NOM_${names}_${birth}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(r);
    });
    return Object.entries(groups).filter(([_, members]) => members.length > 1).map(([id, members]) => ({
        id,
        identifier: id.startsWith('DOC_') ? id.replace('DOC_', '') : id.replace('NOM_', ''),
        type: id.startsWith('DOC_') ? 'DOCUMENTO' : 'IDENTIDAD NOMINAL',
        members: members.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      })).sort((a, b) => b.members.length - a.members.length);
  }, [censusData, isMounted]);

  const handleUnifyGroup = async (groupId: string, members: any[]) => {
    if (!db || isUnifying) return;
    setIsUnifying(true);
    try {
      const baseRecord = members[0];
      const others = members.slice(1);
      setDocumentNonBlocking(doc(db, 'censusRecords', baseRecord.id), { 
        ...baseRecord, 
        "VIGENCIA": currentYear, 
        updatedAt: Date.now() 
      }, { merge: true });
      others.forEach(dup => {
        const archiveRef = doc(collection(db, 'archivedRecords'), dup.id);
        setDocumentNonBlocking(archiveRef, { ...dup, archivedAt: Date.now(), reason: 'Unificación Soberana' }, { merge: true });
        deleteDocumentNonBlocking(doc(db, 'censusRecords', dup.id));
      });
      toast({ title: "Unificación Exitosa" });
    } catch (e) { toast({ variant: "destructive", title: "Error" }); } finally { setIsUnifying(false); }
  };

  if (!isMounted || isCensusLoading) return <div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/list"><Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10"><ArrowLeft className="w-6 h-6 text-primary" /></Button></Link>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><Fingerprint className="w-8 h-8 text-rose-600" /> Auditoría de Conflictos</h1>
            <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-1">Soberanía de Identidad • Vigencia {currentYear} Automática.</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-none shadow-md bg-white rounded-3xl overflow-hidden"><CardContent className="p-6 flex items-center gap-4"><div className="p-3 bg-rose-50 rounded-2xl"><Users className="w-8 h-8 text-rose-600" /></div><div><p className="text-[10px] font-black uppercase text-muted-foreground">Total Analizados</p><p className="text-3xl font-black">{censusData?.length || 0}</p></div></CardContent></Card>
        <Card className="border-none shadow-md bg-rose-600 text-white rounded-3xl overflow-hidden"><CardContent className="p-6 flex items-center gap-4"><div className="p-3 bg-white/10 rounded-2xl"><AlertTriangle className="w-8 h-8 text-white" /></div><div><p className="text-[10px] font-black uppercase opacity-70">Conflictos Detectados</p><p className="text-3xl font-black">{duplicateGroups.length}</p></div></CardContent></Card>
        <Card className="border-none shadow-md bg-white border-l-4 border-l-emerald-600 rounded-3xl overflow-hidden"><CardContent className="p-6 flex items-center gap-4"><div className="p-3 bg-emerald-50 rounded-2xl"><ShieldCheck className="w-8 h-8 text-emerald-600" /></div><div><p className="text-[10px] font-black uppercase text-muted-foreground">Estado Identidad</p><p className="text-2xl font-black text-emerald-600">{duplicateGroups.length === 0 ? "100% ÚNICO" : "AUDITORÍA ACTIVA"}</p></div></CardContent></Card>
      </div>

      {duplicateGroups.length === 0 ? (
        <Card className="border-none shadow-2xl rounded-[40px] bg-white p-20 text-center space-y-6"><div className="bg-emerald-50 w-32 h-32 rounded-full flex items-center justify-center mx-auto border-4 border-emerald-100"><CheckCircle2 className="w-16 h-16 text-emerald-600" /></div><div className="space-y-2"><h2 className="text-3xl font-black text-primary uppercase">Censo Nacional Íntegro</h2><p className="text-muted-foreground font-medium">Cada comunero posee un registro único en el territorio {currentYear}.</p></div></Card>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          <Alert className="bg-amber-50 border-amber-200 text-amber-900 rounded-3xl mb-4"><AlertTriangle className="h-5 w-5 text-amber-600" /><AlertDescription className="text-xs font-bold uppercase">Usted debe seleccionar el registro oficial. La vigencia se actualizará a {currentYear} automáticamente.</AlertDescription></Alert>
          {duplicateGroups.map((group) => (
            <Card key={group.id} className="border-none shadow-xl overflow-hidden bg-white rounded-[32px]">
              <div className="p-6 bg-muted/30 border-b flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4"><div className="bg-rose-100 p-3 rounded-2xl"><Copy className="w-6 h-6 text-rose-600" /></div><div><h3 className="text-lg font-black text-primary uppercase">{group.members[0].NOMBRES} {group.members[0].APELLIDOS}</h3><p className="text-[10px] font-bold text-muted-foreground uppercase">ID: {group.identifier} ({group.type})</p></div></div>
                <Button onClick={() => handleUnifyGroup(group.id, group.members)} disabled={isUnifying} className="bg-primary text-white font-black uppercase text-[10px] h-10 px-8 rounded-xl shadow-lg">Unificar a Registro Reciente</Button>
              </div>
              <CardContent className="p-0"><Table><TableHeader className="bg-muted/10"><TableRow><TableHead className="font-black uppercase text-[9px] pl-8">Territorio</TableHead><TableHead className="font-black uppercase text-[9px]">Registrador</TableHead><TableHead className="font-black uppercase text-[9px]">Vigencia Original</TableHead><TableHead className="text-right font-black uppercase text-[9px] pr-8">Estado de Auditoría</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {group.members.map((m, idx) => (
                      <TableRow key={m.id} className={cn("h-16", idx === 0 ? "bg-emerald-50/20" : "")}>
                        <TableCell className="pl-8"><div className="flex items-center gap-2"><MapPin className={cn("w-3 h-3", idx === 0 ? "text-emerald-600" : "text-rose-600")} /><span className="font-bold text-xs uppercase text-primary">{m["COMUNIDAD INDIGENA"]}</span></div></TableCell>
                        <TableCell className="text-[10px] font-bold uppercase text-muted-foreground">{m["USUARIO"] || "SISTEMA"}</TableCell>
                        <TableCell className="text-[10px] font-mono">{m["VIGENCIA"]}</TableCell>
                        <TableCell className="text-right pr-8">{idx === 0 ? <Badge className="bg-emerald-600 text-white font-black text-[8px] uppercase">MANTENER (RECIENTE)</Badge> : <Badge variant="outline" className="border-rose-300 text-rose-600 font-black text-[8px] uppercase">CANDIDATO A BAJA</Badge>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody></Table></CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
