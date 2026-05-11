
"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ShieldCheck, Users, ClipboardCheck, Loader2, LayoutList, Gavel } from 'lucide-react';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { isValidUrl } from '@/lib/census-store';

/**
 * @fileOverview Portada Oficial Soberana con Identidad Zenú.
 * Refleja la identidad legal bajo el Acuerdo N°336 de 2014.
 */

export default function LandingPage() {
  const db = useFirestore();
  const [isMounted, setIsMounted] = useState(false);
  const [currentYear, setCurrentYear] = useState('');
  
  const brandingRef = useMemoFirebase(() => db ? doc(db, 'settings', 'branding') : null, [db]);
  const { data: branding, isLoading } = useDoc(brandingRef);

  useEffect(() => {
    setIsMounted(true);
    setCurrentYear(new Date().getFullYear().toString());
  }, []);

  const defaultLogo = PlaceHolderImages.find(img => img.id === 'zenu-official-logo');
  const logoUrl = isValidUrl(branding?.logoUrl) ? branding?.logoUrl : defaultLogo?.imageUrl;
  const logoDesc = branding?.logoDescription || defaultLogo?.description;
  const logoHint = branding?.logoHint || defaultLogo?.imageHint;

  if (!isMounted) return null;

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-[#F5F5DC] relative overflow-hidden">
      {/* Patrones sutiles que evocan el tejido Zenú */}
      <div className="absolute inset-0 opacity-5 pointer-events-none" 
           style={{ backgroundImage: 'radial-gradient(#228B22 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>
      
      <div className="max-w-5xl w-full text-center space-y-10 relative z-10">
        <header className="space-y-6 animate-in fade-in slide-in-from-top-4 duration-1000 flex flex-col items-center">
          {isLoading ? (
            <div className="w-32 h-32 flex items-center justify-center">
              <Loader2 className="animate-spin text-primary w-10 h-10" />
            </div>
          ) : logoUrl ? (
            <div className="relative w-44 h-44 md:w-64 md:h-64 mb-4 drop-shadow-[0_20px_50px_rgba(34,139,34,0.3)] hover:scale-105 transition-transform duration-500">
              <Image
                src={logoUrl || "/placeholder.svg"}
                alt={logoDesc || "Logo Zenú Oficial"}
                fill
                className="object-contain"
                priority
                data-ai-hint={logoHint}
                unoptimized
              />
            </div>
          ) : null}
          <div className="space-y-4">
            <h1 className="text-3xl md:text-5xl font-black text-primary font-headline tracking-tighter uppercase leading-none max-w-4xl drop-shadow-sm">
              RESGUARDO INDÍGENA ZENÚ DEL ALTO SAN JORGE
            </h1>
            <div className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-2 px-6 py-2 bg-[#8B4513] text-white rounded-full mx-auto shadow-md">
                <Gavel className="w-4 h-4 text-[#FFD700]" />
                <span className="text-xs md:text-sm font-black uppercase tracking-widest">Acuerdo N°336 de 2014 (MAYO 27)</span>
              </div>
              <p className="text-md md:text-lg text-primary font-black tracking-[0.3em] py-1 inline-block mx-auto px-6">
                NIT: 900876151-8
              </p>
            </div>
          </div>
        </header>

        <Card className="border-none shadow-2xl bg-white/90 backdrop-blur-md animate-in fade-in zoom-in duration-700 delay-200 rounded-[40px] border-t-4 border-t-primary">
          <CardContent className="p-8 md:p-12 space-y-10">
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-foreground uppercase tracking-tight">
                Sistema Oficial de Listado Censal
              </h2>
              <p className="text-muted-foreground max-lg mx-auto font-medium italic text-lg">
                "Gestión soberana para el fortalecimiento de la autonomía y la identidad ancestral."
              </p>
            </div>

            <div className="flex justify-center items-center">
              <Link href="/login" className="w-full sm:w-auto">
                <Button className="w-full h-20 px-16 text-2xl font-black bg-[#FFD700] hover:bg-[#FFC700] text-[#1A1A1A] shadow-[0_15px_40px_rgba(255,215,0,0.5)] hover:shadow-2xl transition-all rounded-3xl uppercase tracking-tighter group">
                  Ingresar al Territorio
                  <ShieldCheck className="ml-3 w-8 h-8 group-hover:scale-110 transition-transform" />
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-10 border-t border-muted">
              <div className="flex flex-col items-center gap-3 group">
                <div className="p-4 rounded-2xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-all shadow-sm">
                  <LayoutList className="w-7 h-7" />
                </div>
                <span className="font-black text-[9px] md:text-[10px] uppercase tracking-widest opacity-70 group-hover:opacity-100">Censo Nacional</span>
              </div>
              <div className="flex flex-col items-center gap-3 group">
                <div className="p-4 rounded-2xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-all shadow-sm">
                  <Users className="w-7 h-7" />
                </div>
                <span className="font-black text-[9px] md:text-[10px] uppercase tracking-widest opacity-70 group-hover:opacity-100">Familias Zenú</span>
              </div>
              <div className="flex flex-col items-center gap-3 group">
                <div className="p-4 rounded-2xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-all shadow-sm">
                  <ClipboardCheck className="w-7 h-7" />
                </div>
                <span className="font-black text-[9px] md:text-[10px] uppercase tracking-widest opacity-70 group-hover:opacity-100">Asistencia</span>
              </div>
              <div className="flex flex-col items-center gap-3 group">
                <div className="p-4 rounded-2xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-all shadow-sm">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <span className="font-black text-[9px] md:text-[10px] uppercase tracking-widest opacity-70 group-hover:opacity-100">Autonomía</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <footer className="text-muted-foreground text-sm flex flex-col items-center gap-4 py-10">
          <div className="flex gap-8">
            <span className="text-primary/40 font-black uppercase text-[11px] tracking-[0.3em]">Identidad</span>
            <span className="text-primary/40 font-black uppercase text-[11px] tracking-[0.3em]">Autonomía</span>
            <span className="text-primary/40 font-black uppercase text-[11px] tracking-[0.3em]">Territorio</span>
          </div>
          <div className="bg-primary/5 px-6 py-2 rounded-full border border-primary/10">
            <p className="font-bold text-[10px] uppercase opacity-60">© {currentYear} Gestión Comunitaria Zenú - Alto San Jorge • Bajo el amparo del Acuerdo N°336 de 2014</p>
          </div>
        </footer>
      </div>
    </main>
  );
}
