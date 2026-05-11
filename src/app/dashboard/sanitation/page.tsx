
"use client";

import { useEffect, useState, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  Droplets, 
  MapPin, 
  ArrowLeft, 
  Loader2, 
  Search,
  Building2,
  FileDown,
  ShieldCheck,
  Users,
  ChevronRight,
  Waves,
  Wrench,
  Save,
  Map as MapIcon,
  Shield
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
import { 
  calculateAge, 
  calculateVigencia,
  getIdentificationType,
  AGUA_OPTIONS,
  EXCRETAS_OPTIONS,
  BASURAS_OPTIONS 
} from '@/lib/census-store';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';

/**
 * @fileOverview Saneamiento Territorial - Mando de Calidad de Vida Zenú.
 * Orden Soberano: Vigencia, Familia #, Resguardo, Comunidad, Tipo ID, Documento, Nombres, Apellidos.
 * Restricción: Veedurías no pueden descargar información masiva.
 */

export default function SanitationPage() {
  const db = useFirestore();
  const router = useRouter();
  const { user } = useUser();
  const currentYear = calculateVigencia();
  const [searchTerm, setSearchTerm] = useState('');
  const [isMounted, setIsMounted] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userCommunity, setUserCommunity] = useState<string | null>(null);
  const [selectedCommunityForSec, setSelectedCommunityForSec] = useState<string | null>(null);
  const [communitySearch, setCommunitySearch] = useState('');
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<any>(null);

  useEffect(() => {
    setIsMounted(true);
    const userDataStr = localStorage.getItem('zenu_user');
    if (userDataStr) {
      const userData = JSON.parse(userDataStr);
      setUserRole(userData.role);
      setUserCommunity(userData.community);
    } else {
      router.push('/login');
    }
  }, [router]);

  const accessQ = useMemoFirebase(() => (db && user) ? collection(db, 'communityAccess') : null, [db, user]);
  const { data: accessData, isLoading: loadingAccess } = useCollection(accessQ);

  const censusQ = useMemoFirebase(() => (db && user) ? collection(db, 'censusRecords') : null, [db, user]);
  const { data: censusData, isLoading: loadingCensus } = useCollection(censusQ);

  const groupedCommunities = useMemo(() => {
    if (!accessData) return {};
    const filtered = accessData.filter(a => 
      (a.community || "").toLowerCase().includes(communitySearch.toLowerCase()) ||
      (a.municipio || "").toLowerCase().includes(communitySearch.toLowerCase())
    );
    
    const groups: Record<string, Record<string, any[]>> = {};
    filtered.forEach(acc => {
      const dep = (acc.departamento || 'CÓRDOBA').toUpperCase();
      const mun = (acc.municipio || 'SIN MUNICIPIO').toUpperCase();
      if (!groups[dep]) groups[dep] = {};
      if (!groups[dep][mun]) groups[dep][mun] = [];
      groups[dep][mun].push(acc);
    });
    return groups;
  }, [accessData, communitySearch]);

  const activeCommunity = useMemo(() => {
    if (userRole === 'gobernador') return userCommunity;
    return selectedCommunityForSec;
  }, [userRole, userCommunity, selectedCommunityForSec]);

  const sanitationRecords = useMemo(() => {
    if (!censusData) return [];
    let filtered = censusData.filter(r => (r["PARENTESCO"] || "").toUpperCase() === 'JEFE DE FAMILIA');
    
    if (activeCommunity && activeCommunity !== 'Global') {
      const target = activeCommunity.toUpperCase().trim();
      filtered = filtered.filter(r => (r["COMUNIDAD INDIGENA"] || "").toUpperCase().trim() === target);
    }

    return filtered.map(r => ({
      id: r.id,
      vigencia: r["VIGENCIA"] || currentYear,
      resguardo: r["RESGUARDO INDIGENA"] || "RESGUARDO INDÍGENA ZENÚ ALTO SAN JORGE",
      comunidad: (r["COMUNIDAD INDIGENA"] || "").toString().toUpperCase(),
      familia: r.FAMILIA || "0",
      tipoId: r["TIPO IDENTIFICACION"] || "CC",
      documento: r["NUMERO DOCUMENTO"] || "",
      nombres: r.NOMBRES || "",
      apellidos: r.APELLIDOS || "",
      agua: r["FUENTE ABASTECIMIENTO AGUA"] || "NO REGISTRADO",
      excretas: r["SISTEMA DISPOSICION EXCRETAS"] || "NO REGISTRADO",
      basuras: r["DISPOSICION RESIDUOS SOLIDOS"] || "NO REGISTRADO"
    })).filter(r => 
      `${r.nombres} ${r.apellidos}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.documento?.toString().includes(searchTerm)
    ).sort((a, b) => {
      const famA = parseInt(a.familia) || 999999;
      const famB = parseInt(b.familia) || 999999;
      return famA - famB;
    });
  }, [censusData, activeCommunity, searchTerm, currentYear]);

  const handleExportExcel = async () => {
    if (!sanitationRecords.length) return;
    try {
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Calidad de Vida - Saneamiento');
      
      const headers = [
        "VIGENCIA", 
        "FAMILIA #",
        "RESGUARDO INDIGENA", 
        "COMUNIDAD INDIGENA", 
        "TIPO IDENTIFICACION", 
        "NUMERO DOCUMENTO", 
        "NOMBRES", 
        "APELLIDOS", 
        "FUENTE DE ABASTECIMIENTO DE AGUA", 
        "SISTEMA DE DISPOSICION DE EXCRETAS", 
        "DISPOSICION DE RESIDUOS SOLIDOS"
      ];
      
      worksheet.addRow(headers);
      
      sanitationRecords.forEach(r => {
        worksheet.addRow([
          r.vigencia,
          r.familia,
          r.resguardo,
          r.comunidad,
          r.tipoId,
          r.documento,
          r.nombres,
          r.apellidos,
          r.agua,
          r.excretas,
          r.basuras
        ]);
      });

      worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
      worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '115E59' } }; 
      worksheet.columns.forEach(col => col.width = 25);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `Reporte_Calidad_Vida_Zenu_${activeCommunity || 'Global'}_${currentYear}.xlsx`;
      link.click();
      toast({ title: "Reporte de Calidad de Vida Descargado" });
    } catch (e) { 
      toast({ variant: "destructive", title: "Error en la descarga" }); 
    }
  };

  const handleUpdate = () => {
    if (!db || !editingId || !editData) return;
    setDocumentNonBlocking(doc(db, 'censusRecords', editingId), {
      ...editData,
      updatedAt: Date.now()
    }, { merge: true });
    toast({ title: "Ficha Técnica Actualizada" });
    setEditingId(null);
  };

  if (!isMounted || loadingAccess || loadingCensus) return <div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;

  if (userRole === 'secretario' && !selectedCommunityForSec && !searchTerm) {
    return (
      <div className="space-y-8 animate-in fade-in duration-500 pb-20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/dashboard"><Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10"><ArrowLeft className="w-6 h-6 text-primary" /></Button></Link>
            <div>
              <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><Droplets className="w-8 h-8 text-cyan-600" /> Saneamiento Territorial</h1>
              <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-1">Vigencia {currentYear} Automática • Gestión Zenú.</p>
            </div>
          </div>
        </div>
        <Card className="border-none shadow-2xl overflow-hidden bg-white rounded-[40px]">
          <div className="p-8 bg-teal-800 text-white flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4"><div className="p-3 bg-white/10 rounded-2xl"><Waves className="w-8 h-8 text-white" /></div><div><h2 className="text-2xl font-black uppercase">Archivo de Calidad de Vida</h2><p className="text-sm text-white/70">Mando Geográfico Zenú.</p></div></div>
            <Input placeholder="Filtrar comunidad o municipio..." className="bg-white/10 border-white/20 text-white w-full md:w-80 h-14 rounded-2xl font-bold uppercase" value={communitySearch} onChange={e => setCommunitySearch(e.target.value)} />
          </div>
          <CardContent className="p-8">
            <ScrollArea className="h-[600px] pr-4">
              <div className="space-y-10">
                {Object.entries(groupedCommunities).map(([dep, muns]) => (
                  <div key={dep} className="space-y-6">
                    <div className="flex items-center gap-4">
                      <h3 className="text-sm font-black text-teal-900/40 uppercase tracking-[0.3em] bg-teal-50 px-6 py-2 rounded-full border border-teal-100">{dep}</h3>
                      <div className="h-px bg-teal-100 flex-1" />
                    </div>
                    
                    {Object.entries(muns).map(([mun, comms]) => (
                      <div key={mun} className="space-y-4 pl-6">
                        <h4 className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-2 tracking-widest">
                          <MapIcon className="w-4 h-4 text-teal-600" /> {mun}
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          {comms.map((comm) => (
                            <Button 
                              key={comm.id} 
                              variant="outline" 
                              className="h-16 justify-between gap-4 bg-white hover:border-teal-600 border-muted-foreground/10 rounded-xl px-4 group transition-all" 
                              onClick={() => setSelectedCommunityForSec(comm.community)}
                            >
                              <div className="flex items-center gap-4">
                                <div className="p-2 bg-muted rounded-lg group-hover:bg-teal-50 transition-colors"><MapPin className="w-5 h-5 text-teal-600 shrink-0" /></div>
                                <span className="font-black text-primary text-xs uppercase truncate text-left">{comm.community}</span>
                              </div>
                              <ChevronRight className="w-4 h-4 text-muted-foreground/30 group-hover:text-teal-600" />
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

  const isVeeduria = userRole === 'alcaldia' || userRole === 'veeduria_dept';

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10" onClick={() => { if(userRole === 'secretario') setSelectedCommunityForSec(null); else router.push('/dashboard'); }}><ArrowLeft className="w-6 h-6 text-primary" /></Button>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><Droplets className="w-8 h-8 text-cyan-600" /> Saneamiento Territorial</h1>
            <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-1">{activeCommunity} • Vigencia {currentYear} Automática.</p>
          </div>
        </div>
        <div className="flex gap-2">
          {!isVeeduria && (
            <Button onClick={handleExportExcel} className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl h-11 px-6 shadow-md">
              <FileDown className="w-4 h-4" /> Exportar Planilla Saneamiento
            </Button>
          )}
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Filtrar integrantes..." className="pl-10 h-11 rounded-xl uppercase font-bold text-xs" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
        </div>
      </div>

      <Card className="border-none shadow-2xl overflow-hidden bg-white rounded-[40px]">
        <div className={cn("p-6 text-white flex justify-between items-center", isVeeduria ? "bg-amber-700" : "bg-teal-800")}>
          <h2 className="text-xl font-black uppercase flex items-center gap-3"><Shield className="w-8 h-8" /> Calidad de Vida</h2>
          <Badge className="bg-white/20 border-white/40 text-white font-black">Vigencia {currentYear}</Badge>
        </div>
        <ScrollArea className="w-full">
          <div className="min-w-[2000px]">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="text-[10px] font-black uppercase py-4 pl-8">Vigencia</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Familia #</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Resguardo Indígena</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Comunidad Indígena</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Tipo ID</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Número Documento</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Nombres</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Apellidos</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Fuente de Abastecimiento de Agua</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Sistema de Disposición de Excretas</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Disposición de Residuos Sólidos</TableHead>
                  {!isVeeduria && <TableHead className="text-right text-[10px] font-black uppercase pr-8">Mando</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {sanitationRecords.map(r => (
                  <TableRow key={r.id} className="hover:bg-teal-50/30 h-16 group">
                    <TableCell className="pl-8 font-bold text-[10px]">{r.vigencia}</TableCell>
                    <TableCell><Badge variant="secondary" className="font-bold"># {r.familia}</Badge></TableCell>
                    <TableCell className="text-[10px] font-black uppercase text-primary/70">{r.resguardo}</TableCell>
                    <TableCell className="text-[10px] font-black uppercase text-primary">{r.comunidad}</TableCell>
                    <TableCell className="text-[10px] font-bold">{r.tipoId}</TableCell>
                    <TableCell className="text-[10px] font-mono">{r.documento}</TableCell>
                    <TableCell className="text-[10px] font-black uppercase">{r.nombres}</TableCell>
                    <TableCell className="text-[10px] font-black uppercase">{r.apellidos}</TableCell>
                    <TableCell className="text-[10px] font-bold uppercase">{r.agua}</TableCell>
                    <TableCell className="text-[10px] font-bold uppercase">{r.excretas}</TableCell>
                    <TableCell className="text-[10px] font-bold uppercase">{r.basuras}</TableCell>
                    {!isVeeduria && (
                      <TableCell className="text-right pr-8">
                        <Button variant="ghost" size="icon" className="text-teal-700 opacity-0 group-hover:opacity-100" onClick={() => {
                          const original = censusData?.find(d => d.id === r.id);
                          setEditData(original);
                          setEditingId(r.id);
                        }}><Wrench className="w-4 h-4" /></Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </Card>

      <Dialog open={!!editingId} onOpenChange={() => setEditingId(null)}>
        <DialogContent className="rounded-3xl border-none shadow-2xl max-w-2xl">
          <DialogHeader className="bg-teal-700 text-white p-6 -m-6 mb-6 rounded-t-3xl">
            <DialogTitle className="text-xl font-black uppercase flex items-center gap-3"><Waves className="w-6 h-6" /> Actualizar Servicios de {editData?.NOMBRES}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-6 py-4">
            <div className="space-y-2">
              <Label className="font-black uppercase text-[10px] text-teal-700">Fuente Abastecimiento Agua</Label>
              <Select value={editData?.["FUENTE ABASTECIMIENTO AGUA"] || ''} onValueChange={v => setEditData({...editData, ["FUENTE ABASTECIMIENTO AGUA"]: v})}>
                <SelectTrigger className="h-12 rounded-xl font-bold uppercase"><SelectValue placeholder="..." /></SelectTrigger>
                <SelectContent className="bg-white">{AGUA_OPTIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="font-black uppercase text-[10px] text-teal-700">Sistema Disposición Excretas</Label>
              <Select value={editData?.["SISTEMA DISPOSICION EXCRETAS"] || ''} onValueChange={v => setEditData({...editData, ["SISTEMA DISPOSICION EXCRETAS"]: v})}>
                <SelectTrigger className="h-12 rounded-xl font-bold uppercase"><SelectValue placeholder="..." /></SelectTrigger>
                <SelectContent className="bg-white">{EXCRETAS_OPTIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="font-black uppercase text-[10px] text-teal-700">Manejo Residuos Sólidos</Label>
              <Select value={editData?.["DISPOSICION RESIDUOS SOLIDOS"] || ''} onValueChange={v => setEditData({...editData, ["DISPOSICION RESIDUOS SOLIDOS"]: v})}>
                <SelectTrigger className="h-12 rounded-xl font-bold uppercase"><SelectValue placeholder="..." /></SelectTrigger>
                <SelectContent className="bg-white">{BASURAS_OPTIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={handleUpdate} className="w-full bg-teal-800 font-black h-14 rounded-2xl shadow-xl uppercase tracking-widest mt-4"><Save className="mr-2 w-5 h-5" /> Guardar Cambios</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
