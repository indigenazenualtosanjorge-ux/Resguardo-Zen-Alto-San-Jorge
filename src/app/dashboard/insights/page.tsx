
"use client";

import { useState, useEffect, useMemo } from 'react';
import { demographicTrendSummary } from '@/ai/flows/demographic-trend-summary-flow';
import { trendCommunicationDraft } from '@/ai/flows/trend-communication-draft';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Sparkles, BrainCircuit, FileText, Loader2, RefreshCw, Send, TrendingUp, ArrowLeft, Home } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import Link from 'next/link';
import { useFirestore, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection } from 'firebase/firestore';

/**
 * @fileOverview Inteligencia Artificial Zenú - Análisis Estratégico Territorial.
 * Lenguaje depurado para reflejar soberanía y mando bajo el Acuerdo N°336.
 */

export default function AiInsightsPage() {
  const db = useFirestore();
  const { user } = useUser();
  const [summary, setSummary] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isDrafting, setIsDrafting] = useState(false);
  const [governorName, setGovernorName] = useState('Gobernador');

  const q = useMemoFirebase(() => (db && user) ? collection(db, 'censusRecords') : null, [db, user]);
  const { data: rawCensusData, isLoading: isDataLoading } = useCollection(q);

  const censusData = useMemo(() => {
    if (!rawCensusData) return [];
    return rawCensusData.filter(r => 
      r["COMUNIDAD INDIGENA"] && 
      r["COMUNIDAD INDIGENA"].trim() !== "" && 
      r["COMUNIDAD INDIGENA"] !== "Sin Definir"
    );
  }, [rawCensusData]);

  useEffect(() => {
    const userData = localStorage.getItem('zenu_user');
    if (userData) {
      const parsed = JSON.parse(userData);
      setGovernorName(parsed.name || 'Gobernador');
    }
  }, []);

  const generateInsights = async () => {
    if (!censusData || censusData.length === 0) {
      toast({
        variant: "destructive",
        title: "Sin datos válidos",
        description: "No hay registros territoriales oficiales para analizar.",
      });
      return;
    }

    setIsLoading(true);
    try {
      const mappedData = censusData.map(r => ({
        vigencia: r["VIGENCIA"] || '',
        resguardo: r["RESGUARDO INDIGENA"] || '',
        comunidad: r["COMUNIDAD INDIGENA"] || '',
        familia: r["FAMILIA"] || '',
        tipoId: r["TIPO IDENTIFICACION"] || 'CC',
        documento: r["NUMERO DOCUMENTO"] || '',
        nombres: r["NOMBRES"] || '',
        apellidos: r["APELLIDOS"] || '',
        fechaNacimiento: r["FECHA NACIMIENTO"] || r["FECHA DE NACIMIENTO"] || '',
        edad: r["EDAD"] || '0',
        parentesco: r["PARENTESCO"] || 'Otro',
        sexo: r["SEXO"] || 'Otro',
        estadoCivil: r["ESTADO CIVIL"] || 'Soltero/a',
        profesion: r["PROFESION"] || '',
        escolaridad: r["ESCOLARIDAD"] || 'Ninguna',
        integrantes: r["INTEGRANTES"] || '1',
        direccion: r["DIRECCION"] || '',
        telefono: r["TELEFONO"] || '',
      }));

      const result = await demographicTrendSummary({ 
        governorName,
        censusData: mappedData 
      });
      setSummary(result.summary);
      setDraft(null);
    } catch (error) {
      console.error(error);
      toast({
        variant: "destructive",
        title: "Error de IA",
        description: "No se pudo completar el análisis territorial. Verifique su GOOGLE_GENAI_API_KEY.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const generateDraft = async () => {
    if (!summary) return;
    setIsDrafting(true);
    try {
      const result = await trendCommunicationDraft({ demographicTrend: summary });
      setDraft(result.draftText);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error de IA",
        description: "No se pudo generar el borrador oficial.",
      });
    } finally {
      setIsDrafting(false);
    }
  };

  if (isDataLoading) return <div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-5xl mx-auto pb-10">
      <div className="flex justify-start mb-4">
        <Link href="/dashboard">
          <Button variant="outline" className="gap-2 border-primary text-primary font-bold rounded-xl h-11 px-6 shadow-sm">
            <ArrowLeft className="w-4 h-4" /> Volver al Dashboard
          </Button>
        </Link>
      </div>

      <div className="text-center space-y-2 mb-10">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/20 text-accent-foreground text-sm font-bold border border-accent/20">
          <Sparkles className="w-4 h-4" /> Inteligencia Artificial Zenú
        </div>
        <h1 className="text-4xl font-bold font-headline text-primary">Análisis Estratégico Territorial</h1>
        <p className="text-muted-foreground text-lg">Reporte procesado para el {governorName}.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-4">
          <Card className="border-none shadow-lg h-full bg-primary text-white rounded-[32px] overflow-hidden">
            <CardHeader className="bg-white/5 pb-6">
              <CardTitle className="flex items-center gap-2">
                <BrainCircuit className="w-6 h-6 text-accent" />
                Motor de Análisis
              </CardTitle>
              <CardDescription className="text-white/70">
                Procesamiento territorial en tiempo real para las autoridades.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-6">
              <div className="bg-white/10 p-4 rounded-xl text-xs space-y-2 border border-white/10">
                <p className="font-bold text-accent uppercase tracking-wider">Capacidades:</p>
                <ul className="list-disc list-inside space-y-1 text-white/80">
                  <li>Población Total del Resguardo</li>
                  <li>Tendencias de Crecimiento Anual</li>
                  <li>Análisis de Grupos Etarios (RC, TI, CC)</li>
                  <li>Recomendaciones de Gestión</li>
                </ul>
              </div>
            </CardContent>
            <CardFooter className="bg-white/5 p-6">
              <Button 
                onClick={generateInsights} 
                disabled={isLoading}
                className="w-full bg-accent text-accent-foreground font-black h-14 rounded-2xl shadow-xl uppercase tracking-widest"
              >
                {isLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                Ejecutar Análisis Territorial
              </Button>
            </CardFooter>
          </Card>
        </div>

        <div className="md:col-span-8 space-y-6">
          {summary ? (
            <>
              <Card className="border-none shadow-lg animate-in slide-in-from-right-4 rounded-[32px] bg-white">
                <CardHeader>
                  <CardTitle className="text-primary flex items-center gap-2 uppercase font-black text-xl">
                    <TrendingUp className="w-5 h-5 text-accent" /> Hallazgos Institucionales
                  </CardTitle>
                </CardHeader>
                <CardContent className="prose prose-sm max-w-none">
                  <div className="bg-muted/30 p-8 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap font-medium">
                    {summary}
                  </div>
                </CardContent>
                <CardFooter className="flex justify-end p-6 bg-muted/10">
                  {!draft && (
                    <Button 
                      variant="outline" 
                      onClick={generateDraft} 
                      disabled={isDrafting}
                      className="gap-2 border-primary text-primary font-bold rounded-xl h-12 px-8 shadow-sm"
                    >
                      {isDrafting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                      Redactar Comunicación Oficial
                    </Button>
                  )}
                </CardFooter>
              </Card>

              {draft && (
                <Card className="border-none shadow-lg border-l-8 border-l-accent animate-in slide-in-from-bottom-4 rounded-[32px] bg-white">
                  <CardHeader>
                    <CardTitle className="text-primary flex items-center gap-2 uppercase font-black">
                      <Send className="w-5 h-5 text-accent" /> Borrador de Reporte de Gestión
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-8 pt-0">
                    <div className="bg-accent/5 p-8 rounded-2xl italic text-sm font-serif border border-accent/10 whitespace-pre-wrap leading-loose">
                      {draft}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-muted-foreground bg-white/50 border-2 border-dashed border-muted rounded-[40px] p-10 text-center">
              <BrainCircuit className="w-16 h-16 mb-4 opacity-20" />
              <p className="text-lg font-bold uppercase tracking-tight">Esperando Procesamiento Territorial</p>
              <p className="text-sm font-medium mt-2">Analice los datos oficiales de todo el resguardo en un solo clic.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
