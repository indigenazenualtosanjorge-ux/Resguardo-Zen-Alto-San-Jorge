
"use client";

import { useEffect, useState, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  Users, 
  MapPin, 
  ArrowLeft, 
  Loader2, 
  Search,
  Building2,
  TrendingUp,
  FileDown,
  ShieldAlert
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Link from 'next/link';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';

/**
 * @fileOverview Reporte de Población Global por Comunidad.
 * Auditoría nominal del crecimiento territorial Zenú.
 * EXCLUSIVO para el Secretario Mayor.
 */

export default function PopulationReportPage() {
  const db = useFirestore();
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [isMounted, setIsMounted] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);

  useEffect(() => {
    setIsMounted(true);
    const userDataStr = localStorage.getItem('zenu_user');
    if (userDataStr) {
      const userData = JSON.parse(userDataStr);
      if (userData.role === 'secretario') {
        setIsAuthorized(true);
      } else {
        setIsAuthorized(false);
        toast({
          variant: "destructive",
          title: "Acceso Denegado",
          description: "Esta información es potestad exclusiva de la Secretaría Mayor."
        });
        router.push('/dashboard');
      }
    } else {
      router.push('/login');
    }
  }, [router]);

  const accessQ = useMemoFirebase(() => db ? collection(db, 'communityAccess') : null, [db]);
  const { data: accessData, isLoading: loadingAccess } = useCollection(accessQ);

  const censusQ = useMemoFirebase(() => db ? collection(db, 'censusRecords') : null, [db]);
  const { data: censusData, isLoading: loadingCensus } = useCollection(censusQ);

  const populationStats = useMemo(() => {
    if (!accessData || !censusData || !isMounted || !isAuthorized) return [];

    return accessData.map(acc => {
      const communityName = (acc.community || "").toString().toUpperCase().trim();
      
      const totalComuneros = censusData.filter(r => 
        (r["COMUNIDAD INDIGENA"] || "").toString().toUpperCase().trim() === communityName
      ).length;

      const totalFamilies = censusData.filter(r => 
        (r["COMUNIDAD INDIGENA"] || "").toString().toUpperCase().trim() === communityName && 
        (r["PARENTESCO"] || "").toString().toUpperCase().trim() === 'JEFE DE FAMILIA'
      ).length;

      return {
        id: acc.id,
        name: acc.community,
        governor: acc.governorName,
        municipio: acc.municipio,
        population: totalComuneros,
        families: totalFamilies
      };
    }).sort((a, b) => b.population - a.population);
  }, [accessData, censusData, isMounted, isAuthorized]);

  const globalTotals = useMemo(() => {
    return populationStats.reduce((acc, curr) => ({
      population: acc.population + curr.population,
      families: acc.families + curr.families
    }), { population: 0, families: 0 });
  }, [populationStats]);

  const filteredStats = populationStats.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.governor.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleExportExcel = async () => {
    if (populationStats.length === 0) return;
    try {
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Censo Poblacional por Comunidad');
      
      worksheet.addRow(['COMUNIDAD', 'MUNICIPIO', 'GOBERNADOR', 'POBLACIÓN TOTAL', 'TOTAL FAMILIAS']);
      populationStats.forEach(row => {
        worksheet.addRow([row.name.toUpperCase(), row.municipio.toUpperCase(), row.governor.toUpperCase(), row.population, row.families]);
      });

      worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
      worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '228B22' } };
      worksheet.columns.forEach(col => { col.width = 25; });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Reporte_Poblacion_Global_Zenu_${new Date().getFullYear()}.xlsx`;
      link.click();
      toast({ title: "Reporte Global Descargado" });
    } catch (e) { toast({ variant: "destructive", title: "Error en exportación" }); }
  };

  if (!isMounted || isAuthorized === null) return <div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;

  if (isAuthorized === false) return null;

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
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3">
              <Users className="w-8 h-8" /> Auditoría Poblacional Global
            </h1>
            <p className="text-muted-foreground font-semibold uppercase text-[10px] tracking-widest mt-1">Mando Central Zenú • Supervisión Nacional de Comuneros</p>
          </div>
        </div>
        <Button onClick={handleExportExcel} className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-11 px-6 rounded-xl shadow-lg">
          <FileDown className="w-4 h-4" /> Exportar Reporte Global
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-none shadow-md bg-primary text-white rounded-3xl overflow-hidden">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-3 bg-white/10 rounded-2xl"><Users className="w-8 h-8 text-accent" /></div>
            <div>
              <p className="text-[10px] font-black uppercase opacity-70 tracking-widest">Población Total del Resguardo</p>
              <p className="text-3xl font-black">{globalTotals.population}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-md bg-accent text-accent-foreground rounded-3xl overflow-hidden">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-3 bg-black/5 rounded-2xl"><Building2 className="w-8 h-8 text-primary" /></div>
            <div>
              <p className="text-[10px] font-black uppercase opacity-70 tracking-widest">Territorios Activos</p>
              <p className="text-3xl font-black">{accessData?.length || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-md bg-white border-l-4 border-l-indigo-600 rounded-3xl overflow-hidden">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-3 bg-indigo-50 rounded-2xl"><TrendingUp className="w-8 h-8 text-indigo-600" /></div>
            <div>
              <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Total Familias Zenú</p>
              <p className="text-3xl font-black text-primary">
                {globalTotals.families}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-none shadow-xl overflow-hidden bg-white rounded-[40px]">
        <div className="p-6 bg-muted/30 border-b flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <MapPin className="w-6 h-6 text-primary" />
            <h2 className="text-xl font-bold text-primary uppercase">Censo por Territorio</h2>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar parcialidad o gobernador..." 
              className="pl-10 h-11 rounded-xl border border-muted bg-white uppercase font-bold text-xs"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        <CardContent className="p-0">
          {loadingAccess || loadingCensus ? (
            <div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-primary w-10 h-10" /></div>
          ) : (
            <ScrollArea className="h-[500px]">
              <Table>
                <TableHeader className="bg-muted/50 sticky top-0 z-10">
                  <TableRow>
                    <TableHead className="font-black uppercase text-[10px] tracking-widest pl-8">Parcialidad / Municipio</TableHead>
                    <TableHead className="font-black uppercase text-[10px] tracking-widest">Autoridad Responsable</TableHead>
                    <TableHead className="text-center font-black uppercase text-[10px] tracking-widest">Familias</TableHead>
                    <TableHead className="text-right font-black uppercase text-[10px] tracking-widest pr-8">Comuneros</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStats.map((stat) => (
                    <TableRow key={stat.id} className="hover:bg-muted/5 transition-colors">
                      <TableCell className="pl-8">
                        <div className="flex flex-col">
                          <span className="font-black text-primary text-sm uppercase">{stat.name}</span>
                          <span className="text-[9px] font-bold text-muted-foreground uppercase">{stat.municipio}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs font-bold uppercase">{stat.governor}</TableCell>
                      <TableCell className="text-center font-black text-indigo-600/60">{stat.families}</TableCell>
                      <TableCell className="text-right pr-8">
                        <Badge className="bg-primary text-white font-black text-sm px-4 h-8 rounded-lg shadow-sm">
                          {stat.population} INTEGRANTES
                        </Badge>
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
