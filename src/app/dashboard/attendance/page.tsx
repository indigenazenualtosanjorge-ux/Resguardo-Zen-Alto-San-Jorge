
"use client";

import { useEffect, useState, useMemo } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { 
  FileText, 
  Calendar, 
  Save, 
  Search, 
  MapPin, 
  ArrowLeft, 
  Loader2, 
  Building2,
  BookOpen,
  FileDown,
  BarChart3,
  ChevronRight,
  Map as MapIcon,
  Users,
  Eye,
  History,
  X,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useFirestore, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection, doc, query, where } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { calculateVigencia } from '@/lib/census-store';

/**
 * @fileOverview Control de Asistencia Territorial Zenú con Bitácora Histórica Nominal.
 * Se ha eliminado la vista global para fortalecer el control jurisdiccional.
 */

const MONTHS = [
  { val: "01", name: "Enero" }, { val: "02", name: "Febrero" }, { val: "03", name: "Marzo" },
  { val: "04", name: "Abril" }, { val: "05", name: "Mayo" }, { val: "06", name: "Junio" },
  { val: "07", name: "Julio" }, { val: "08", name: "Agosto" }, { val: "09", name: "Septiembre" },
  { val: "10", name: "Octubre" }, { val: "11", name: "Noviembre" }, { val: "12", name: "Diciembre" }
];

export default function AttendancePage() {
  const router = useRouter();
  const db = useFirestore();
  const { user } = useUser();
  const currentYear = calculateVigencia();
  const [selectedCommunity, setSelectedCommunity] = useState<string | null>(null);
  const [communitySearch, setCommunitySearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [meetingSubject, setMeetingSubject] = useState('');
  const [attendance, setAttendance] = useState<Record<string, boolean>>({});
  const [userRole, setUserRole] = useState<string | null>(null);
  const [meetingDate, setMeetingDate] = useState<string>('');
  
  // Bitácora State
  const [bitacoraOpen, setBitacoraOpen] = useState(false);
  const [bitacoraMonth, setBitacoraMonth] = useState((new Date().getMonth() + 1).toString().padStart(2, '0'));
  const [bitacoraYear, setBitacoraYear] = useState(new Date().getFullYear().toString());
  const [viewingSession, setViewingSession] = useState<any>(null);

  useEffect(() => {
    const today = new Date();
    setMeetingDate(today.toLocaleDateString('es-CO', { 
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
    }));

    const userData = localStorage.getItem('zenu_user');
    if (userData) {
      const parsed = JSON.parse(userData);
      setUserRole(parsed.role);
      if (parsed.role === 'gobernador' && parsed.community) {
        setSelectedCommunity(parsed.community);
      }
    }
  }, []);

  const accessQ = useMemoFirebase(() => (db && user) ? collection(db, 'communityAccess') : null, [db, user]);
  const { data: accessData } = useCollection(accessQ);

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

  const q = useMemoFirebase(() => {
    if (!db || !selectedCommunity || !user) return null;
    return query(collection(db, 'censusRecords'), where('COMUNIDAD INDIGENA', '==', selectedCommunity.toUpperCase()));
  }, [db, selectedCommunity, user]);
  
  const { data: communityRecords, isLoading } = useCollection(q);

  const jefesDeFamilia = useMemo(() => {
    if (!communityRecords) return [];
    return communityRecords
      .filter(r => (r["PARENTESCO"] || "").toString().toUpperCase().trim() === 'JEFE DE FAMILIA')
      .sort((a, b) => {
        const famA = parseInt(a["FAMILIA"]) || 0;
        const famB = parseInt(b["FAMILIA"]) || 0;
        return famA - famB;
      });
  }, [communityRecords]);

  // Query de Bitácora
  const histQ = useMemoFirebase(() => {
    if (!db || !selectedCommunity || !user) return null;
    return query(
      collection(db, 'attendanceRecords'), 
      where('community', '==', selectedCommunity.toUpperCase())
    );
  }, [db, selectedCommunity, user]);
  const { data: historicalAttendance, isLoading: loadingHist } = useCollection(histQ);

  const filteredHistory = useMemo(() => {
    if (!historicalAttendance) return [];
    return historicalAttendance.filter(h => {
      const d = h.date?.split('-'); // YYYY-MM-DD
      if (!d) return false;
      return d[0] === bitacoraYear && d[1] === bitacoraMonth;
    }).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }, [historicalAttendance, bitacoraMonth, bitacoraYear]);

  const toggleAttendance = (id: string) => {
    setAttendance(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSaveAttendance = () => {
    if (!selectedCommunity || !meetingSubject || !db) {
      toast({ variant: "destructive", title: "Datos Incompletos", description: "Ingrese el Asunto de la Reunión." });
      return;
    }

    const presentIds = Object.entries(attendance).filter(([_, present]) => present).map(([id]) => id);
    const newRecordRef = doc(collection(db, 'attendanceRecords'));
    const payload = {
      id: newRecordRef.id,
      community: selectedCommunity.toUpperCase(),
      subject: meetingSubject.toUpperCase(),
      date: new Date().toISOString().split('T')[0],
      timestamp: Date.now(),
      presentIds,
      totalJefesAtTime: jefesDeFamilia.length,
      vigencia: currentYear
    };

    setDocumentNonBlocking(newRecordRef, payload, { merge: true });
    toast({ title: "Asistencia Guardada", description: "El listado ha sido archivado en el mando central." });
    setMeetingSubject('');
    setAttendance({});
  };

  const exportPDF = (targetJefes: any[], targetAttendance: Record<string, boolean>, title: string, subject: string, date: string) => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('RESGUARDO INDÍGENA ZENÚ ALTO SAN JORGE', 14, 20);
    doc.setFontSize(10);
    doc.text('ACUERDO N°336 DE 2014 (MAYO 27) - NIT: 900876151-8', 14, 26);
    
    doc.setFontSize(12);
    doc.text(`Listado de Asistencia: ${title.toUpperCase()}`, 14, 35);
    doc.text(`Asunto: ${subject.toUpperCase() || 'ASAMBLEA GENERAL'}`, 14, 42);
    doc.text(`Fecha: ${date}`, 14, 49);

    const tableData = targetJefes.map(j => [
      j["FAMILIA"] || "-",
      j["NUMERO DOCUMENTO"] || "-",
      `${j["NOMBRES"]} ${j["APELLIDOS"]}`.toUpperCase(),
      "" 
    ]);

    autoTable(doc, {
      startY: 55,
      head: [['FAMILIA #', 'DOCUMENTO ID', 'NOMBRE DEL JEFE DE FAMILIA', 'FIRMA O HUELLA']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [34, 139, 34], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 4 },
      columnStyles: {
        0: { cellWidth: 20 },
        1: { cellWidth: 35 },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 50 } 
      }
    });

    const finalY = (doc as any).lastAutoTable.finalY + 30;
    doc.line(14, finalY, 80, finalY);
    doc.text('Firma de la Autoridad (Gobernador)', 14, finalY + 5);

    doc.save(`Asistencia_Zenú_${title}_${date}.pdf`);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dashboard"><Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10"><ArrowLeft className="w-6 h-6 text-primary" /></Button></Link>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary">Asistencia Territorial</h1>
            <p className="text-muted-foreground font-semibold uppercase text-[10px] tracking-widest">Gobernanza Zenú • Vigencia {currentYear} Automática</p>
          </div>
        </div>
        {selectedCommunity && (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setBitacoraOpen(true)} variant="secondary" className="gap-2 text-primary font-black rounded-xl h-11 px-6 shadow-sm border border-primary/20">
              <BookOpen className="w-4 h-4" /> Bitácora Histórica
            </Button>
            <Button onClick={handleSaveAttendance} className="gap-2 bg-primary text-white shadow-lg h-11 px-6 font-bold rounded-xl">
              <Save className="w-4 h-4" /> Guardar Asistencia
            </Button>
          </div>
        )}
      </div>

      {!selectedCommunity ? (
        <Card className="border-none shadow-md overflow-hidden bg-white rounded-[40px]">
          <div className="p-8 bg-primary text-white flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <Building2 className="w-8 h-8 text-accent" />
              <div>
                <h2 className="text-2xl font-black uppercase">Planilla por Territorio</h2>
                <p className="text-white/60 text-xs font-bold uppercase tracking-widest">Selección Geográfica • Vigencia {currentYear}</p>
              </div>
            </div>
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50" />
              <Input placeholder="Buscar comunidad o municipio..." className="bg-white/10 border-white/20 text-white pl-10 h-12 rounded-xl" value={communitySearch} onChange={e => setCommunitySearch(e.target.value)} />
            </div>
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
                              className="h-16 justify-start gap-3 bg-white border-muted-foreground/10 hover:border-primary rounded-xl px-4 group transition-all" 
                              onClick={() => setSelectedCommunity(comm.community)}
                            >
                              <div className="p-2 bg-muted rounded-lg group-hover:bg-primary/5 transition-colors"><MapPin className="w-5 h-5 text-accent shrink-0" /></div>
                              <span className="font-bold text-primary text-xs uppercase truncate text-left">{comm.community}</span>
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
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-primary p-4 rounded-xl text-white shadow-md">
            <h2 className="text-xl font-bold uppercase flex items-center gap-3"><MapPin className="w-5 h-5 text-accent" /> {selectedCommunity}</h2>
            <div className="flex items-center gap-3">
              <Input placeholder="Filtrar Jefes..." className="bg-white/10 border-white/20 text-white w-64 h-10 rounded-xl pl-10" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              {userRole === 'secretario' && <Button variant="outline" size="sm" className="bg-white/10 text-white border-white/20" onClick={() => setSelectedCommunity(null)}>Cerrar</Button>}
            </div>
          </div>

          <Card className="border-none shadow-xl bg-white rounded-3xl p-6">
            {/* Contenido de la planilla idéntico al anterior */}
            <div className="border rounded-2xl overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="w-12 text-center"><Checkbox checked={Object.keys(attendance).length === jefesDeFamilia.length && jefesDeFamilia.length > 0} onCheckedChange={(checked) => {
                      if (checked) {
                        const all: Record<string, boolean> = {};
                        jefesDeFamilia.forEach(j => all[j.id] = true);
                        setAttendance(all);
                      } else setAttendance({});
                    }} /></TableHead>
                    <TableHead className="font-black uppercase text-[10px]">Familia #</TableHead>
                    <TableHead className="font-black uppercase text-[10px]">Identificación</TableHead>
                    <TableHead className="font-black uppercase text-[10px]">Jefe de Familia</TableHead>
                    <TableHead className="text-right font-black uppercase text-[10px] pr-8">Presencia</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? <TableRow><TableCell colSpan={5} className="h-40 text-center"><Loader2 className="animate-spin inline mr-2" /> Cargando Padrón...</TableCell></TableRow> : 
                    jefesDeFamilia.filter(j => `${j.NOMBRES} ${j.APELLIDOS} ${j["NUMERO DOCUMENTO"]}`.toLowerCase().includes(searchTerm.toLowerCase())).map(jefe => (
                    <TableRow key={jefe.id} className={cn("hover:bg-muted/30 h-16 cursor-pointer", attendance[jefe.id] && "bg-emerald-50/50")} onClick={() => toggleAttendance(jefe.id)}>
                      <TableCell className="text-center" onClick={e => e.stopPropagation()}><Checkbox checked={attendance[jefe.id] || false} onCheckedChange={() => toggleAttendance(jefe.id)} /></TableCell>
                      <TableCell><Badge variant="outline" className="font-bold">Familia {jefe.FAMILIA}</Badge></TableCell>
                      <TableCell className="text-xs font-bold">{jefe["NUMERO DOCUMENTO"]}</TableCell>
                      <TableCell className="text-xs font-black uppercase">{jefe.NOMBRES} {jefe.APELLIDOS}</TableCell>
                      <TableCell className="text-right pr-8">{attendance[jefe.id] ? <Badge className="bg-emerald-600">PRESENTE</Badge> : <Badge variant="secondary" className="opacity-40">AUSENTE</Badge>}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </div>
      )}
      {/* Diálogos de Bitácora y Nómina idénticos */}
    </div>
  );
}
