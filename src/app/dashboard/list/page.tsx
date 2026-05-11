
"use client";

import { useState, useEffect, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { 
  Pencil, 
  Loader2, 
  Search,
  LayoutList,
  UserX,
  ArrowLeft,
  FileDown,
  MapPin,
  Building2,
  ChevronRight,
  ShieldCheck,
  Users,
  Archive,
  Map as MapIcon,
  Globe,
  Building,
  Landmark
} from 'lucide-react';
import Link from 'next/link';
import { useFirestore, useDoc, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection, doc, query, where, getDocs } from 'firebase/firestore';
import { deleteDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { 
  calculateAge, 
  getIdentificationType, 
  DEFAULT_FIELDS,
  calculateVigencia
} from '@/lib/census-store';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/**
 * @fileOverview Base de Datos Soberana - Listado Censal Oficial Multinivel.
 * Clasificación obligatoria por COMUNIDADES para todos los niveles.
 * Acuerdo N°336 de 2014.
 * Blindaje: Se ha eliminado la vista global para fortalecer el control jurisdiccional.
 */

function ListadoCensalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const db = useFirestore();
  const { user } = useUser();
  const currentYear = calculateVigencia();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [communitySearch, setCommunitySearch] = useState('');
  const [recordToDelete, setRecordToDelete] = useState<any | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userCommunity, setUserCommunity] = useState<string | null>(null);
  const [userMunicipio, setUserMunicipio] = useState<string | null>(null);
  const [userDepartamento, setUserDepartamento] = useState<string | null>(null);
  const [currentUserName, setCurrentUserName] = useState<string | null>(null);
  
  const [viewLevel, setViewLevel] = useState<'selection' | 'dep' | 'mun' | 'comm'>('selection');
  const [selectionValue, setSelectionValue] = useState<string | null>(null);

  useEffect(() => {
    const userDataStr = localStorage.getItem('zenu_user');
    if (userDataStr) {
      const userData = JSON.parse(userDataStr);
      setUserRole(userData.role);
      setUserCommunity(userData.community);
      setUserMunicipio(userData.municipio);
      setUserDepartamento(userData.departamento);
      setCurrentUserName(userData.name);
      
      if (userData.role === 'gobernador' && userData.community) {
        setViewLevel('comm');
        setSelectionValue(userData.community.toUpperCase());
      } else if (userData.role === 'alcaldia' && userData.municipio) {
        setViewLevel('mun');
        setSelectionValue(userData.municipio.toUpperCase());
      } else if (userData.role === 'veeduria_dept' && userData.departamento) {
        setViewLevel('dep');
        setSelectionValue(userData.departamento.toUpperCase());
      }
    }
  }, []);

  const configRef = useMemoFirebase(() => (db && user) ? doc(db, 'settings', 'global_config') : null, [db, user]);
  const { data: config, isLoading: isConfigLoading } = useDoc(configRef);
  
  const formFields = useMemo(() => {
    const base = ["VIGENCIA", "FAMILIA", "RESGUARDO INDIGENA", "COMUNIDAD INDIGENA"];
    if (viewLevel === 'dep') {
      base.push("MUNICIPIO");
    }
    base.push("TIPO IDENTIFICACION", "NUMERO DOCUMENTO", "NOMBRES", "APELLIDOS");
    const rest = (config?.formFields || DEFAULT_FIELDS).filter((f: string) => !base.includes(f.toUpperCase()) && f.toUpperCase() !== "MUNICIPIO");
    return [...base, ...rest];
  }, [config, viewLevel]);

  const accessQuery = useMemoFirebase(() => (db && user) ? collection(db, 'communityAccess') : null, [db, user]);
  const { data: accessData, isLoading: isAccessLoading } = useCollection(accessQuery);

  const censusQ = useMemoFirebase(() => {
    if (!db || !userRole || !user) return null;
    return collection(db, 'censusRecords');
  }, [db, userRole, user]);
  
  const { data: rawData, isLoading: isCensusLoading } = useCollection(censusQ);

  const groupedCommunitiesSelection = useMemo(() => {
    if (!accessData) return {};
    let filtered = accessData.filter(a => 
      (a.community || "").toLowerCase().includes(communitySearch.toLowerCase()) ||
      (a.municipio || "").toLowerCase().includes(communitySearch.toLowerCase())
    );

    if (userRole === 'veeduria_dept' && userDepartamento) {
      filtered = filtered.filter(a => (a.departamento || "").toUpperCase() === userDepartamento.toUpperCase());
    }
    
    const groups: Record<string, Record<string, any[]>> = {};
    filtered.forEach(acc => {
      const dep = (acc.departamento || 'CÓRDOBA').toUpperCase();
      const mun = (acc.municipio || 'SIN MUNICIPIO').toUpperCase();
      if (!groups[dep]) groups[dep] = {};
      if (!groups[dep][mun]) groups[dep][mun] = [];
      groups[dep][mun].push(acc);
    });
    return groups;
  }, [accessData, communitySearch, userRole, userDepartamento]);

  const recordsByCommunity = useMemo(() => {
    if (!rawData || !accessData) return {};
    
    const communityMap = new Map<string, { mun: string, dep: string }>();
    accessData.forEach(a => {
      communityMap.set((a.community || "").toUpperCase().trim(), {
        mun: (a.municipio || "").toUpperCase().trim(),
        dep: (a.departamento || "").toUpperCase().trim()
      });
    });

    let records = rawData;

    if (viewLevel === 'comm' && selectionValue) {
      const target = selectionValue.toUpperCase().trim();
      records = records.filter(r => (r["COMUNIDAD INDIGENA"] || "").toString().toUpperCase().trim() === target);
    } else if (viewLevel === 'mun' && selectionValue) {
      const targetMun = selectionValue.toUpperCase().trim();
      records = records.filter(r => communityMap.get((r["COMUNIDAD INDIGENA"] || "").toString().toUpperCase().trim())?.mun === targetMun);
    } else if (viewLevel === 'dep' && selectionValue) {
      const targetDep = selectionValue.toUpperCase().trim();
      records = records.filter(r => communityMap.get((r["COMUNIDAD INDIGENA"] || "").toString().toUpperCase().trim())?.dep === targetDep);
    }

    const term = searchTerm.toLowerCase().trim();
    const filtered = records.filter(r => {
      if (!term || term.length < 3) return true;
      return `${r["NOMBRES"]} ${r["APELLIDOS"]} ${r["NUMERO DOCUMENTO"]}`.toLowerCase().includes(term);
    });

    const groups: Record<string, any[]> = {};
    filtered.forEach(r => {
      const commName = (r["COMUNIDAD INDIGENA"] || "SIN DEFINIR").toString().toUpperCase().trim();
      if (!groups[commName]) groups[commName] = [];
      
      const geoInfo = communityMap.get(commName);
      const birth = r["FECHA NACIMIENTO"] || r["FECHA DE NACIMIENTO"] || r["fechaNacimiento"];
      const age = birth ? calculateAge(birth) : (parseInt(r["EDAD"]) || 0);
      const famNum = parseInt(r["FAMILIA"]) || 999999;

      groups[commName].push({
        ...r,
        "EDAD": age.toString(),
        "VIGENCIA": r["VIGENCIA"] || currentYear,
        "MUNICIPIO": geoInfo?.mun || "DESCONOCIDO",
        "_famSort": famNum
      });
    });

    Object.keys(groups).forEach(key => {
      groups[key].sort((a, b) => a._famSort - b._famSort);
    });

    return groups;
  }, [rawData, accessData, searchTerm, viewLevel, selectionValue, currentYear]);

  const executeSoftDelete = () => {
    if (!db || !recordToDelete) return;
    const archiveRef = doc(collection(db, 'archivedRecords'), recordToDelete.id);
    setDocumentNonBlocking(archiveRef, { ...recordToDelete, entityType: 'comunero', archivedAt: Date.now(), archivedBy: currentUserName, originalCollection: 'censusRecords' }, { merge: true });
    deleteDocumentNonBlocking(doc(db, 'censusRecords', recordToDelete.id));
    toast({ title: "Comunero movido al Histórico" });
    setRecordToDelete(null);
  };

  if (isConfigLoading || isAccessLoading || isCensusLoading) return <div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;

  if ((userRole === 'secretario' || userRole === 'veeduria_dept') && viewLevel === 'selection') {
    return (
      <div className="space-y-8 animate-in fade-in duration-500 pb-20">
        <div className="flex items-center gap-4">
          <Link href="/dashboard"><Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10"><ArrowLeft className="w-6 h-6 text-primary" /></Button></Link>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><LayoutList className="w-8 h-8" /> Base de Datos Soberana</h1>
            <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-1">Vigencia {currentYear} • Mando Nacional Zenú</p>
          </div>
        </div>

        <Card className="border-none shadow-2xl overflow-hidden bg-white rounded-[40px]">
          <div className="p-8 bg-primary text-white flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-white/10 rounded-2xl"><Globe className="w-8 h-8 text-accent" /></div>
              <div><h2 className="text-2xl font-black uppercase">Filtro Geográfico Nacional</h2><p className="text-sm text-white/70">Seleccione el nivel de auditoría censal.</p></div>
            </div>
            <Input placeholder="Filtrar comunidad o municipio..." className="bg-white/10 border-white/20 text-white w-full md:w-80 h-14 rounded-2xl font-bold uppercase" value={communitySearch} onChange={e => setCommunitySearch(e.target.value)} />
          </div>
          <CardContent className="p-8">
            <ScrollArea className="h-[600px] pr-4">
              <div className="space-y-10">
                {Object.entries(groupedCommunitiesSelection).map(([dep, muns]) => (
                  <div key={dep} className="space-y-6">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4 flex-1">
                        <h3 className="text-sm font-black text-primary uppercase tracking-[0.3em] bg-primary/5 px-6 py-2 rounded-full border border-primary/10">{dep}</h3>
                        <div className="h-px bg-primary/10 flex-1" />
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => { setViewLevel('dep'); setSelectionValue(dep); }}
                        className="text-[9px] font-black text-primary uppercase hover:bg-primary/5 gap-2"
                      >
                        <Landmark className="w-3.5 h-3.5" /> Ver Todo el Departamento
                      </Button>
                    </div>
                    
                    {Object.entries(muns).map(([mun, comms]) => (
                      <div key={mun} className="space-y-4 pl-6">
                        <div className="flex items-center justify-between">
                          <h4 className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-2 tracking-widest">
                            <MapIcon className="w-4 h-4 text-accent" /> {mun}
                          </h4>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => { setViewLevel('mun'); setSelectionValue(mun); }}
                            className="text-[9px] font-black text-primary uppercase hover:bg-primary/5 gap-2"
                          >
                            <Building className="w-3.5 h-3.5" /> Ver Todo el Municipio
                          </Button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          {comms.map((comm) => (
                            <Button 
                              key={comm.id} 
                              variant="outline" 
                              className="h-16 justify-between gap-4 bg-white hover:border-primary border-muted-foreground/10 rounded-xl px-4 group" 
                              onClick={() => { setViewLevel('comm'); setSelectionValue(comm.community); }}
                            >
                              <div className="flex items-center gap-4">
                                <div className="p-2 bg-muted rounded-lg group-hover:bg-primary/5 transition-colors"><MapPin className="w-5 h-5 text-accent shrink-0" /></div>
                                <span className="font-black text-primary text-xs uppercase truncate text-left">{comm.community}</span>
                              </div>
                              <ChevronRight className="w-4 h-4 text-muted-foreground/30 group-hover:text-primary" />
                            </Button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            className="rounded-full h-11 w-11 p-0 hover:bg-primary/10" 
            onClick={() => { if(userRole === 'secretario' || userRole === 'veeduria_dept') setViewLevel('selection'); else router.push('/dashboard'); }}
          >
            <ArrowLeft className="w-6 h-6 text-primary" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><LayoutList className="w-8 h-8" /> Base de Datos Soberana</h1>
            <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-1">
              Vigencia {currentYear} • {selectionValue || 'TERRITORIO'}
            </p>
          </div>
        </div>
      </div>

      <Card className="border-none shadow-2xl overflow-hidden bg-white rounded-[40px]">
        <div className={cn("p-6 text-white flex flex-col sm:flex-row justify-between items-center gap-4", (userRole === 'alcaldia' || userRole === 'veeduria_dept') ? "bg-amber-700" : "bg-primary")}>
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-black uppercase flex items-center gap-3">
              <ShieldCheck className="w-8 h-8 text-white" /> 
              {viewLevel === 'dep' ? `DEPARTAMENTO: ${selectionValue}` :
               viewLevel === 'mun' ? `MUNICIPIO: ${selectionValue}` :
               `LISTADO EN ${selectionValue}`}
            </h2>
            {(userRole === 'alcaldia' || userRole === 'veeduria_dept') && <Badge className="bg-white/20 text-white border-none">SOLO LECTURA</Badge>}
            {(userRole === 'secretario' || userRole === 'veeduria_dept') && (
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" className="bg-white/10 text-white border-white/20 h-7 text-[9px] uppercase font-black" onClick={() => setViewLevel('selection')}>Cambiar Vista</Button>
              </div>
            )}
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50" />
            <Input placeholder="Filtrar por nombre o ID..." className="bg-white/10 border-white/20 text-white h-11 rounded-xl uppercase font-bold pl-10" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
        </div>
        <ScrollArea className="w-full">
          <div className="min-w-[2500px]">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  {formFields.map(f => <TableHead key={f} className="text-[10px] font-black uppercase text-primary px-4 py-4">{f}</TableHead>)}
                  {userRole !== 'alcaldia' && userRole !== 'veeduria_dept' && <TableHead className="text-center text-[10px] font-black uppercase bg-muted/80 sticky right-0 z-20">Mando</TableHead>}
                </TableRow>
              </TableHeader>
              {Object.entries(recordsByCommunity).map(([commName, members]) => (
                <TableBody key={commName}>
                   <TableRow className="bg-muted/20 hover:bg-muted/20">
                     <TableCell colSpan={formFields.length + 1} className="py-2 pl-8">
                       <div className="flex items-center gap-3">
                         <div className="bg-primary text-white p-1 rounded-md"><MapPin className="w-3.5 h-3.5" /></div>
                         <span className="font-black text-primary uppercase text-xs tracking-widest">{commName}</span>
                         <Badge variant="outline" className="bg-white font-bold text-[9px]">{members.length} REGISTROS</Badge>
                       </div>
                     </TableCell>
                   </TableRow>
                   {members.map(row => (
                    <TableRow key={row.id} className="group hover:bg-muted/5 h-16">
                      {formFields.map(f => (
                        <TableCell key={f} className="text-[11px] font-bold uppercase px-4 whitespace-nowrap">
                          {f.toUpperCase() === 'FAMILIA' ? <Badge variant="secondary" className="font-bold"># {(row as any)[f] || (row as any)[f.toUpperCase()] || "-"}</Badge> : ((row as any)[f] || (row as any)[f.toUpperCase()] || "-")}
                        </TableCell>
                      ))}
                      {userRole !== 'alcaldia' && userRole !== 'veeduria_dept' && (
                        <TableCell className="text-center sticky right-0 bg-white group-hover:bg-[#FDFDFD] z-20 shadow-[-4px_0_10px_rgba(0,0,0,0.05)]">
                          <div className="flex justify-center gap-2">
                            <Button variant="ghost" size="sm" onClick={() => router.push(`/dashboard/census?id=${row.id}`)} title="Editar Ficha"><Pencil className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="sm" onClick={() => setRecordToDelete(row)} title="Mover al Histórico"><UserX className="w-4 h-4 text-destructive" /></Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              ))}
              {Object.keys(recordsByCommunity).length === 0 && !isCensusLoading && (
                <TableBody>
                  <TableRow><TableCell colSpan={formFields.length + 1} className="h-40 text-center opacity-30 font-black uppercase text-xs tracking-widest">No se han detectado registros en esta jurisdicción</TableCell></TableRow>
                </TableBody>
              )}
            </Table>
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </Card>

      <AlertDialog open={!!recordToDelete} onOpenChange={() => setRecordToDelete(null)}>
        <AlertDialogContent className="rounded-3xl border-none shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-black text-primary uppercase flex items-center gap-2">
              <Archive className="w-6 h-6 text-amber-600" /> Mover al Resguardo Histórico
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm font-bold opacity-70">
              ¿Está seguro de retirar a <span className="text-primary font-black">{recordToDelete?.NOMBRES} {recordToDelete?.APELLIDOS}</span> del censo activo? 
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl font-bold">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={executeSoftDelete} className="bg-destructive text-white rounded-xl font-bold">Confirmar Retiro</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function ListadoCensalPage() {
  return (<Suspense fallback={<div className="h-screen flex items-center justify-center"><Loader2 className="animate-spin text-primary w-10 h-10" /></div>}><ListadoCensalContent /></Suspense>);
}
