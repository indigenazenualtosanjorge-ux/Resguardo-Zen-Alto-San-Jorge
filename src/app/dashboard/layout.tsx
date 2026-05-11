
"use client";

import { DashboardNav } from '@/components/dashboard-nav';
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Toaster } from '@/components/ui/toaster';
import { isUserActive, isValidUrl } from '@/lib/census-store';
import { toast } from '@/hooks/use-toast';
import { Menu, Loader2, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { useFirestore, useDoc, useMemoFirebase, useFirebase } from '@/firebase';
import { initiateAnonymousSignIn } from '@/firebase/non-blocking-login';
import { doc } from 'firebase/firestore';
import Link from 'next/link';

/**
 * @fileOverview Layout del Dashboard con Identidad Cultural Zenú Blindada.
 * Acuerdo N°336 de 2014 y NIT oficial integrados.
 * Soporta persistencia offline total mediante localStorage.
 */

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const db = useFirestore();
  const { user, isUserLoading: authLoading, auth } = useFirebase();
  const [authorized, setAuthorized] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [userSession, setUserSession] = useState<any>(null);
  const initializationRef = useRef(false);
  
  const brandingRef = useMemoFirebase(() => (db && user) ? doc(db, 'settings', 'branding') : null, [db, user]);
  const { data: branding, isLoading: brandingLoading } = useDoc(brandingRef);

  const userProfileRef = useMemoFirebase(() => {
    if (!db || !user || !userSession?.id || !userSession?.collection) return null;
    return doc(db, userSession.collection, userSession.id);
  }, [db, user, userSession?.id, userSession?.collection]);
  
  const { data: userProfile } = useDoc(userProfileRef);

  useEffect(() => {
    if (initializationRef.current) return;
    
    setIsMounted(true);
    const userStr = typeof window !== 'undefined' ? localStorage.getItem('zenu_user') : null;
    
    if (!userStr) {
      router.push('/login');
      initializationRef.current = true;
      return;
    }

    try {
      const parsedUser = JSON.parse(userStr);
      const active = isUserActive(parsedUser.name, parsedUser.role, parsedUser.community);
      
      if (!active) {
        localStorage.removeItem('zenu_user');
        toast({
          variant: "destructive",
          title: "Acceso Revocado",
          description: "Su cuenta ha sido movida al Resguardo Histórico.",
        });
        router.push('/login');
        initializationRef.current = true;
        return;
      }

      setUserSession(parsedUser);
      setAuthorized(true);
      initializationRef.current = true;
    } catch (e) {
      router.push('/login');
      initializationRef.current = true;
    }
  }, [router]);

  useEffect(() => {
    if (!authLoading && isMounted && authorized && !user && auth) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, authLoading, isMounted, authorized, auth]);

  useEffect(() => {
    if (userProfile?.theme) {
      const { primary, accent } = userProfile.theme;
      document.documentElement.style.setProperty('--primary', primary);
      document.documentElement.style.setProperty('--accent', accent);
    }
  }, [userProfile?.theme]);

  if (!isMounted || authLoading) return <div className="h-screen bg-[#F5F5DC] flex items-center justify-center"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;

  const defaultLogo = PlaceHolderImages.find(img => img.id === 'zenu-official-logo');
  const logoUrl = isValidUrl(branding?.logoUrl) ? branding?.logoUrl! : defaultLogo?.imageUrl!;
  const logoHint = branding?.logoHint || defaultLogo?.imageHint;

  if (!authorized) return null;

  return (
    <div className="flex h-screen bg-[#F5F5DC] overflow-hidden">
      <div className="hidden lg:block w-64 h-full shrink-0 no-print">
        <DashboardNav />
      </div>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <header className="lg:hidden bg-primary p-4 flex items-center justify-between text-white shadow-xl z-20 shrink-0 no-print">
          <div className="flex items-center gap-3">
            {brandingLoading ? (
              <Loader2 className="w-8 h-6 animate-spin" />
            ) : (
              <div className="relative w-10 h-10 shrink-0 drop-shadow-md">
                <Image 
                  src={logoUrl} 
                  alt="Logo Zenú Oficial" 
                  fill 
                  className="object-contain" 
                  data-ai-hint={logoHint}
                  unoptimized
                />
              </div>
            )}
            <div className="flex flex-col overflow-hidden">
              <h1 className="font-black font-headline text-[10px] truncate uppercase tracking-tighter">Zenú Alto San Jorge</h1>
              <span className="text-[8px] font-bold opacity-70">Acuerdo N°336 de 2014</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/personalization">
              <Button variant="ghost" size="icon" className="text-[#FFD700] hover:bg-white/10 h-10 w-10 rounded-full">
                <Palette className="w-6 h-6" />
              </Button>
            </Link>
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="text-[#FFD700] hover:bg-white/10">
                  <Menu className="w-7 h-7" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 border-none w-64 bg-primary shadow-2xl">
                <SheetHeader className="sr-only">
                  <SheetTitle>Menú Territorial Zenú</SheetTitle>
                </SheetHeader>
                <div className="h-full" onClick={() => setIsMobileMenuOpen(false)}>
                  <DashboardNav />
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </header>

        {/* Botón de Personalización Desktop (Superior Derecha) */}
        <div className="hidden lg:block absolute top-6 right-8 z-30 no-print">
          <Link href="/dashboard/personalization">
            <Button variant="outline" size="icon" className="bg-white/80 backdrop-blur-md border-primary/20 text-primary shadow-md rounded-full h-11 w-11 hover:bg-primary/10 transition-all hover:scale-105">
              <Palette className="w-6 h-6" />
            </Button>
          </Link>
        </div>

        <main className="flex-1 overflow-y-auto relative scroll-smooth">
          <div className="container mx-auto p-4 md:p-8 max-w-7xl">
            {children}
          </div>
        </main>
      </div>
      <Toaster />
    </div>
  );
}
