
"use client";

import { useState, useEffect, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Search, 
  Loader2, 
  MapPin, 
  ArrowLeft, 
  Hospital,
  Users,
  Building2,
  ShieldCheck,
  FileDown,
  ChevronRight,
  Stethoscope,
  HeartPulse,
  Save,
  Wrench,
  Map as MapIcon,
  LayoutList
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFirestore, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { cn } from '@/lib/utils';
import { calculateAge, calculateVigencia, getIdentificationType, EPS_OPTIONS } from '@/lib/census-store';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * @fileOverview Control de Afiliación a EPS Territorial - Mando de Salud Zenú.
 * Orden Soberano: Vigencia, Familia #, Resguardo, Comunidad, Tipo ID, Documento, Nombres, Apellidos.
 * Restricción: Veedurías no pueden descargar información masiva.
 */

export default function EpsAffiliationPage() {
  const db = useFirestore();
  const router = useRouter();
  const { user } = useUser();
  const currentYear = calculateVigencia();
  const [isMounted, setIsMounted] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [selectedCommunity, setSelectedCommunity] = useState<string | null>(null);
  const [communitySearch, setCommunitySearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<any>(null);

  useEffect(() => {
    setIsMounted(true);
    const userData = localStorage.getItem('zenu_user');
    if (userData) {
      const parsed = JSON.parse(userData);
      setUserRole(parsed.role);
      if (parsed.role === 'gobernador' && parsed.community) {
        setSelectedCommunity(parsed.community);
      }
    }
  }, []);

  const censusQuery = useMemoFirebase(() => {
    if (!db || !isMounted || !user) return null;
    return collection(db, 'censusRecords');
  }, [db, isMounted, user]);
  const { data: censusData, isLoading: isCensusLoading } = useCollection(censusQuery);

  const accessQuery = useMemoFirebase(() => (db && user) ? collection(db, 'communityAccess') : null, [db, user]);
  const { data: accessData, isLoading: isAccessLoading } = useCollection(accessQuery);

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

  const epsRecords = useMemo(() => {
    if (!censusData) return [];
    let filtered = censusData;
    
    if (selectedCommunity && selectedCommunity !== 'Global') {
      const target = selectedCommunity.toUpperCase().trim();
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
      parentesco: r.PARENTESCO || "",
      eps: (r.EPS || "SIN ASIGNAR").toUpperCase().trim()
    })).filter(r => 
      `${r.nombres} ${r.apellidos}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.documento?.toString().includes(searchTerm)
    ).sort((a, b) => {
      const famA = parseInt(a.familia) || 999999;
      const famB = parseInt(b.familia) || 999999;
      return famA - famB;
    });
  }, [censusData, selectedCommunity, searchTerm, currentYear]);

  const groupedByEps = useMemo(() => {
    const groups: Record<string, any[]> = {};
    epsRecords.forEach(r => {
      if (!groups[r.eps]) groups[r.eps] = [];
      groups[r.eps].push(r);
    });
    return Object.entries(groups).sort((a, b) => a[0].localeCompare(b[0]));
  }, [epsRecords]);

  const handleUpdate = () => {
    if (!db || !editingId || !editData) return;
    setDocumentNonBlocking(doc(db, 'censusRecords', editingId), {
      ...editData,
      updatedAt: Date.now()
    }, { merge: true });
    toast({ title: "Información de Salud Actualizada" });
    setEditingId(null);
  };

  const handleExportGroup = async (epsName: string, records: any[]) => {
    if (userRole === 'veeduria_dept' || userRole === 'alcaldia') {
      toast({ variant: "destructive", title: "Acceso Denegado", description: "Las veedurías operan bajo el principio de Solo Lectura." });
      return;
    }
    try {
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet(`Salud - ${epsName}`);
      
      const headers = [
        "VIGENCIA", 
        "FAMILIA #",
        "RESGUARDO INDIGENA", 
        "COMUNIDAD INDIGENA", 
        "TIPO IDENTIFICACION", 
        "NUMERO DOCUMENTO", 
        "NOMBRES", 
        "APELLIDOS", 
        "PARENTESCO", 
        "EPS / ASEGURADORA"
      ];
      
      worksheet.addRow(headers);
      
      records.forEach(r => {
        worksheet.addRow([
          r.vigencia,
          r.familia,
          r.resguardo,
          r.comunidad,
          r.tipoId,
          r.documento,
          r.nombres,
          r.apellidos,
          r.parentesco,
          r.eps
        ]);
      });

      worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
      worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '228B22' } }; 
      worksheet.columns.forEach(col => col.width = 25);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `Reporte_Salud_Zenu_${epsName}_${selectedCommunity || 'Global'}_${currentYear}.xlsx`;
      link.click();
      toast({ title: `Planilla de ${epsName} Descargada` });
    } catch (e) { toast({ variant: "destructive", title: "Error en exportación" }); }
  };

  if (!isMounted || isAccessLoading || isCensusLoading) return <div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;

  const isVeeduria = userRole === 'alcaldia' || userRole === 'veeduria_dept';

  if (userRole === 'secretario' && !selectedCommunity && !searchTerm) {
    return (
      <div className="space-y-6 animate-in fade-in duration-500 pb-20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/dashboard"><Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10"><ArrowLeft className="w-6 h-6 text-primary" /></Button></Link>
            <div>
              <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><Hospital className="w-8 h-8" /> Afiliación a EPS Territorial</h1>
              <p className="text-muted-foreground font-semibold uppercase text-[10px] tracking-widest mt-1">Vigencia {currentYear} Automática • Acuerdo N°336 de 2014.</p>
            </div>
          </div>
        </div>

        <Card className="border-none shadow-2xl overflow-hidden bg-white rounded-[40px]">
          <div className="p-8 bg-primary text-white flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4"><div className="p-3 bg-white/10 rounded-2xl"><HeartPulse className="w-8 h-8 text-accent" /></div><div><h2 className="text-2xl font-black uppercase">Archivo de Salud Territorial</h2><p className="text-sm text-white/70">Mando Nacional de Salud.</p></div></div>
            <div className="relative w-full sm:w-80"><Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50" /><Input placeholder="Filtrar comunidad o municipio..." className="bg-white/10 border-white/20 text-white placeholder:text-white/40 pl-12 h-14 rounded-2xl font-bold uppercase" value={communitySearch} onChange={e => setCommunitySearch(e.target.value)} /></div>
          </div>
          <CardContent className="p-8">
            <ScrollArea className="h-[600px] pr-4">
              <div className="space-y-10">
                {Object.entries(groupedCommunities).map(([dep, muns]) => (
                  <div key={dep} className="space-y-6">
                    <div className="flex items-center gap-4">
                      <h3 className="text-sm font-black text-primary uppercase tracking-[0.3em] bg-primary/5 px-6 py-2 rounded-full border border-primary/10">{dep}</h3>
                      <div className="h-px bg-primary/10 flex-1" />
                    </div>
                    
                    {Object.entries(muns).map(([mun, comms]) => (
                      <div key={mun} className="space-y-4 pl-6">
                        <h4 className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-2 tracking-widest">
                          <MapIcon className="w-4 h-4 text-accent" /> {mun}
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          {comms.map((comm) => (
                            <Button 
                              key={comm.id} 
                              variant="outline" 
                              className="h-16 justify-between gap-4 bg-white border-muted-foreground/10 hover:border-primary rounded-xl px-4 group transition-all" 
                              onClick={() => setSelectedCommunity(comm.community)}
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
          <Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10" onClick={() => { if(userRole === 'secretario') setSelectedCommunity(null); else router.push('/dashboard'); }}><ArrowLeft className="w-6 h-6 text-primary" /></Button>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><Stethoscope className="w-8 h-8" /> Control de Afiliación EPS</h1>
            <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-1">{selectedCommunity} • Vigencia {currentYear} Automática.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Filtrar por nombre o ID..." className="pl-10 h-11 rounded-xl uppercase font-bold text-xs" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="space-y-8">
        {groupedByEps.map(([epsName, records]) => (
          <Card key={epsName} className="border-none shadow-xl overflow-hidden bg-white rounded-[40px]">
            <div className="p-6 bg-primary text-white flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/20 rounded-2xl"><Hospital className="w-8 h-8" /></div>
                <div>
                  <h2 className="text-xl font-black uppercase">{epsName}</h2>
                  <p className="text-[10px] font-bold uppercase opacity-70">Población Asegurada: {records.length} Comuneros</p>
                </div>
              </div>
              {!isVeeduria && (
                <Button onClick={() => handleExportGroup(epsName, records)} className="bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl h-10 px-6 shadow-md gap-2 border-2 border-white/20">
                  <FileDown className="w-4 h-4" /> Exportar Planilla {epsName}
                </Button>
              )}
            </div>
            <ScrollArea className="w-full">
              <div className="min-w-[1800px]">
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
                      <TableHead className="text-[10px] font-black uppercase">Parentesco</TableHead>
                      {!isVeeduria && <TableHead className="text-right text-[10px] font-black uppercase pr-8">Mando</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {records.map(r => (
                      <TableRow key={r.id} className="hover:bg-primary/5 h-16 group">
                        <TableCell className="pl-8 font-bold text-[10px]">{r.vigencia}</TableCell>
                        <TableCell><Badge variant="outline" className="font-bold"># {r.familia}</Badge></TableCell>
                        <TableCell className="text-[10px] font-black uppercase text-primary/70">{r.resguardo}</TableCell>
                        <TableCell className="text-[10px] font-black uppercase text-primary">{r.comunidad}</TableCell>
                        <TableCell className="text-[10px] font-bold">{r.tipoId}</TableCell>
                        <TableCell className="text-[10px] font-mono">{r.documento}</TableCell>
                        <TableCell className="text-[10px] font-black uppercase">{r.nombres}</TableCell>
                        <TableCell className="text-[10px] font-black uppercase">{r.apellidos}</TableCell>
                        <TableCell className="text-[10px] font-bold uppercase">{r.parentesco}</TableCell>
                        {!isVeeduria && (
                          <TableCell className="text-right pr-8">
                            <Button variant="ghost" size="icon" className="text-primary opacity-0 group-hover:opacity-100" onClick={() => {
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
        ))}

        {groupedByEps.length === 0 && !isCensusLoading && (
          <Card className="border-none shadow-xl bg-white rounded-[40px] p-20 text-center space-y-6">
            <div className="bg-primary/5 w-32 h-32 rounded-full flex items-center justify-center mx-auto border-4 border-primary/10">
              <Hospital className="w-16 h-16 text-primary opacity-40" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-primary uppercase">Mando de Salud</h2>
              <p className="text-muted-foreground font-medium max-w-md mx-auto">No se han localizado registros de salud en este territorio. Verifique los filtros de búsqueda.</p>
            </div>
          </Card>
        )}
      </div>

      <Dialog open={!!editingId} onOpenChange={() => setEditingId(null)}>
        <DialogContent className="rounded-3xl border-none shadow-2xl max-w-md">
          <DialogHeader className="bg-primary text-white p-6 -m-6 mb-6 rounded-t-3xl">
            <DialogTitle className="text-xl font-black uppercase">Actualizar Aseguradora (EPS)</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-muted/30 p-4 rounded-2xl">
              <p className="text-xs font-bold uppercase text-muted-foreground mb-1">Comunero</p>
              <p className="font-black text-sm text-primary uppercase">{editData?.NOMBRES} {editData?.APELLIDOS}</p>
            </div>
            <div className="space-y-2">
              <Label className="font-black uppercase text-[10px] text-primary">Nombre de la EPS</Label>
              <Select value={editData?.EPS || ''} onValueChange={v => setEditData({...editData, EPS: v})}>
                <SelectTrigger className="h-12 rounded-xl font-bold uppercase">
                  <SelectValue placeholder="..." />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  {EPS_OPTIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={handleUpdate} className="w-full bg-primary font-black h-14 rounded-2xl shadow-xl uppercase tracking-widest mt-4"><Save className="mr-2 w-5 h-5" /> Guardar Cambios</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
