
"use client";

import { useState, useMemo, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Baby, 
  Smile, 
  Zap, 
  User, 
  Users, 
  Heart, 
  FileSpreadsheet, 
  Loader2, 
  Search,
  MapPin,
  ArrowLeft,
  Building2,
  ChevronRight,
  Map,
  FileDown,
  Eye,
  LayoutList
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import Link from 'next/link';
import { useFirestore, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection } from 'firebase/firestore';
import { calculateAge, calculateVigencia, getIdentificationType } from '@/lib/census-store';
import { Input } from '@/components/ui/input';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

/**
 * @fileOverview Etapas del Desarrollo Humano - Análisis de Ciclos Vitales Territorial.
 * Orden Soberano: Vigencia, Familia #, Resguardo, Comunidad, Tipo ID, Documento, Nombres, Apellidos.
 * Restricción: Veedurías no pueden descargar información masiva.
 */

type AgeStage = {
  id: string;
  name: string;
  range: string;
  description: string;
  icon: any;
  color: string;
  bg: string;
  min: number;
  max: number;
};

const STAGES: AgeStage[] = [
  { id: 'primera_infancia', name: 'Primera Infancia', range: '0 a 5 años', description: 'Atención integral temprana.', icon: Baby, color: 'text-pink-600', bg: 'bg-pink-50', min: 0, max: 5 },
  { id: 'ninez', name: 'Niñez', range: '6 a 11 años', description: 'Etapa escolar y cultura.', icon: Smile, color: 'text-amber-600', bg: 'bg-amber-50', min: 6, max: 11 },
  { id: 'adolescencia', name: 'Adolescencia', range: '12 a 17 años', description: 'Identidad Zenú.', icon: Zap, color: 'text-indigo-600', bg: 'bg-indigo-50', min: 12, max: 17 },
  { id: 'juventud', name: 'Juventud', range: '18 a 28 años', description: 'Relevo generacional.', icon: User, color: 'text-emerald-600', bg: 'bg-emerald-50', min: 18, max: 28 },
  { id: 'adultez', name: 'Adultez', range: '29 a 59 años', description: 'Sustento del resguardo.', icon: Users, color: 'text-primary', bg: 'bg-primary/5', min: 29, max: 59 },
  { id: 'vejez', name: 'Vejez', range: '60+ años', description: 'Sabiduría ancestral.', icon: Heart, color: 'text-rose-600', bg: 'bg-rose-50', min: 60, max: 150 },
];

export default function DevelopmentStagesPage() {
  const db = useFirestore();
  const { user } = useUser();
  const currentYear = calculateVigencia();
  const [isMounted, setIsMounted] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [selectedCommunity, setSelectedCommunity] = useState<string | null>(null);
  const [communitySearch, setCommunitySearch] = useState('');
  const [activeStage, setActiveStage] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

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

  const processedData = useMemo(() => {
    if (!censusData || !accessData) return [];
    const activeCommunities = new Set(accessData.map(a => (a.community || "").toString().trim().toUpperCase()));
    let filtered = censusData.filter(r => {
      const comm = (r["COMUNIDAD INDIGENA"] || "").toString().trim().toUpperCase();
      return comm && activeCommunities.has(comm);
    });

    if (selectedCommunity && selectedCommunity !== 'Global') {
      const targetComm = selectedCommunity.trim().toUpperCase();
      filtered = filtered.filter(r => (r["COMUNIDAD INDIGENA"] || "").toString().trim().toUpperCase() === targetComm);
    }

    return filtered.map(r => {
      const birth = r["FECHA NACIMIENTO"] || r["FECHA DE NACIMIENTO"] || r["fechaNacimiento"];
      const age = birth ? calculateAge(birth) : (parseInt(r["EDAD"]) || 0);
      return { 
        ...r, 
        _age: age,
        "EDAD": age.toString(),
        "VIGENCIA": r["VIGENCIA"] || currentYear,
        "TIPO IDENTIFICACION": getIdentificationType(age),
        "FAMILIA": r["FAMILIA"] || "0"
      };
    }).sort((a, b) => {
      const famA = parseInt(a["FAMILIA"]) || 999999;
      const famB = parseInt(b["FAMILIA"]) || 999999;
      return famA - famB;
    });
  }, [censusData, accessData, selectedCommunity, currentYear]);

  const stats = useMemo(() => {
    return STAGES.map(stage => {
      const members = processedData.filter(r => r._age >= stage.min && r._age <= stage.max);
      return { ...stage, count: members.length, members: members };
    });
  }, [processedData]);

  const handleExportExcel = async (stage: any) => {
    if (userRole === 'veeduria_dept' || userRole === 'alcaldia') {
      toast({ variant: "destructive", title: "Acceso Denegado", description: "Las veedurías operan bajo el principio de Solo Lectura." });
      return;
    }
    if (!stage || !stage.members.length) {
      toast({ variant: "destructive", title: "Sin registros", description: "No hay comuneros en esta etapa para descargar." });
      return;
    }
    try {
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet(`Reporte ${stage.name}`);
      
      const headers = [
        "VIGENCIA", 
        "FAMILIA #",
        "RESGUARDO INDIGENA", 
        "COMUNIDAD INDIGENA", 
        "TIPO IDENTIFICACION", 
        "NUMERO DOCUMENTO", 
        "NOMBRES", 
        "APELLIDOS", 
        "EDAD",
        "ESCOLARIDAD"
      ];
      
      worksheet.addRow(headers);
      
      stage.members.forEach((r: any) => {
        worksheet.addRow([
          r.VIGENCIA,
          r.FAMILIA,
          r["RESGUARDO INDIGENA"] || "RESGUARDO INDÍGENA ZENÚ ALTO SAN JORGE",
          r["COMUNIDAD INDIGENA"],
          r["TIPO IDENTIFICACION"],
          r["NUMERO DOCUMENTO"],
          r.NOMBRES,
          r.APELLIDOS,
          r.EDAD,
          r.ESCOLARIDAD || "NO REGISTRADA"
        ]);
      });

      const headerColor = stage.id === 'adultez' ? '228B22' : 'BE123C'; 

      worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
      worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerColor } }; 
      worksheet.columns.forEach(col => col.width = 25);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `Reporte_${stage.name}_Zenu_${selectedCommunity || 'Global'}_${currentYear}.xlsx`;
      link.click();
      toast({ title: `Reporte de ${stage.name} Descargado` });
    } catch (e) { toast({ variant: "destructive", title: "Error en exportación" }); }
  };

  if (!isMounted || isAccessLoading || isCensusLoading) return <div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;

  const isVeeduria = userRole === 'alcaldia' || userRole === 'veeduria_dept';

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10" onClick={() => { 
            if (activeStage) setActiveStage(null);
            else if (userRole === 'secretario' && selectedCommunity) setSelectedCommunity(null); 
            else window.history.back(); 
          }}><ArrowLeft className="w-6 h-6 text-primary" /></Button>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><Baby className="w-8 h-8" /> Etapas del Desarrollo Humano</h1>
            <p className="text-muted-foreground font-semibold uppercase text-[10px] tracking-widest mt-1">Vigencia {currentYear} Automática • Análisis de Ciclos Vitales.</p>
          </div>
        </div>
        <div className="flex gap-2">
          {selectedCommunity && userRole === 'secretario' && <Button variant="outline" onClick={() => { setSelectedCommunity(null); setActiveStage(null); }} className="gap-2 border-primary text-primary font-bold rounded-xl h-11 px-6 shadow-sm"><Building2 className="w-4 h-4" /> Cambiar Comunidad</Button>}
          {activeStage && !isVeeduria && <Button onClick={() => handleExportExcel(stats.find(s => s.id === activeStage))} className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-11 px-6 rounded-xl shadow-lg"><FileDown className="w-4 h-4" /> Exportar Etapa Activa</Button>}
        </div>
      </div>

      {!selectedCommunity && userRole === 'secretario' ? (
        <Card className="border-none shadow-2xl overflow-hidden bg-white rounded-[40px]">
          <div className="p-8 bg-primary text-white flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4"><div className="p-3 bg-white/10 rounded-2xl"><MapPin className="w-8 h-8 text-accent" /></div><div><h2 className="text-2xl font-black uppercase">Ciclo Vital Territorial</h2><p className="text-sm text-white/70">Mando Nacional de Desarrollo.</p></div></div>
            <div className="relative w-full sm:w-80"><Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50" /><Input placeholder="Filtrar comunidad..." className="bg-white/10 border-white/20 text-white pl-12 h-14 rounded-2xl font-bold uppercase" value={communitySearch} onChange={e => setCommunitySearch(e.target.value)} /></div>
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
                          <Map className="w-4 h-4 text-accent" /> {mun}
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          {comms.map((comm) => (
                            <Button key={comm.id} variant="outline" className="h-16 justify-between gap-4 bg-white hover:border-primary border-muted-foreground/10 rounded-xl px-4 group" onClick={() => setSelectedCommunity(comm.community)}>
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
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {stats.map((stage) => (
              <Card 
                key={stage.id} 
                className={cn(
                  "border-none shadow-md cursor-pointer transition-all hover:scale-[1.03] overflow-hidden rounded-2xl relative",
                  activeStage === stage.id ? "ring-2 ring-primary ring-offset-4" : "",
                  stage.bg
                )}
                onClick={() => setActiveStage(stage.id)}
              >
                <CardContent className="p-6 text-center space-y-2">
                  <div className="flex justify-between items-center w-full">
                    <div className={cn("p-3 rounded-xl bg-white w-fit shadow-sm", stage.color)}>
                      <stage.icon className="w-6 h-6" />
                    </div>
                    {!isVeeduria && (
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className={cn("h-8 w-8 hover:bg-white/20 rounded-full", stage.color)}
                        onClick={(e) => { e.stopPropagation(); handleExportExcel(stage); }}
                        title={`Descargar Reporte de ${stage.name}`}
                      >
                        <FileDown className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                  <div className="pt-2">
                    <p className="text-[10px] font-black uppercase opacity-60 leading-none">{stage.name}</p>
                    <p className={cn("text-3xl font-black mt-1", stage.color)}>{stage.count}</p>
                  </div>
                  <Badge variant="outline" className="bg-white/50 font-bold border-none text-[8px] uppercase">{stage.range}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>

          {activeStage ? (
            <Card className="border-none shadow-2xl rounded-[40px] overflow-hidden bg-white animate-in slide-in-from-bottom-4 duration-500">
              <div className="p-6 bg-primary text-white flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-white/20 rounded-2xl">
                    {(() => {
                      const s = STAGES.find(s => s.id === activeStage);
                      const Icon = s?.icon || LayoutList;
                      return <Icon className="w-8 h-8" />;
                    })()}
                  </div>
                  <div>
                    <h2 className="text-xl font-black uppercase">Padrón de {STAGES.find(s => s.id === activeStage)?.name}</h2>
                    <p className="text-[10px] font-bold uppercase opacity-70">Territorio: {selectedCommunity} • Vigencia {currentYear}</p>
                  </div>
                </div>
                <div className="relative w-full sm:w-80">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50" />
                  <Input 
                    placeholder="Filtrar por nombre o documento..." 
                    className="bg-white/10 border-white/20 text-white h-11 rounded-xl uppercase font-bold pl-10" 
                    value={searchTerm} 
                    onChange={e => setSearchTerm(e.target.value)} 
                  />
                </div>
              </div>
              <ScrollArea className="w-full">
                <div className="min-w-[1600px]">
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
                        <TableHead className="text-[10px] font-black uppercase">Edad</TableHead>
                        <TableHead className="text-[10px] font-black uppercase">Escolaridad</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {stats.find(s => s.id === activeStage)?.members
                        .filter(m => `${m.NOMBRES} ${m.APELLIDOS} ${m["NUMERO DOCUMENTO"]}`.toLowerCase().includes(searchTerm.toLowerCase()))
                        .map((row) => (
                        <TableRow key={row.id} className="hover:bg-muted/5 transition-colors h-16 group">
                          <TableCell className="pl-8 font-bold text-[10px]">{row.VIGENCIA}</TableCell>
                          <TableCell><Badge variant="outline" className="font-bold"># {row.FAMILIA}</Badge></TableCell>
                          <TableCell className="text-[10px] font-black uppercase text-primary/70">{row["RESGUARDO INDIGENA"] || "ALTO SAN JORGE"}</TableCell>
                          <TableCell className="text-[10px] font-black uppercase text-primary">{row["COMUNIDAD INDIGENA"]}</TableCell>
                          <TableCell className="text-[10px] font-bold">{row["TIPO IDENTIFICACION"]}</TableCell>
                          <TableCell className="text-[10px] font-mono">{row["NUMERO DOCUMENTO"]}</TableCell>
                          <TableCell className="text-[10px] font-black uppercase">{row.NOMBRES}</TableCell>
                          <TableCell className="text-[10px] font-black uppercase">{row.APELLIDOS}</TableCell>
                          <TableCell className="text-[10px] font-black"><Badge className="bg-primary/10 text-primary border-none">{row.EDAD} AÑOS</Badge></TableCell>
                          <TableCell className="text-[10px] font-bold uppercase">{row.ESCOLARIDAD || "NINGUNA"}</TableCell>
                        </TableRow>
                      ))}
                      {stats.find(s => s.id === activeStage)?.members.length === 0 && (
                        <TableRow><TableCell colSpan={10} className="h-40 text-center opacity-30 font-black uppercase text-xs">Sin registros en esta etapa</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>
            </Card>
          ) : (
            <Card className="border-none shadow-xl bg-white rounded-[40px] p-20 text-center space-y-6">
              <div className="bg-primary/5 w-32 h-32 rounded-full flex items-center justify-center mx-auto border-4 border-primary/10">
                <LayoutList className="w-16 h-16 text-primary opacity-40" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-black text-primary uppercase">Mando de Ciclos Vitales</h2>
                <p className="text-muted-foreground font-medium max-w-md mx-auto">Seleccione una de las etapas superiores para auditar el padrón nominal o descargue el reporte individual de cada etapa.</p>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
