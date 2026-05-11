
"use client";

import { useEffect, useState, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  AlertTriangle, 
  MapPin, 
  ArrowLeft, 
  Loader2, 
  Search,
  Building2,
  FileDown,
  ShieldAlert,
  Users,
  ChevronRight,
  AlertOctagon,
  Wrench,
  Save,
  Map as MapIcon,
  Building,
  Home,
  LayoutList,
  Globe,
  Landmark
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Link from 'next/link';
import { useFirestore, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { toast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { calculateAge, calculateVigencia, getIdentificationType, RIESGO_OPTIONS } from '@/lib/census-store';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';

/**
 * @fileOverview Gestión de Riesgo Territorial - Vulnerabilidades Multinivel.
 * Clasificación obligatoria por COMUNIDADES.
 * Acuerdo N°336 de 2014.
 */

export default function RiskZonesPage() {
  const db = useFirestore();
  const router = useRouter();
  const { user } = useUser();
  const currentYear = calculateVigencia();
  const [searchTerm, setSearchTerm] = useState('');
  const [communitySearch, setCommunitySearch] = useState('');
  const [isMounted, setIsMounted] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userCommunity, setUserCommunity] = useState<string | null>(null);
  const [userMunicipio, setUserMunicipio] = useState<string | null>(null);
  const [userDepartamento, setUserDepartamento] = useState<string | null>(null);
  
  const [viewType, setViewType] = useState<'selection' | 'general' | 'municipio' | 'comunidad'>('selection');
  const [selectedLocation, setSelectedLocation] = useState<string | null>(null);
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<any>(null);

  useEffect(() => {
    setIsMounted(true);
    const userDataStr = localStorage.getItem('zenu_user');
    if (userDataStr) {
      const userData = JSON.parse(userDataStr);
      setUserRole(userData.role);
      setUserCommunity(userData.community);
      setUserMunicipio(userData.municipio);
      setUserDepartamento(userData.departamento);
      
      if (userData.role === 'gobernador' && userData.community) {
        setViewType('comunidad');
        setSelectedLocation(userData.community.toUpperCase());
      } else if (userData.role === 'alcaldia' && userData.municipio) {
        setViewType('municipio');
        setSelectedLocation(userData.municipio.toUpperCase());
      } else if (userData.role === 'veeduria_dept' && userData.departamento) {
        setViewType('selection');
        setSelectedLocation(userData.departamento.toUpperCase());
      }
    } else {
      router.push('/login');
    }
  }, [router]);

  const accessQ = useMemoFirebase(() => (db && user) ? collection(db, 'communityAccess') : null, [db, user]);
  const { data: accessData, isLoading: loadingAccess } = useCollection(accessQ);

  const censusQ = useMemoFirebase(() => (db && user) ? collection(db, 'censusRecords') : null, [db, user]);
  const { data: censusData, isLoading: loadingCensus } = useCollection(censusQ);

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

  const risksByCommunity = useMemo(() => {
    if (!censusData || !isMounted) return {};

    let filtered = censusData.filter(r => 
      (r["ZONA DE RIESGO"] || "").toUpperCase().trim() === 'SI' && 
      (r["PARENTESCO"] || "").toUpperCase().trim() === 'JEFE DE FAMILIA'
    );
    
    if (viewType === 'comunidad' && selectedLocation) {
      const target = selectedLocation.toUpperCase().trim();
      filtered = filtered.filter(r => (r["COMUNIDAD INDIGENA"] || "").toUpperCase().trim() === target);
    } else if (viewType === 'municipio' && selectedLocation && accessData) {
      const targetMun = selectedLocation.toUpperCase().trim();
      const validCommunities = new Set(accessData.filter(a => (a.municipio || "").toUpperCase().trim() === targetMun).map(a => (a.community || "").toUpperCase().trim()));
      filtered = filtered.filter(r => validCommunities.has((r["COMUNIDAD INDIGENA"] || "").toUpperCase().trim()));
    } else if (userRole === 'veeduria_dept' && userDepartamento && accessData) {
       const validCommunities = new Set(accessData.filter(a => (a.departamento || "").toUpperCase().trim() === userDepartamento.toUpperCase().trim()).map(a => (a.community || "").toUpperCase().trim()));
      filtered = filtered.filter(r => validCommunities.has((r["COMUNIDAD INDIGENA"] || "").toUpperCase().trim()));
    }

    const term = searchTerm.toLowerCase().trim();
    const finalFiltered = filtered.filter(r => {
      if (!term) return true;
      return `${r.NOMBRES} ${r.APELLIDOS} ${r["NUMERO DOCUMENTO"]}`.toLowerCase().includes(term);
    });

    const groups: Record<string, any[]> = {};
    finalFiltered.forEach(r => {
      const commName = (r["COMUNIDAD INDIGENA"] || "SIN DEFINIR").toString().toUpperCase().trim();
      if (!groups[commName]) groups[commName] = [];
      groups[commName].push({
        id: r.id,
        vigencia: r["VIGENCIA"] || currentYear,
        resguardo: r["RESGUARDO INDIGENA"] || "ALTO SAN JORGE",
        comunidad: commName,
        familia: r.FAMILIA || "0",
        tipoId: r["TIPO IDENTIFICACION"] || "CC",
        documento: r["NUMERO DOCUMENTO"] || "",
        nombres: r.NOMBRES || "",
        apellidos: r.APELLIDOS || "",
        direccion: r.DIRECCION || "NO REGISTRADA",
        _famSort: parseInt(r.FAMILIA) || 999999
      });
    });

    Object.keys(groups).forEach(key => groups[key].sort((a, b) => a._famSort - b._famSort));
    return groups;
  }, [censusData, accessData, searchTerm, viewType, selectedLocation, isMounted, currentYear, userRole, userDepartamento]);

  const handleUpdate = () => {
    if (!db || !editingId || !editData) return;
    setDocumentNonBlocking(doc(db, 'censusRecords', editingId), { ...editData, updatedAt: Date.now() }, { merge: true });
    toast({ title: "Estado de Riesgo Actualizado" });
    setEditingId(null);
  };

  const handleExportExcel = async () => {
    const allRisks = Object.values(risksByCommunity).flat();
    if (allRisks.length === 0) return;
    try {
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Vulnerabilidades Zenú');
      
      const headers = ["VIGENCIA", "FAMILIA #", "RESGUARDO", "COMUNIDAD", "TIPO ID", "DOCUMENTO", "NOMBRES", "APELLIDOS", "DIRECCIÓN / VEREDA"];
      worksheet.addRow(headers);
      
      allRisks.forEach(r => {
        worksheet.addRow([r.vigencia, r.familia, r.resguardo, r.comunidad, r.tipoId, r.documento, r.nombres, r.apellidos, r.direccion]);
      });

      worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
      worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'BE123C' } }; 
      worksheet.columns.forEach(col => col.width = 25);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `Vulnerabilidades_Zenu_${selectedLocation || 'General'}_${currentYear}.xlsx`;
      link.click();
      toast({ title: "Reporte de Vulnerabilidad Descargado" });
    } catch (e) { toast({ variant: "destructive", title: "Error en descarga" }); }
  };

  if (!isMounted || loadingAccess || loadingCensus) return <div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;

  if ((userRole === 'secretario' || userRole === 'veeduria_dept') && viewType === 'selection') {
    return (
      <div className="space-y-8 animate-in fade-in duration-500 pb-20">
        <div className="flex items-center gap-4">
          <Link href="/dashboard"><Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10"><ArrowLeft className="w-6 h-6 text-primary" /></Button></Link>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><AlertTriangle className="w-8 h-8 text-rose-600" /> Vulnerabilidades</h1>
            <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-1">Archivo de Riesgo Territorial • Vigencia {currentYear}</p>
          </div>
        </div>

        <Card className="border-none shadow-2xl overflow-hidden bg-white rounded-[40px]">
          <div className="p-8 bg-rose-700 text-white flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-white/10 rounded-2xl"><AlertOctagon className="w-8 h-8" /></div>
              <div><h2 className="text-2xl font-black uppercase">Filtro Geográfico de Riesgo</h2><p className="text-sm text-white/70">Seleccione el nivel de supervisión.</p></div>
            </div>
            <Input placeholder="Filtrar comunidad o municipio..." className="bg-white/10 border-white/20 text-white w-full md:w-80 h-14 rounded-2xl font-bold uppercase" value={communitySearch} onChange={e => setCommunitySearch(e.target.value)} />
          </div>
          <CardContent className="p-8">
            <ScrollArea className="h-[600px] pr-4">
              <div className="space-y-10">
                {Object.entries(groupedCommunitiesSelection).map(([dep, muns]) => (
                  <div key={dep} className="space-y-6">
                    <div className="flex items-center gap-4">
                      <h3 className="text-sm font-black text-rose-900/40 uppercase tracking-[0.3em] bg-rose-50 px-6 py-2 rounded-full border border-rose-100">{dep}</h3>
                      <div className="h-px bg-rose-100 flex-1" />
                    </div>
                    
                    {Object.entries(muns).map(([mun, comms]) => (
                      <div key={mun} className="space-y-4 pl-6">
                        <div className="flex items-center justify-between">
                          <h4 className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-2 tracking-widest">
                            <MapIcon className="w-4 h-4 text-rose-600" /> {mun}
                          </h4>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => { setViewType('municipio'); setSelectedLocation(mun); }}
                            className="text-[9px] font-black text-rose-700 uppercase hover:bg-rose-50"
                          >
                            Ver Todo el Municipio
                          </Button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          {comms.map((comm) => (
                            <Button 
                              key={comm.id} 
                              variant="outline" 
                              className="h-16 justify-between gap-4 bg-white hover:border-rose-600 border-muted-foreground/10 rounded-xl px-4 group" 
                              onClick={() => { setViewType('comunidad'); setSelectedLocation(comm.community); }}
                            >
                              <div className="flex items-center gap-4">
                                <div className="p-2 bg-muted rounded-lg group-hover:bg-rose-50 transition-colors"><MapPin className="w-5 h-5 text-rose-700 shrink-0" /></div>
                                <span className="font-black text-primary text-xs uppercase truncate text-left">{comm.community}</span>
                              </div>
                              <ChevronRight className="w-4 h-4 text-muted-foreground/30 group-hover:text-rose-700" />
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
            onClick={() => { 
              if (userRole === 'secretario' || userRole === 'veeduria_dept') setViewType('selection'); 
              else router.push('/dashboard'); 
            }}
          >
            <ArrowLeft className="w-6 h-6 text-primary" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3">
              <AlertTriangle className="w-8 h-8 text-rose-600" /> Vulnerabilidades
            </h1>
            <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-1">
              Vigencia {currentYear} • {viewType === 'general' ? 'TODO EL RESGUARDO' : selectedLocation || 'TERRITORIO'}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {userRole !== 'alcaldia' && userRole !== 'veeduria_dept' && (
            <Button onClick={handleExportExcel} className="gap-2 bg-emerald-600 text-white font-black rounded-xl h-11 px-6 shadow-md">
              <FileDown className="w-4 h-4" /> Exportar Planilla
            </Button>
          )}
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Filtrar integrantes..." className="pl-10 h-11 rounded-xl uppercase font-bold text-xs" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
        </div>
      </div>

      <Card className="border-none shadow-2xl overflow-hidden bg-white rounded-[40px]">
        <div className={cn("p-6 text-white flex justify-between items-center", (userRole === 'alcaldia' || userRole === 'veeduria_dept') ? "bg-amber-700" : "bg-rose-700")}>
          <h2 className="text-xl font-black uppercase flex items-center gap-3">
            <AlertOctagon className="w-8 h-8" /> 
            {viewType === 'general' ? 'MAPA DE RIESGO NACIONAL' : 
             viewType === 'municipio' ? `RIESGO EN MUNICIPIO: ${selectedLocation}` :
             `RIESGO EN ${selectedLocation || 'TERRITORIO'}`}
          </h2>
          {(userRole === 'alcaldia' || userRole === 'veeduria_dept') && <Badge className="bg-white/20 text-white border-none">SOLO LECTURA</Badge>}
          {(userRole === 'secretario' || userRole === 'veeduria_dept') && (
            <div className="flex items-center gap-2">
              <Badge className="bg-white/20 text-white border-none uppercase text-[9px] font-black">{viewType}</Badge>
              <Button variant="outline" size="sm" className="bg-white/10 text-white border-white/20 h-7 text-[9px] uppercase font-black" onClick={() => setViewType('selection')}>Cambiar Vista</Button>
            </div>
          )}
        </div>
        <ScrollArea className="w-full">
          <div className="min-w-[1800px]">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="text-[10px] font-black uppercase py-4 pl-8">Vigencia</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Familia #</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Resguardo</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Comunidad Indígena</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Tipo ID</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Número Documento</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Nombres</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Apellidos</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Dirección / Vereda</TableHead>
                  {userRole !== 'alcaldia' && userRole !== 'veeduria_dept' && <TableHead className="text-right text-[10px] font-black uppercase pr-8">Mando</TableHead>}
                </TableRow>
              </TableHeader>
              {Object.entries(risksByCommunity).map(([commName, members]) => (
                <TableBody key={commName}>
                   <TableRow className="bg-rose-50/50 hover:bg-rose-50/50">
                     <TableCell colSpan={10} className="py-2 pl-8">
                       <div className="flex items-center gap-3">
                         <div className="bg-rose-600 text-white p-1 rounded-md"><AlertTriangle className="w-3.5 h-3.5" /></div>
                         <span className="font-black text-rose-700 uppercase text-xs tracking-widest">{commName}</span>
                         <Badge variant="outline" className="bg-white text-rose-600 border-rose-100 font-bold text-[9px]">{members.length} FAMILIAS EN RIESGO</Badge>
                       </div>
                     </TableCell>
                   </TableRow>
                   {members.map(r => (
                    <TableRow key={r.id} className="hover:bg-rose-50/20 h-16 group">
                      <TableCell className="pl-8 font-bold text-[10px]">{r.vigencia}</TableCell>
                      <TableCell><Badge className="bg-primary text-white font-black text-xs px-4 rounded-lg"># {r.familia}</Badge></TableCell>
                      <TableCell className="text-[10px] font-black uppercase text-primary/70">{r.resguardo}</TableCell>
                      <TableCell className="text-[10px] font-black uppercase text-primary">{r.comunidad}</TableCell>
                      <TableCell className="text-[10px] font-bold">{r.tipoId}</TableCell>
                      <TableCell className="text-[10px] font-mono">{r.documento}</TableCell>
                      <TableCell className="text-[10px] font-black uppercase">{r.nombres}</TableCell>
                      <TableCell className="text-[10px] font-black uppercase">{r.apellidos}</TableCell>
                      <TableCell className="text-[10px] font-bold uppercase">{r.direccion}</TableCell>
                      {userRole !== 'alcaldia' && userRole !== 'veeduria_dept' && (
                        <TableCell className="text-right pr-8">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => { setEditData(censusData?.find(d => d.id === r.id)); setEditingId(r.id); }}
                          >
                            <Wrench className="w-4 h-4 text-rose-700" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              ))}
              {Object.keys(risksByCommunity).length === 0 && !loadingCensus && (
                <TableBody>
                  <TableRow>
                    <TableCell colSpan={10} className="h-40 text-center opacity-30 font-black uppercase text-xs tracking-widest">No se han detectado familias en riesgo en esta jurisdicción</TableCell>
                  </TableRow>
                </TableBody>
              )}
            </Table>
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </Card>

      <Dialog open={!!editingId} onOpenChange={() => setEditingId(null)}>
        <DialogContent className="rounded-3xl border-none shadow-2xl max-w-md">
          <DialogHeader className="bg-rose-700 text-white p-6 -m-6 mb-6 rounded-t-3xl">
            <DialogTitle className="text-xl font-black uppercase flex items-center gap-3"><AlertOctagon className="w-6 h-6" /> Ficha de Riesgo Territorial</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-muted/30 p-4 rounded-2xl">
              <p className="text-xs font-bold uppercase text-muted-foreground mb-1">Jefe de Familia</p>
              <p className="font-black text-sm text-primary uppercase">{editData?.NOMBRES} {editData?.APELLIDOS}</p>
            </div>
            <div className="space-y-2">
              <Label className="font-black uppercase text-[10px] text-rose-700">Zona de Riesgo</Label>
              <Select value={editData?.["ZONA DE RIESGO"] || ''} onValueChange={v => setEditData({...editData, ["ZONA DE RIESGO"]: v})}>
                <SelectTrigger className="h-12 rounded-xl font-bold uppercase"><SelectValue placeholder="..." /></SelectTrigger>
                <SelectContent className="bg-white">{RIESGO_OPTIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="font-black uppercase text-[10px] text-rose-700">Dirección / Vereda</Label>
              <Input 
                value={editData?.DIRECCION || ''} 
                onChange={e => setEditData({...editData, DIRECCION: e.target.value.toUpperCase()})} 
                className="h-12 rounded-xl font-bold uppercase"
              />
            </div>
          </div>
          <Button onClick={handleUpdate} className="w-full bg-rose-700 font-black h-14 rounded-2xl shadow-xl uppercase tracking-widest mt-4"><Save className="mr-2 w-5 h-5" /> Guardar Estado Técnico</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
