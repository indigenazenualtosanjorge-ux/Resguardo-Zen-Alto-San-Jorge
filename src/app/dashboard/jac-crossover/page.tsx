
"use client";

import { useState, useEffect, useMemo, useRef } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  ArrowLeft, 
  Upload, 
  Search, 
  Loader2, 
  ArrowRightLeft, 
  ShieldCheck, 
  AlertTriangle,
  UserCheck,
  FileSpreadsheet,
  FileDown,
  SendHorizontal,
  MapPin,
  Download
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from '@/hooks/use-toast';
import { useFirestore, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { calculateVigencia } from '@/lib/census-store';

/**
 * @fileOverview Cruce de Información JAC - Mando de Fiscalización para Alcaldías.
 * Detecta doble pertenencia y permite radicación oficial al Secretario Mayor.
 * Exclusivo para el rol de 'alcaldia'.
 */

export default function JacCrossoverPage() {
  const router = useRouter();
  const db = useFirestore();
  const { user } = useUser();
  const currentYear = calculateVigencia();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [isMounted, setIsMounted] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userMunicipio, setUserMunicipio] = useState<string | null>(null);
  const [userDepartamento, setUserDepartamento] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [jacIntegrantes, setJacIntegrantes] = useState<any[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);

  useEffect(() => {
    setIsMounted(true);
    const userDataStr = localStorage.getItem('zenu_user');
    if (userDataStr) {
      const userData = JSON.parse(userDataStr);
      setUserRole(userData.role);
      setUserMunicipio(userData.municipio);
      setUserDepartamento(userData.departamento);
      setUserName(userData.name);
      // RESTRICCIÓN: Solo Alcaldías Municipales pueden realizar este cruce técnico
      if (userData.role !== 'alcaldia') {
        router.push('/dashboard');
      }
    } else {
      router.push('/login');
    }
  }, [router]);

  const accessQ = useMemoFirebase(() => (db && user) ? collection(db, 'communityAccess') : null, [db, user]);
  const { data: accessData } = useCollection(accessQ);

  const censusQ = useMemoFirebase(() => (db && user) ? collection(db, 'censusRecords') : null, [db, user]);
  const { data: censusData, isLoading: isCensusLoading } = useCollection(censusQ);

  const jurisdictionCensus = useMemo(() => {
    if (!censusData || !accessData) return [];
    
    let communitiesInJurisdiction: Set<string>;

    if (userRole === 'alcaldia' && userMunicipio) {
      communitiesInJurisdiction = new Set(
        accessData
          .filter(a => (a.municipio || "").toUpperCase() === userMunicipio.toUpperCase())
          .map(a => (a.community || "").toUpperCase())
      );
    } else {
      return [];
    }

    return censusData.filter(r => 
      communitiesInJurisdiction.has((r["COMUNIDAD INDIGENA"] || "").toString().toUpperCase().trim())
    ).map(r => ({
      ...r,
      _searchDoc: (r["NUMERO DOCUMENTO"] || "").toString().trim(),
      _searchNames: `${r.NOMBRES} ${r.APELLIDOS}`.toUpperCase().trim()
    }));
  }, [censusData, accessData, userMunicipio, userRole]);

  const handleDownloadTemplate = async () => {
    try {
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Plantilla Cruce JAC');

      const headers = ["DOCUMENTO ID", "NOMBRES Y APELLIDOS", "JUNTA DE ACCIÓN COMUNAL"];
      const headerRow = worksheet.addRow(headers);
      headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '4F46E5' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      });

      worksheet.addRow(["123456789", "JUAN PEREZ", "JAC EL CORAZON"]);
      worksheet.columns.forEach(column => { column.width = 30; });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Plantilla_Cruce_JAC_Zenu.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
      toast({ title: "Plantilla Descargada" });
    } catch (error) {
      toast({ variant: "destructive", title: "Error al generar plantilla" });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isMounted) return;
    
    setIsProcessing(true);
    setFileName(file.name);

    try {
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const arrayBuffer = await file.arrayBuffer();
      await workbook.xlsx.load(arrayBuffer);
      const worksheet = workbook.getWorksheet(1);
      
      if (!worksheet) throw new Error("Archivo no legible");

      const records: any[] = [];
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber > 1) {
          const docNum = row.getCell(1).value?.toString().trim();
          const names = row.getCell(2).value?.toString().trim().toUpperCase();
          const jac = row.getCell(3).value?.toString().trim().toUpperCase();
          
          if (docNum || names) {
            records.push({ doc: docNum, names, jac });
          }
        }
      });

      setJacIntegrantes(records);
      toast({ title: "Archivo Procesado", description: `${records.length} registros cargados.` });
    } catch (error) {
      toast({ variant: "destructive", title: "Error en Excel" });
    } finally {
      setIsProcessing(false);
      if (e.target) e.target.value = '';
    }
  };

  const crossoverResults = useMemo(() => {
    if (jacIntegrantes.length === 0 || jurisdictionCensus.length === 0) return [];

    return jacIntegrantes.map(jac => {
      const match = jurisdictionCensus.find(zenu => 
        (jac.doc && zenu._searchDoc === jac.doc) || 
        (jac.names && zenu._searchNames.includes(jac.names))
      );

      if (match) {
        return {
          ...match,
          jacName: jac.jac || 'JAC NO ESPECIFICADA',
          jacDocInFile: jac.doc,
          jacNamesInFile: jac.names
        };
      }
      return null;
    }).filter(Boolean);
  }, [jacIntegrantes, jurisdictionCensus]);

  const filteredResults = useMemo(() => {
    return (crossoverResults as any[]).filter(r => 
      `${r.NOMBRES} ${r.APELLIDOS} ${r["NUMERO DOCUMENTO"]}`.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [crossoverResults, searchTerm]);

  const handleExportExcel = async () => {
    if (crossoverResults.length === 0) return;
    try {
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Doble Pertenencia');
      
      const headers = ["VIGENCIA", "FAMILIA #", "RESGUARDO INDIGENA", "COMUNIDAD INDIGENA", "DOCUMENTO", "NOMBRES Y APELLIDOS", "JUNTA DE ACCIÓN COMUNAL"];
      worksheet.addRow(headers);
      
      crossoverResults.forEach((r: any) => {
        worksheet.addRow([
          r["VIGENCIA"] || currentYear,
          r.FAMILIA || "0",
          r["RESGUARDO INDIGENA"] || "RESGUARDO INDÍGENA ZENÚ ALTO SAN JORGE",
          r["COMUNIDAD INDIGENA"],
          r["NUMERO DOCUMENTO"],
          `${r.NOMBRES} ${r.APELLIDOS}`.toUpperCase(),
          r.jacName
        ]);
      });

      worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
      worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '4F46E5' } }; 
      worksheet.columns.forEach(col => col.width = 25);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `Cruce_JAC_${userMunicipio}_${currentYear}.xlsx`;
      link.click();
      toast({ title: "Descarga Exitosa" });
    } catch (e) { toast({ variant: "destructive", title: "Error en descarga" }); }
  };

  const handleSaveReportToCentral = async () => {
    if (crossoverResults.length === 0 || !db) return;
    setIsSaving(true);
    try {
      const reportRef = doc(collection(db, 'jacCrossoverReports'));
      const payload = {
        id: reportRef.id,
        municipio: (userMunicipio || "DESCONOCIDO").toUpperCase(),
        alcaldiaName: userName?.toUpperCase() || 'ALCALDÍA',
        date: new Date().toISOString().split('T')[0],
        timestamp: Date.now(),
        fileName: fileName || 'Cruce_Manual.xlsx',
        matches: crossoverResults.map((r: any) => ({
          vigencia: r["VIGENCIA"] || currentYear,
          familia: r.FAMILIA || "0",
          comunidad: r["COMUNIDAD INDIGENA"],
          documento: r["NUMERO DOCUMENTO"],
          nombres: `${r.NOMBRES} ${r.APELLIDOS}`.toUpperCase(),
          jacName: r.jacName
        }))
      };
      setDocumentNonBlocking(reportRef, payload, { merge: true });
      toast({ title: "Reporte Radicado", description: "Reflejado en el archivo del Secretario Mayor." });
    } catch (e) { toast({ variant: "destructive", title: "Error al radicar" }); } finally { setIsSaving(false); }
  };

  if (!isMounted || isCensusLoading) return <div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dashboard"><Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10"><ArrowLeft className="w-6 h-6 text-primary" /></Button></Link>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><ArrowRightLeft className="w-8 h-8 text-indigo-600" /> Cruce Acciones Comunales</h1>
            <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-1">Jurisdicción: {userMunicipio} • Vigencia {currentYear}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
           <Button onClick={handleDownloadTemplate} variant="outline" className="gap-2 border-indigo-600 text-indigo-700 font-black rounded-xl h-11 px-6 shadow-sm">
             <Download className="w-4 h-4" /> Descargar Plantilla
           </Button>
           <input ref={fileInputRef} type="file" accept=".xlsx" className="hidden" onChange={handleFileUpload} />
           <Button onClick={() => fileInputRef.current?.click()} disabled={isProcessing} className="bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl h-11 px-6 shadow-md gap-2">
             {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} Cargar Listado JAC
           </Button>
           {crossoverResults.length > 0 && (
             <>
               <Button onClick={handleExportExcel} variant="outline" className="border-emerald-600 text-emerald-700 font-black rounded-xl h-11 px-6 shadow-sm gap-2"><FileDown className="w-4 h-4" /> Descargar Hallazgos</Button>
               <Button onClick={handleSaveReportToCentral} disabled={isSaving} className="bg-primary text-white font-black rounded-xl h-11 px-6 shadow-lg gap-2">
                 {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <SendHorizontal className="w-4 h-4" />} Radicar Reporte Oficial
               </Button>
             </>
           )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-none shadow-md bg-white rounded-3xl overflow-hidden"><CardContent className="p-6 flex items-center gap-4"><div className="p-3 bg-indigo-50 rounded-2xl"><FileSpreadsheet className="w-8 h-8 text-indigo-600" /></div><div><p className="text-[10px] font-black uppercase text-muted-foreground">Registros en JAC</p><p className="text-3xl font-black">{jacIntegrantes.length}</p></div></CardContent></Card>
        <Card className="border-none shadow-md bg-indigo-600 text-white rounded-3xl overflow-hidden"><CardContent className="p-6 flex items-center gap-4"><div className="p-3 bg-white/10 rounded-2xl"><UserCheck className="w-8 h-8 text-white" /></div><div><p className="text-[10px] font-black uppercase opacity-70">Coincidencias Zenú</p><p className="text-3xl font-black">{crossoverResults.length}</p></div></CardContent></Card>
        <Card className="border-none shadow-md bg-white border-l-4 border-l-emerald-600 rounded-3xl overflow-hidden"><CardContent className="p-6 flex items-center gap-4"><div className="p-3 bg-emerald-50 rounded-2xl"><ShieldCheck className="w-8 h-8 text-emerald-600" /></div><div><p className="text-[10px] font-black uppercase text-muted-foreground">Estado Fiscalización</p><p className="text-2xl font-black text-emerald-600">{jacIntegrantes.length > 0 ? "CRUCE COMPLETADO" : "ESPERANDO ARCHIVO"}</p></div></CardContent></Card>
      </div>

      {jacIntegrantes.length > 0 && (
        <Card className="border-none shadow-2xl overflow-hidden bg-white rounded-[40px]">
          <div className="p-6 bg-indigo-700 text-white flex flex-col sm:flex-row justify-between items-center gap-4">
            <h2 className="text-xl font-black uppercase flex items-center gap-3"><AlertTriangle className="w-8 h-8 text-[#FFD700]" /> Hallazgos de Doble Pertenencia</h2>
            <div className="relative w-full sm:w-80"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50" /><Input placeholder="Filtrar por nombre o ID..." className="bg-white/10 border-white/20 text-white h-11 rounded-xl uppercase font-bold pl-10" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} /></div>
          </div>
          <ScrollArea className="w-full">
            <div className="min-w-[1800px]">
              <Table>
                <TableHeader className="bg-muted/50"><TableRow>
                  <TableHead className="text-[10px] font-black uppercase py-4 pl-8">Vigencia</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Familia #</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Resguardo Indígena</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Comunidad Indígena</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Número Documento</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Nombres y Apellidos (Censo)</TableHead>
                  <TableHead className="text-[10px] font-black uppercase bg-indigo-50/50">Junta de Acción Comunal (Excel)</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {filteredResults.map((row, idx) => (
                    <TableRow key={`${row.id}-${idx}`} className="group hover:bg-muted/5 h-16">
                      <TableCell className="pl-8 font-bold text-[10px]">{row["VIGENCIA"] || currentYear}</TableCell>
                      <TableCell><Badge variant="outline" className="font-bold"># {row.FAMILIA || "0"}</Badge></TableCell>
                      <TableCell className="text-[10px] font-black uppercase text-primary/70">{row["RESGUARDO INDIGENA"] || "ALTO SAN JORGE"}</TableCell>
                      <TableCell className="text-[10px] font-black uppercase text-primary">{row["COMUNIDAD INDIGENA"]}</TableCell>
                      <TableCell className="text-[10px] font-mono font-bold text-indigo-700">{row["NUMERO DOCUMENTO"]}</TableCell>
                      <TableCell className="text-[10px] font-black uppercase">{row.NOMBRES} {row.APELLIDOS}</TableCell>
                      <TableCell className="text-[10px] font-bold uppercase bg-indigo-50/20">{row.jacName}</TableCell>
                    </TableRow>
                  ))}
                  {filteredResults.length === 0 && <TableRow><TableCell colSpan={7} className="h-40 text-center opacity-30 font-black uppercase text-xs">No se han detectado coincidencias</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </Card>
      )}
    </div>
  );
}
