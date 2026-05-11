
"use client";

import { useState, useEffect, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  ArrowLeft, 
  Search, 
  Loader2, 
  ArrowRightLeft, 
  Building2,
  FileDown,
  Eye,
  Trash2,
  Calendar,
  ShieldCheck,
  UserCheck,
  Building,
  MapPin
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from '@/hooks/use-toast';
import { useFirestore, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { calculateVigencia } from '@/lib/census-store';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * @fileOverview Archivo de Hallazgos JAC - Mando del Secretario Mayor.
 * Auditoría de reportes de doble pertenencia radicados por las alcaldías.
 * Organización Soberana: Registrado y agrupado por MUNICIPIO.
 */

export default function JacReportsPage() {
  const router = useRouter();
  const db = useFirestore();
  const { user } = useUser();
  const currentYear = calculateVigencia();
  
  const [isMounted, setIsMounted] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewingReport, setViewingReport] = useState<any>(null);

  useEffect(() => {
    setIsMounted(true);
    const userDataStr = localStorage.getItem('zenu_user');
    if (userDataStr) {
      const userData = JSON.parse(userDataStr);
      setUserRole(userData.role);
      if (userData.role !== 'secretario') {
        router.push('/dashboard');
      }
    } else {
      router.push('/login');
    }
  }, [router]);

  const reportsQ = useMemoFirebase(() => (db && user) ? collection(db, 'jacCrossoverReports') : null, [db, user]);
  const { data: reports, isLoading } = useCollection(reportsQ);

  const groupedReports = useMemo(() => {
    if (!reports) return {};
    const filtered = reports.filter(r => 
      (r.municipio || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.alcaldiaName || "").toLowerCase().includes(searchTerm.toLowerCase())
    ).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    const groups: Record<string, any[]> = {};
    filtered.forEach(r => {
      const mun = (r.municipio || 'SIN MUNICIPIO').toUpperCase();
      if (!groups[mun]) groups[mun] = [];
      groups[mun].push(r);
    });
    return groups;
  }, [reports, searchTerm]);

  const handleExportExcel = async (report: any) => {
    try {
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Doble Pertenencia JAC');
      
      const headers = [
        "VIGENCIA", 
        "FAMILIA #",
        "COMUNIDAD INDIGENA", 
        "NUMERO DOCUMENTO", 
        "NOMBRES Y APELLIDOS", 
        "JUNTA DE ACCIÓN COMUNAL"
      ];
      
      worksheet.addRow(headers);
      
      report.matches.forEach((r: any) => {
        worksheet.addRow([
          r.vigencia,
          r.familia || "0",
          r.comunidad,
          r.documento,
          r.nombres,
          r.jacName
        ]);
      });

      worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
      worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '4F46E5' } }; 
      worksheet.columns.forEach(col => col.width = 25);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Hallazgos_JAC_${report.municipio}_${report.date}.xlsx`;
      link.click();
      toast({ title: "Reporte Descargado" });
    } catch (e) { toast({ variant: "destructive", title: "Error en la descarga" }); }
  };

  if (!isMounted || isLoading) return <div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dashboard"><Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10"><ArrowLeft className="w-6 h-6 text-primary" /></Button></Link>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><ArrowRightLeft className="w-8 h-8 text-indigo-600" /> Archivo de Hallazgos JAC</h1>
            <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-1">Soberanía de Identidad • Auditoría Municipal de Doble Pertenencia</p>
          </div>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Buscar por municipio..." 
            className="pl-10 h-11 rounded-xl border border-muted bg-white uppercase font-bold text-xs" 
            value={searchTerm} 
            onChange={e => setSearchTerm(e.target.value)} 
          />
        </div>
      </div>

      <div className="space-y-8">
        {Object.entries(groupedReports).map(([municipio, mReports]) => (
          <Card key={municipio} className="border-none shadow-2xl overflow-hidden bg-white rounded-[40px]">
            <div className="p-6 bg-indigo-700 text-white flex justify-between items-center">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/20 rounded-2xl"><Building className="w-8 h-8" /></div>
                <div>
                  <h2 className="text-xl font-black uppercase">Municipio: {municipio}</h2>
                  <p className="text-[10px] font-bold uppercase opacity-70">Total Reportes Radicados: {mReports.length}</p>
                </div>
              </div>
              <Badge className="bg-white/20 border-none font-black">{mReports.reduce((acc, curr) => acc + (curr.matches?.length || 0), 0)} Hallazgos Totales</Badge>
            </div>
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="text-[10px] font-black uppercase py-4 pl-8">Fecha Radicación</TableHead>
                  <TableHead className="text-[10px] font-black uppercase">Entidad Radicadora</TableHead>
                  <TableHead className="text-[10px] font-black uppercase text-center"> Hallazgos en Censo</TableHead>
                  <TableHead className="text-right text-[10px] font-black uppercase pr-8">Mando</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {mReports.map(report => (
                  <TableRow key={report.id} className="hover:bg-muted/5 h-16 group">
                    <TableCell className="pl-8"><div className="flex items-center gap-2"><Calendar className="w-3 h-3 text-muted-foreground" /><span className="text-xs font-bold">{report.date}</span></div></TableCell>
                    <TableCell className="text-[11px] font-black uppercase text-primary">{report.alcaldiaName}</TableCell>
                    <TableCell className="text-center"><Badge className="bg-rose-600 font-black">{report.matches?.length || 0} COMUNEROS</Badge></TableCell>
                    <TableCell className="text-right pr-8">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => setViewingReport(report)} className="h-8 text-[9px] uppercase gap-1 hover:bg-indigo-50"><Eye className="w-3.5 h-3.5" /> Ver</Button>
                        <Button variant="ghost" size="sm" onClick={() => handleExportExcel(report)} className="h-8 text-[9px] uppercase gap-1 text-emerald-600 hover:bg-emerald-50"><FileDown className="w-3.5 h-3.5" /> Excel</Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteDocumentNonBlocking(doc(db!, 'jacCrossoverReports', report.id))} className="h-8 w-8 text-destructive hover:bg-rose-50"><Trash2 className="w-4 h-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        ))}

        {Object.keys(groupedReports).length === 0 && !isLoading && (
          <Card className="border-none shadow-xl bg-white rounded-[40px] p-20 text-center space-y-6">
            <div className="bg-indigo-50 w-32 h-32 rounded-full flex items-center justify-center mx-auto border-4 border-indigo-100">
              <Building2 className="w-16 h-16 text-indigo-300" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-primary uppercase">Archivo de Fiscalización Vacío</h2>
              <p className="text-muted-foreground font-medium max-w-md mx-auto">No se han radicado hallazgos de doble pertenencia por parte de las alcaldías municipales en esta vigencia.</p>
            </div>
          </Card>
        )}
      </div>

      <Dialog open={!!viewingReport} onOpenChange={() => setViewingReport(null)}>
        <DialogContent className="max-w-4xl rounded-[40px] border-none shadow-2xl p-0 overflow-hidden bg-white">
          <DialogHeader className="bg-indigo-700 p-8 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/20 rounded-2xl"><UserCheck className="w-8 h-8" /></div>
                <div>
                  <DialogTitle className="text-2xl font-black uppercase">Hallazgos: {viewingReport?.municipio}</DialogTitle>
                  <p className="text-white/70 text-xs font-bold uppercase tracking-widest mt-1">Radicado por: {viewingReport?.alcaldiaName}</p>
                </div>
              </div>
              <Button onClick={() => handleExportExcel(viewingReport)} className="bg-emerald-600 text-white font-black h-10 px-6 rounded-xl shadow-lg gap-2 border-2 border-white/20">
                <FileDown className="w-4 h-4" /> Exportar Planilla (Orden Soberano)
              </Button>
            </div>
          </DialogHeader>
          <div className="p-8">
            <ScrollArea className="h-[400px]">
              <Table>
                <TableHeader className="bg-muted/50 sticky top-0 z-10">
                  <TableRow>
                    <TableHead className="text-[9px] font-black uppercase">Familia #</TableHead>
                    <TableHead className="text-[9px] font-black uppercase">Comunidad</TableHead>
                    <TableHead className="text-[9px] font-black uppercase">Documento</TableHead>
                    <TableHead className="text-[9px] font-black uppercase">Nombre del Comunero</TableHead>
                    <TableHead className="text-[9px] font-black uppercase">Junta de Acción Comunal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {viewingReport?.matches.map((m: any, idx: number) => (
                    <TableRow key={idx} className="h-14">
                      <TableCell><Badge variant="outline" className="font-bold"># {m.familia || "0"}</Badge></TableCell>
                      <TableCell className="text-[10px] font-black uppercase text-primary">{m.comunidad}</TableCell>
                      <TableCell className="text-[10px] font-mono font-bold text-indigo-700">{m.documento}</TableCell>
                      <TableCell className="text-[10px] font-black uppercase">{m.nombres}</TableCell>
                      <TableCell className="text-[10px] font-bold uppercase text-rose-600">{m.jacName}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
