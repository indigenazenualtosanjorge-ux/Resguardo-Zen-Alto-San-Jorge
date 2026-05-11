
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Trash2, Plus, ArrowLeft, Settings2, Save, GripVertical, Loader2, ShieldAlert } from 'lucide-react';
import { DEFAULT_FIELDS, calculateVigencia } from '@/lib/census-store';
import { toast } from '@/hooks/use-toast';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { useFirestore, useDoc, useMemoFirebase, useUser } from '@/firebase';
import { doc } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { ScrollArea } from '@/components/ui/scroll-area';

/**
 * @fileOverview Panel de Configuración de la Encuesta Nacional.
 * Permite al Secretario Mayor gestionar exclusivamente la estructura del censo.
 */

export default function FormConfigPage() {
  const router = useRouter();
  const db = useFirestore();
  const { user } = useUser();
  const currentYear = calculateVigencia();
  
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [fields, setFields] = useState<string[]>([]);
  const [newFieldName, setNewFieldName] = useState('');

  const configId = 'global_config';
  const settingsRef = useMemoFirebase(() => (db && user) ? doc(db, 'settings', configId) : null, [db, user]);
  const { data: config, isLoading } = useDoc(settingsRef);

  useEffect(() => {
    const userStr = localStorage.getItem('zenu_user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    const masterStatus = userData.role === 'secretario' && userData.isMaster;
    
    if (masterStatus) {
      setIsAuthorized(true);
    } else {
      setIsAuthorized(false);
      toast({
        variant: "destructive",
        title: "Acceso Denegado",
        description: "Esta es una facultad exclusiva del Secretario Mayor del Resguardo."
      });
      router.push('/dashboard');
    }
  }, [router]);

  useEffect(() => {
    if (config) {
      setFields(config.formFields || DEFAULT_FIELDS);
    } else if (!isLoading) {
      setFields(DEFAULT_FIELDS);
    }
  }, [config, isLoading]);

  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldName.trim()) return;
    
    const upperName = newFieldName.trim().toUpperCase();
    if (fields.includes(upperName)) {
      toast({ variant: "destructive", title: "Campo duplicado", description: "Este campo ya existe en la encuesta oficial." });
      return;
    }

    setFields([...fields, upperName]);
    setNewFieldName('');
  };

  const removeField = (fieldName: string) => {
    const criticalFields = ["VIGENCIA", "RESGUARDO INDIGENA", "COMUNIDAD INDIGENA", "FAMILIA", "NUMERO DOCUMENTO", "FECHA NACIMIENTO", "USUARIO"];
    if (criticalFields.includes(fieldName)) {
      toast({ variant: "destructive", title: "Campo Protegido", description: "Este punto es esencial para la integridad del censo nacional Zenú." });
      return;
    }
    setFields(fields.filter(f => f !== fieldName));
  };

  const handleSave = () => {
    if (!db || !settingsRef) return;
    setDocumentNonBlocking(settingsRef, {
      id: configId,
      formFields: fields,
      updatedAt: Date.now()
    }, { merge: true });
    
    toast({
      title: "Actualización Global Exitosa",
      description: "La estructura de la encuesta se ha propagado a todos los territorios.",
    });
  };

  if (isAuthorized === null || isLoading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="animate-spin text-primary w-12 h-12" />
          <p className="font-bold text-primary animate-pulse uppercase tracking-widest text-xs">Validando Autoridad...</p>
        </div>
      </div>
    );
  }

  if (isAuthorized === false) return null;

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3">
            <Settings2 className="w-8 h-8" /> Encuesta Oficial del Censo
          </h1>
          <div className="text-muted-foreground font-medium text-sm flex items-center gap-2 mt-1">
            <span>Gestión de la Autonomía Documental del Resguardo Alto San Jorge.</span>
            <Badge variant="secondary" className="font-black">NIT: 900876151-8</Badge>
          </div>
        </div>
        <div className="flex gap-3">
          <Link href="/dashboard/management">
            <Button variant="outline" className="gap-2 border-primary text-primary font-bold rounded-xl h-11 px-6 shadow-sm">
              <ArrowLeft className="w-4 h-4" /> Volver a Gestión
            </Button>
          </Link>
          <Button onClick={handleSave} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 h-11 px-8 rounded-xl shadow-lg">
            <Save className="w-5 h-5" /> Guardar y Actualizar Todo
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4">
          <Card className="border-none shadow-md bg-white rounded-3xl">
            <CardHeader>
              <CardTitle className="text-lg">Añadir Punto Nacional</CardTitle>
              <CardDescription>Campos que regirán para todos los territorios.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddField} className="space-y-4">
                <div className="space-y-2">
                  <Label className="font-bold text-[10px] uppercase tracking-widest text-primary/70">Nombre del Campo</Label>
                  <Input 
                    placeholder="EJ: ETNIA O TERRITORIO" 
                    value={newFieldName}
                    onChange={e => setNewFieldName(e.target.value)}
                    className="uppercase h-12 rounded-xl"
                  />
                </div>
                <Button type="submit" className="w-full bg-primary text-white font-bold h-12 rounded-xl shadow-md">
                  <Plus className="w-4 h-4 mr-2" /> Añadir a la Encuesta
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-8">
          <Card className="border-none shadow-2xl overflow-hidden bg-white rounded-[40px]">
            <CardHeader className="bg-primary text-white p-8">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-xl font-black uppercase flex items-center gap-3">
                    Estructura Oficial Vigente <ShieldAlert className="w-6 h-6 text-accent" />
                  </CardTitle>
                  <CardDescription className="text-white/70 font-bold uppercase text-[10px] tracking-widest mt-1">
                    Resguardo Alto San Jorge • Vigencia {currentYear} Automática
                  </CardDescription>
                </div>
                <Badge className="bg-accent text-accent-foreground font-black px-4 h-8 rounded-full">
                  {fields.length} Campos Definidos
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[600px]">
                <Table>
                  <TableHeader className="bg-muted/10 sticky top-0 z-10">
                    <TableRow>
                      <TableHead className="w-16"></TableHead>
                      <TableHead className="font-black uppercase text-[10px] tracking-widest">Orden / Punto de la Encuesta</TableHead>
                      <TableHead className="text-right font-black uppercase text-[10px] tracking-widest pr-8">Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {fields.map((field, index) => {
                      const isCritical = ["VIGENCIA", "RESGUARDO INDIGENA", "COMUNIDAD INDIGENA", "FAMILIA", "NUMERO DOCUMENTO", "FECHA NACIMIENTO", "USUARIO"].includes(field);
                      return (
                        <TableRow key={field} className="hover:bg-muted/5 transition-colors group">
                          <TableCell><GripVertical className="w-4 h-4 text-muted-foreground/30" /></TableCell>
                          <TableCell>
                            <div className="flex items-center gap-4 py-3">
                              <Badge variant="outline" className="font-mono text-[10px] h-7 w-7 flex items-center justify-center p-0 rounded-full bg-white shadow-sm">{index + 1}</Badge>
                              <span className={`font-black text-sm uppercase tracking-tight ${isCritical ? 'text-primary' : 'text-foreground'}`}>{field}</span>
                              {isCritical && <Badge className="bg-primary/10 text-primary border-primary/20 text-[8px] uppercase font-black px-2 h-5">Protegido</Badge>}
                            </div>
                          </TableCell>
                          <TableCell className="text-right pr-8">
                            {!isCritical ? (
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="text-destructive hover:bg-destructive/10 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={() => removeField(field)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            ) : (
                              <ShieldAlert className="w-4 h-4 text-primary/20 ml-auto" />
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
