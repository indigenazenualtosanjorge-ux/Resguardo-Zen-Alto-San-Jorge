
"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCcw, Home } from "lucide-react";
import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error centrally
    console.error("Dashboard Error Boundary:", error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center space-y-6 animate-in fade-in duration-500">
      <div className="bg-destructive/10 p-6 rounded-full border-2 border-destructive/20">
        <AlertTriangle className="w-12 h-12 text-destructive" />
      </div>
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-primary font-headline">Interrupción en el Registro Territorial</h2>
        <p className="text-muted-foreground max-w-md mx-auto">
          Ha ocurrido un evento inesperado en el territorio digital. No se preocupe, los datos del resguardo están seguros en el dispositivo.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-4">
        <Button 
          onClick={() => reset()} 
          className="gap-2 bg-primary text-white font-bold h-12 px-8"
        >
          <RefreshCcw className="w-4 h-4" /> Reintentar Carga
        </Button>
        <Link href="/dashboard">
          <Button variant="outline" className="gap-2 h-12 px-8 border-primary text-primary">
            <Home className="w-4 h-4" /> Ir al Inicio
          </Button>
        </Link>
      </div>
      <p className="text-[10px] text-muted-foreground uppercase font-mono mt-8">
        Ref: {error.digest || "N/A"}
      </p>
    </div>
  );
}
