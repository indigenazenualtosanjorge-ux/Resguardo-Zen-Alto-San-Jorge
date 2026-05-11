
"use client";

import { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Palette, CheckCircle2, ArrowLeft, ShieldCheck, Sparkles, RefreshCw } from 'lucide-react';
import { THEME_PRESETS } from '@/lib/census-store';
import { toast } from '@/hooks/use-toast';
import Link from 'next/link';
import { useFirestore, useUser } from '@/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { cn } from '@/lib/utils';

/**
 * @fileOverview Personalización de Identidad Visual - Despacho Digital Zenú.
 * Permite a las autoridades ajustar el estilo cromático del sistema.
 * Basado en paletas culturales del Resguardo Alto San Jorge.
 * IMPORTANTE: Los cambios son INDIVIDUALES y solo afectan al perfil del usuario actual.
 */

export default function PersonalizationPage() {
  const db = useFirestore();
  const { user } = useUser();
  const [userSession, setUserSession] = useState<any>(null);
  const [activeThemeName, setActiveThemeName] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const data = localStorage.getItem('zenu_user');
    if (data) {
      const parsed = JSON.parse(data);
      setUserSession(parsed);
    }
    
    // Detect current primary color to highlight active theme if possible
    const currentPrimary = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
    const currentTheme = THEME_PRESETS.find(t => t.primary === currentPrimary);
    if (currentTheme) setActiveThemeName(currentTheme.name);
  }, []);

  const handleApplyTheme = async (theme: any) => {
    if (!db || !userSession?.id || !userSession?.collection) {
      toast({ variant: "destructive", title: "Error de Sesión", description: "No se pudo identificar su perfil territorial." });
      return;
    }

    setIsSaving(true);
    setActiveThemeName(theme.name);

    try {
      // Se guarda el tema EXCLUSIVAMENTE en el documento del usuario logueado
      const userRef = doc(db, userSession.collection, userSession.id);
      await updateDoc(userRef, {
        theme: {
          primary: theme.primary,
          accent: theme.accent,
          name: theme.name
        },
        updatedAt: Date.now()
      });

      // Update local CSS variables immediately for instant feedback
      document.documentElement.style.setProperty('--primary', theme.primary);
      document.documentElement.style.setProperty('--accent', theme.accent);

      toast({ 
        title: "Identidad Visual Actualizada", 
        description: `Se ha aplicado el estilo "${theme.name}" a su despacho personal.` 
      });
    } catch (error) {
      console.error("Error updating theme:", error);
      toast({ variant: "destructive", title: "Error al Guardar", description: "No se pudo sincronizar el estilo con su perfil personal." });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20 max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dashboard">
            <Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10">
              <ArrowLeft className="w-6 h-6 text-primary" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3">
              <Palette className="w-8 h-8" /> Personalización de Identidad
            </h1>
            <p className="text-muted-foreground font-semibold uppercase text-[10px] tracking-widest mt-1">
              Ajuste visual INDIVIDUAL • Acuerdo N°336 de 2014
            </p>
          </div>
        </div>
      </div>

      <Card className="border-none shadow-2xl rounded-[40px] overflow-hidden bg-white">
        <CardHeader className="bg-primary text-white p-8">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-2xl">
              <Sparkles className="w-8 h-8 text-accent" />
            </div>
            <div>
              <CardTitle className="text-xl font-black uppercase">Paletas del Territorio</CardTitle>
              <CardDescription className="text-white/70 font-bold uppercase text-[10px] mt-1">
                Seleccione su estilo personal. Este cambio solo afectará su sesión de mando.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {THEME_PRESETS.map((theme) => (
              <Card 
                key={theme.name} 
                className={cn(
                  "border-2 transition-all cursor-pointer hover:shadow-lg overflow-hidden rounded-3xl relative group",
                  activeThemeName === theme.name ? "border-primary ring-2 ring-primary/20" : "border-muted"
                )}
                onClick={() => !isSaving && handleApplyTheme(theme)}
              >
                <div className="h-24 w-full flex flex-col" style={{ background: `hsl(${theme.primary})` }}>
                   <div className="flex-1 p-3">
                      <div className="h-full w-full border-2 border-white/20 rounded-lg"></div>
                   </div>
                   <div className="h-4 w-full opacity-30" style={{ background: `hsl(${theme.accent})` }}></div>
                </div>
                <CardContent className="p-6 space-y-2">
                  <div className="flex justify-between items-center">
                    <h3 className="font-black text-sm uppercase tracking-tight text-primary">{theme.name}</h3>
                    {activeThemeName === theme.name && !isSaving && <CheckCircle2 className="w-5 h-5 text-primary" />}
                    {isSaving && activeThemeName === theme.name && <RefreshCw className="w-5 h-5 animate-spin text-primary" />}
                  </div>
                  <p className="text-xs text-muted-foreground italic leading-tight">{theme.desc}</p>
                </CardContent>
                <div className="absolute top-2 right-2 flex gap-1">
                   <div className="w-3 h-3 rounded-full shadow-sm" style={{ background: `hsl(${theme.primary})` }}></div>
                   <div className="w-3 h-3 rounded-full shadow-sm" style={{ background: `hsl(${theme.accent})` }}></div>
                </div>
              </Card>
            ))}
          </div>
        </CardContent>
        <CardFooter className="bg-muted/10 p-8 border-t flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-primary/60">
            <ShieldCheck className="w-4 h-4" />
            <span className="text-[10px] font-black uppercase tracking-widest">Identidad Visual Privada</span>
          </div>
          <p className="text-[10px] font-bold text-muted-foreground uppercase italic text-center sm:text-right max-w-xs">
            "Cada autoridad lidera con sus propios colores, bajo un mismo compromiso ancestral."
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
