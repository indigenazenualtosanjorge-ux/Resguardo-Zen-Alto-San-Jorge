
"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Download, Smartphone, Share } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/**
 * @fileOverview Botón de Instalación PWA Soberana.
 * Detecta el dispositivo y ofrece la descarga de la App oficial del Resguardo.
 * Compatible con Android, iOS y Desktop.
 */

export function InstallPwaButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    // Detectar si ya está instalada la app
    if (typeof window !== 'undefined') {
      if (window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone) {
        setIsStandalone(true);
      }

      // Detectar iOS
      const userAgent = window.navigator.userAgent.toLowerCase();
      const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
      setIsIos(isIosDevice);

      const handleBeforeInstallPrompt = (e: Event) => {
        // Prevenir el aviso automático del navegador
        e.preventDefault();
        // Guardar el evento para dispararlo manualmente
        setDeferredPrompt(e);
        setIsInstallable(true);
      };

      window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

      return () => {
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      };
    }
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    
    // Mostrar el aviso de instalación oficial del navegador
    deferredPrompt.prompt();
    
    // Esperar la respuesta del usuario
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsInstallable(false);
    }
  };

  // Si ya está abierta como App o no es instalable por ahora, no mostrar nada (limpieza solicitada)
  if (isStandalone) return null;

  // Caso iPhone/iPad: Instrucciones manuales (Safari no permite prompt automático)
  if (isIos) {
    return (
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline" className="w-full sm:w-auto gap-2 border-primary text-primary font-black h-14 px-8 rounded-2xl shadow-sm hover:bg-primary/5 uppercase text-xs">
            <Smartphone className="w-5 h-5" /> Instalar App en iPhone
          </Button>
        </DialogTrigger>
        <DialogContent className="rounded-[32px] border-none shadow-2xl max-w-[90vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-primary uppercase font-black text-xl flex items-center gap-2">
              <Smartphone className="w-6 h-6 text-accent" /> App Oficial para iOS
            </DialogTitle>
            <DialogDescription className="text-xs font-bold uppercase opacity-70">
              Siga estos pasos en Safari para instalar:
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-6">
            <div className="flex items-start gap-4">
              <div className="bg-primary text-white w-8 h-8 rounded-full flex items-center justify-center font-black shrink-0">1</div>
              <p className="text-sm font-bold leading-tight">Pulse el botón <span className="inline-flex items-center px-2 py-1 bg-muted rounded-md"><Share className="w-3 h-3 mr-1" /> Compartir</span> en la parte inferior del navegador Safari.</p>
            </div>
            <div className="flex items-start gap-4">
              <div className="bg-primary text-white w-8 h-8 rounded-full flex items-center justify-center font-black shrink-0">2</div>
              <p className="text-sm font-bold leading-tight">Deslice hacia abajo y seleccione la opción <span className="font-black text-primary">"Añadir a la pantalla de inicio"</span>.</p>
            </div>
            <div className="flex items-start gap-4">
              <div className="bg-primary text-white w-8 h-8 rounded-full flex items-center justify-center font-black shrink-0">3</div>
              <p className="text-sm font-bold leading-tight">Pulse <span className="font-black text-primary">"Añadir"</span> en la esquina superior derecha.</p>
            </div>
          </div>
          <div className="bg-muted/30 p-4 rounded-2xl text-[10px] font-medium italic text-center">
            "La App le permitirá trabajar en territorio sin internet."
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Caso Android / Chrome Desktop: Prompt automático
  if (isInstallable) {
    return (
      <Button 
        onClick={handleInstallClick}
        className="w-full sm:w-auto gap-2 bg-white border-2 border-primary text-primary hover:bg-primary/5 font-black h-14 px-8 rounded-2xl shadow-lg uppercase text-xs animate-pulse"
      >
        <Download className="w-5 h-5" /> Descargar App Oficial
      </Button>
    );
  }

  // Por defecto, no mostrar aviso de navegador para mantener la portada despejada
  return null;
}
