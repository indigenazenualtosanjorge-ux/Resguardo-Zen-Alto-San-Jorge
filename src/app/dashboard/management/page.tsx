
"use client";

import { useState, useEffect, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  Search, 
  UserPlus, 
  Archive, 
  Pencil,
  Loader2,
  Map as MapIcon,
  Home,
  UserX,
  Undo2,
  ShieldAlert,
  History,
  ShieldCheck,
  UserCog,
  Landmark,
  Building2,
  Trash2,
  ScrollText,
  ClipboardCheck
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { toast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFirestore, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection, doc, getDocs, query, where } from 'firebase/firestore';
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { calculateVigencia } from '@/lib/census-store';
import { ScrollArea } from '@/components/ui/scroll-area';
import { COLOMBIA_GEO_DATA, DEPARTAMENTOS_LIST } from '@/lib/colombia-geo';
import { cn } from '@/lib/utils';
import { getAlcaldiaData, getGobernacionData } from '@/lib/alcaldia-registry';

/**
 * @fileOverview Panel de Gestión de Autoridades y Memoria Histórica Zenú.
 * Acuerdo N°336 de 2014.
 * Blindaje: JUAN HUMBERTO VEGA SANCHEZ es INEDITABLE e INBORRABLE (Autoridad Vitalicia).
 * Automatización: NIT y Enlace Étnico automáticos según geografía.
 * Edición Restringida: La ubicación territorial (Dep/Mun) no se puede cambiar en edición.
 */

export default function ManagementPage() {
  const db = useFirestore();
  const { user } = useUser();
  const currentYear = calculateVigencia();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [isMaster, setIsMaster] = useState(false);
  const [currentUserName, setCurrentUserName] = useState('');
  const [isMounted, setIsMounted] = useState(false);
  
  const accessQuery = useMemoFirebase(() => (db && user) ? collection(db, 'communityAccess') : null, [db, user]);
  const archiveQuery = useMemoFirebase(() => (db && user) ? collection(db, 'archivedRecords') : null, [db, user]);
  const secretariesQuery = useMemoFirebase(() => (db && user) ? collection(db, 'secretarios') : null, [db, user]);
  const alcaldiasQuery = useMemoFirebase(() => (db && user) ? collection(db, 'alcaldias') : null, [db, user]);
  const veeduriasDeptQuery = useMemoFirebase(() => (db && user) ? collection(db, 'veeduriasDept') : null, [db, user]);

  const { data: accessData, isLoading: isAccessLoading } = useCollection(accessQuery);
  const { data: archives, isLoading: isArchiveLoading } = useCollection(archiveQuery);
  const { data: secretarios, isLoading: isSecLoading } = useCollection(secretariesQuery);
  const { data: alcaldias, isLoading: isAlcLoading } = useCollection(alcaldiasQuery);
  const { data: veeduriasDept, isLoading: isDeptLoading } = useCollection(veeduriasDeptQuery);

  const [addGovOpen, setAddGovOpen] = useState(false);
  const [editGovOpen, setEditGovOpen] = useState(false);
  const [addSecOpen, setAddSecOpen] = useState(false);
  const [editSecOpen, setEditSecOpen] = useState(false);
  const [addAlcOpen, setAddAlcOpen] = useState(false);
  const [editAlcOpen, setEditAlcOpen] = useState(false);
  const [addDeptOpen, setAddDeptOpen] = useState(false);
  const [editDeptOpen, setEditDeptOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [clearArchiveConfirmOpen, setClearArchiveConfirmOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{id: string, path: string, name: string, fullData: any} | null>(null);
  
  const [newGov, setNewGov] = useState({ community: '', governorName: '', documento: '', password: '', departamento: 'CÓRDOBA', municipio: '' });
  const [editingGov, setEditingGov] = useState<any>(null);
  const [newSec, setNewSec] = useState({ name: '', documento: '', password: '', role: 'Secretario' });
  const [editingSec, setEditingSec] = useState<any>(null);
  const [newAlc, setNewAlc] = useState({ name: '', municipio: '', departamento: 'CÓRDOBA', nit: '', ethnicLiaison: '', password: '' });
  const [editingAlc, setEditingAlc] = useState<any>(null);
  const [newDept, setNewDept] = useState({ name: '', departamento: 'CÓRDOBA', nit: '', ethnicLiaison: '', password: '' });
  const [editingDept, setEditingDept] = useState<any>(null);

  useEffect(() => {
    setIsMounted(true);
    const userStr = localStorage.getItem('zenu_user');
    if (userStr) {
      const userData = JSON.parse(userStr);
      setIsMaster(userData.isMaster || false);
      setCurrentUserName(userData.name);
    }
  }, []);

  const executeArchive = async () => {
    if (!db || !deleteConfirm) return;
    const { id, path, fullData } = deleteConfirm;

    const isVitalicia = fullData.name?.toUpperCase().includes("JUAN HUMBERTO VEGA SANCHEZ") || id === 'master';
    if (path === 'secretarios' && isVitalicia) {
      toast({ variant: "destructive", title: "Acceso Denegado", description: "El Secretario Mayor es vitalicio e inborrable." });
      setDeleteConfirm(null);
      return;
    }
    
    if (path === 'communityAccess') {
      const communityName = (fullData.community || "").toUpperCase();
      const qCensus = query(collection(db, 'censusRecords'), where('COMUNIDAD INDIGENA', '==', communityName));
      const snapCensus = await getDocs(qCensus);
      snapCensus.forEach(docSnap => {
        const archiveRef = doc(collection(db, 'archivedRecords'), docSnap.id);
        setDocumentNonBlocking(archiveRef, { ...docSnap.data(), entityType: 'comunero', archivedAt: Date.now(), archivedBy: currentUserName, originalCollection: 'censusRecords' }, { merge: true });
        deleteDocumentNonBlocking(doc(db, 'censusRecords', docSnap.id));
      });
    }

    const entityTypeMap: Record<string, string> = {
      'communityAccess': 'governor',
      'secretarios': 'secretario',
      'alcaldias': 'alcaldia',
      'veeduriasDept': 'veeduria_dept'
    };
    const entityType = entityTypeMap[path] || 'otro';
    
    setDocumentNonBlocking(doc(db, 'archivedRecords', id), { ...fullData, entityType, archivedAt: Date.now(), archivedBy: currentUserName, originalCollection: path }, { merge: true });
    deleteDocumentNonBlocking(doc(db, path, id));
    
    setDeleteConfirm(null);
    toast({ title: "Movido al Resguardo Histórico" });
  };

  const handleRestoreRecord = (record: any) => {
    if (!db) return;
    const targetCollMap: Record<string, string> = {
      'governor': 'communityAccess',
      'secretario': 'secretarios',
      'alcaldia': 'alcaldias',
      'veeduria_dept': 'veeduriasDept',
      'comunero': 'censusRecords',
      'acta': 'meetings',
      'asistencia': 'attendanceRecords'
    };
    const targetColl = record.originalCollection || targetCollMap[record.entityType] || 'censusRecords';
    const { entityType, archivedAt, archivedBy, originalCollection, ...originalData } = record;
    setDocumentNonBlocking(doc(db, targetColl, record.id), { ...originalData, updatedAt: Date.now() }, { merge: true });
    deleteDocumentNonBlocking(doc(db, 'archivedRecords', record.id));
    toast({ title: "Registro Restaurado" });
  };

  const handlePermanentDeleteArchive = (id: string) => {
    if (!db) return;
    deleteDocumentNonBlocking(doc(db, 'archivedRecords', id));
    toast({ title: "Eliminado definitivamente" });
  };

  const handleClearArchive = () => {
    if (!db || !archives || !isMaster) return;
    archives.forEach(r => deleteDocumentNonBlocking(doc(db, 'archivedRecords', r.id)));
    setClearArchiveConfirmOpen(false);
    toast({ title: "Memoria Histórica Vaciada" });
  };

  const updateMunicipalityData = (municipio: string, isEdit: boolean) => {
    const info = getAlcaldiaData(municipio);
    if (isEdit) {
      setEditingAlc({ ...editingAlc, municipio, name: info.name, nit: info.nit });
    } else {
      setNewAlc({ ...newAlc, municipio, name: info.name, nit: info.nit });
    }
  };

  const updateDepartmentData = (departamento: string, isEdit: boolean) => {
    const info = getGobernacionData(departamento);
    if (isEdit) {
      setEditingDept({ ...editingDept, departamento, name: info.name, nit: info.nit, ethnicLiaison: info.ethnicLiaison });
    } else {
      setNewDept({ ...newDept, departamento, name: info.name, nit: info.nit, ethnicLiaison: info.ethnicLiaison });
    }
  };

  const handleSaveGov = (e: React.FormEvent, isEdit = false) => {
    e.preventDefault();
    if (!db) return;
    const data = isEdit ? editingGov : newGov;
    const ref = isEdit ? doc(db, 'communityAccess', data.id) : doc(collection(db, 'communityAccess'));
    setDocumentNonBlocking(ref, { 
      ...data, 
      id: ref.id, 
      community: (data.community || "").toUpperCase().trim(), 
      governorName: (data.governorName || "").toUpperCase().trim(), 
      documento: (data.documento || "").toUpperCase().trim(),
      municipio: (data.municipio || "").toUpperCase().trim(),
      departamento: (data.departamento || "").toUpperCase().trim()
    }, { merge: true });
    isEdit ? setEditGovOpen(false) : setAddGovOpen(false);
    toast({ title: isEdit ? "Gobernador Actualizado" : "Gobernador Registrado" });
  };

  const handleSaveSec = (e: React.FormEvent, isEdit = false) => {
    e.preventDefault();
    if (!db) return;
    const data = isEdit ? editingSec : newSec;
    const ref = isEdit ? doc(db, 'secretarios', data.id) : doc(collection(db, 'secretarios'));
    setDocumentNonBlocking(ref, { ...data, id: ref.id, name: (data.name || "").toUpperCase().trim() }, { merge: true });
    isEdit ? setEditSecOpen(false) : setAddSecOpen(false);
    toast({ title: isEdit ? "Secretario Actualizado" : "Secretario Registrado" });
  };

  const handleSaveAlc = (e: React.FormEvent, isEdit = false) => {
    e.preventDefault();
    if (!db) return;
    const data = isEdit ? editingAlc : newAlc;
    const ref = isEdit ? doc(db, 'alcaldias', data.id) : doc(collection(db, 'alcaldias'));
    setDocumentNonBlocking(ref, { 
      ...data, 
      id: ref.id, 
      name: (data.name || "").toUpperCase().trim(), 
      municipio: (data.municipio || "").toUpperCase().trim(), 
      departamento: (data.departamento || "").toUpperCase().trim(),
      ethnicLiaison: (data.ethnicLiaison || "").toUpperCase().trim() 
    }, { merge: true });
    isEdit ? setEditAlcOpen(false) : setAddAlcOpen(false);
    toast({ title: isEdit ? "Alcaldía Actualizada" : "Alcaldía Registrada" });
  };

  const handleSaveDept = (e: React.FormEvent, isEdit = false) => {
    e.preventDefault();
    if (!db) return;
    const data = isEdit ? editingDept : newDept;
    const ref = isEdit ? doc(db, 'veeduriasDept', data.id) : doc(collection(db, 'veeduriasDept'));
    setDocumentNonBlocking(ref, { 
      ...data, 
      id: ref.id, 
      name: (data.name || "").toUpperCase().trim(), 
      departamento: (data.departamento || "").toUpperCase().trim(),
      ethnicLiaison: (data.ethnicLiaison || "").toUpperCase().trim() 
    }, { merge: true });
    isEdit ? setEditDeptOpen(false) : setAddDeptOpen(false);
    toast({ title: isEdit ? "Veeduría Actualizada" : "Veeduría Registrada" });
  };

  const filteredCommunities = useMemo(() => {
    if (!accessData) return [];
    return accessData.filter(c => 
      (c.community || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.governorName || "").toLowerCase().includes(searchTerm.toLowerCase())
    ).sort((a, b) => (a.community || "").localeCompare(b.community || ""));
  }, [accessData, searchTerm]);

  if (!isMounted || isAccessLoading || isSecLoading || isAlcLoading || isDeptLoading) {
    return <div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><ShieldAlert className="w-10 h-10 text-rose-600" /> Gestión de Autoridades</h1>
          <p className="text-muted-foreground font-semibold uppercase text-[10px] tracking-[0.2em] mt-2">Vigencia {currentYear} • Secretaría Mayor</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/dashboard"><Button variant="outline" className="gap-2 border-primary text-primary font-bold h-12 px-6 rounded-2xl shadow-sm"><Home className="w-5 h-5" /> Inicio</Button></Link>
          {isMaster && (
            <Button onClick={() => setRecoveryOpen(true)} className="gap-2 rounded-full h-12 px-8 font-black text-amber-700 bg-amber-200 hover:bg-amber-300 shadow-lg border-2 border-amber-400/30">
              <History className="w-6 h-6" /> Resguardo Histórico
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="governors" className="space-y-6">
        <TabsList className="bg-white border-b w-full justify-start gap-8 h-auto p-0 overflow-x-auto">
          <TabsTrigger value="governors" className="px-6 py-5 font-black uppercase text-xs">Gobernadores</TabsTrigger>
          <TabsTrigger value="secretaries" className="px-6 py-5 font-black uppercase text-xs">Cuerpo de Secretaría</TabsTrigger>
          <TabsTrigger value="alcaldias" className="px-6 py-5 font-black uppercase text-xs">Veeduría Municipal</TabsTrigger>
          <TabsTrigger value="departamental" className="px-6 py-5 font-black uppercase text-xs">Veeduría Departamental</TabsTrigger>
        </TabsList>

        <TabsContent value="governors" className="space-y-6">
          <div className="relative">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-6 h-6 text-muted-foreground/30" />
            <Input placeholder="Buscar autoridad local..." className="bg-white h-16 pl-14 rounded-[32px] border-none shadow-md uppercase font-bold text-lg" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
          <Card className="border-none shadow-2xl overflow-hidden rounded-[40px] bg-white">
            <CardHeader className="flex flex-row items-center justify-between bg-muted/10 p-8">
              <CardTitle className="text-primary text-2xl font-black uppercase">Gobernadores Activos</CardTitle>
              {isMaster && <Button onClick={() => { setNewGov({ community: '', governorName: '', documento: '', password: '', departamento: 'CÓRDOBA', municipio: '' }); setAddGovOpen(true); }} className="bg-primary text-white font-bold h-12 px-8 rounded-2xl"><UserPlus className="w-5 h-5 mr-2" /> Nueva Autoridad</Button>}
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-muted/30"><TableRow><TableHead className="font-black uppercase text-[10px] pl-10">Parcialidad</TableHead><TableHead className="font-black uppercase text-[10px]">Gobernador</TableHead><TableHead className="font-black uppercase text-[10px]">Identificación</TableHead><TableHead className="text-right font-black uppercase text-[10px] pr-10">Mando</TableHead></TableRow></TableHeader>
                <TableBody>
                  {filteredCommunities.map(comm => (
                    <TableRow key={comm.id} className="hover:bg-primary/5 h-20 transition-colors">
                      <TableCell className="pl-10"><div className="flex items-center gap-3"><MapIcon className="w-5 h-5 text-primary" /><span className="font-black text-primary uppercase text-sm">{comm.community}</span></div></TableCell>
                      <TableCell className="font-bold text-xs uppercase">{comm.governorName}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{comm.documento || '-'}</TableCell>
                      <TableCell className="text-right pr-10">
                        {isMaster && (
                          <div className="flex justify-end gap-3">
                            <Button variant="ghost" size="icon" className="text-primary" onClick={() => { setEditingGov({...comm}); setEditGovOpen(true); }}><Pencil className="w-5 h-5" /></Button>
                            <Button variant="ghost" size="icon" onClick={() => setDeleteConfirm({ id: comm.id, path: 'communityAccess', name: comm.community, fullData: comm })} className="text-rose-600"><UserX className="w-5 h-5" /></Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="secretaries">
           <Card className="border-none shadow-2xl rounded-[40px] bg-white overflow-hidden">
             <CardHeader className="bg-indigo-50 p-8 flex flex-row items-center justify-between">
               <CardTitle className="text-indigo-900 font-black uppercase">Cuerpo de Secretaría</CardTitle>
               {isMaster && <Button onClick={() => { setNewSec({ name: '', documento: '', password: '', role: 'Secretario' }); setAddSecOpen(true); }} className="bg-indigo-700 text-white font-bold h-12 px-8 rounded-2xl"><UserCog className="w-5 h-5 mr-2" /> Nuevo Secretario</Button>}
             </CardHeader>
             <Table>
               <TableHeader className="bg-muted/10"><TableRow><TableHead className="pl-10 uppercase font-black text-[10px]">Nombre</TableHead><TableHead className="uppercase font-black text-[10px]">Identificación</TableHead><TableHead className="text-right pr-10 uppercase font-black text-[10px]">Mando</TableHead></TableRow></TableHeader>
               <TableBody>
                 {secretarios?.map(sec => {
                   const isVitalicia = sec.name?.toUpperCase().includes("JUAN HUMBERTO VEGA SANCHEZ") || sec.id === 'master';
                   return (
                    <TableRow key={sec.id} className="h-20 hover:bg-indigo-50/20 transition-colors">
                      <TableCell className="pl-10"><span className="font-black text-indigo-900 uppercase text-sm">{sec.name}</span></TableCell>
                      <TableCell className="text-xs font-mono font-bold text-muted-foreground">{sec.documento || '-'}</TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex justify-end gap-3 items-center">
                          {isVitalicia ? (
                            <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200 text-[8px] uppercase font-black px-6 h-9 rounded-xl shadow-sm"><ShieldCheck className="w-4 h-4 mr-2" /> Autoridad Vitalicia</Badge>
                          ) : (
                            <>
                              <Button variant="ghost" size="icon" className="text-indigo-600" onClick={() => { setEditingSec({...sec}); setEditSecOpen(true); }}><Pencil className="w-5 h-5" /></Button>
                              {isMaster && <Button variant="ghost" size="icon" className="text-rose-600" onClick={() => setDeleteConfirm({ id: sec.id, path: 'secretarios', name: sec.name, fullData: sec })}><UserX className="w-5 h-5" /></Button>}
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                   );
                 })}
               </TableBody>
             </Table>
           </Card>
        </TabsContent>

        <TabsContent value="alcaldias">
           <Card className="border-none shadow-2xl rounded-[40px] bg-white overflow-hidden">
             <CardHeader className="bg-amber-50 p-8 flex flex-row items-center justify-between">
               <CardTitle className="text-amber-900 font-black uppercase">Veeduría Municipal</CardTitle>
               {isMaster && <Button onClick={() => { setNewAlc({ name: '', municipio: '', departamento: 'CÓRDOBA', nit: '', ethnicLiaison: '', password: '' }); setAddAlcOpen(true); }} className="bg-amber-600 text-white font-bold h-12 px-8 rounded-2xl"><Building2 className="w-5 h-5 mr-2" /> Nueva Alcaldía</Button>}
             </CardHeader>
             <Table>
               <TableHeader className="bg-muted/10"><TableRow><TableHead className="pl-10 uppercase font-black text-[10px]">Entidad</TableHead><TableHead className="uppercase font-black text-[10px]">Municipio</TableHead><TableHead className="text-right pr-10 uppercase font-black text-[10px]">Mando</TableHead></TableRow></TableHeader>
               <TableBody>
                 {alcaldias?.map(alc => (
                   <TableRow key={alc.id} className="h-16 hover:bg-amber-50/20 transition-colors">
                     <TableCell className="pl-10"><div><p className="font-black text-amber-900 uppercase text-sm">{alc.name}</p><p className="text-[8px] font-bold text-muted-foreground uppercase">NIT: {alc.nit}</p></div></TableCell>
                     <TableCell className="font-bold text-xs uppercase">{alc.municipio}</TableCell>
                     <TableCell className="text-right pr-10">
                       <div className="flex justify-end gap-3">
                         <Button variant="ghost" size="icon" className="text-amber-700" onClick={() => { setEditingAlc({...alc}); setEditAlcOpen(true); }}><Pencil className="w-5 h-5" /></Button>
                         {isMaster && <Button variant="ghost" size="icon" className="text-rose-600" onClick={() => setDeleteConfirm({ id: alc.id, path: 'alcaldias', name: alc.name, fullData: alc })}><UserX className="w-5 h-5" /></Button>}
                       </div>
                     </TableCell>
                   </TableRow>
                 ))}
               </TableBody>
             </Table>
           </Card>
        </TabsContent>

        <TabsContent value="departamental">
           <Card className="border-none shadow-2xl rounded-[40px] bg-white overflow-hidden">
             <CardHeader className="bg-emerald-50 p-8 flex flex-row items-center justify-between">
               <CardTitle className="text-emerald-900 font-black uppercase">Veeduría Departamental</CardTitle>
               {isMaster && <Button onClick={() => { setNewDept({ name: '', departamento: 'CÓRDOBA', nit: '', ethnicLiaison: '', password: '' }); setAddDeptOpen(true); }} className="bg-emerald-700 text-white font-bold h-12 px-8 rounded-2xl"><Landmark className="w-5 h-5 mr-2" /> Nueva Veeduría</Button>}
             </CardHeader>
             <Table>
               <TableHeader className="bg-muted/10"><TableRow><TableHead className="pl-10 uppercase font-black text-[10px]">Entidad</TableHead><TableHead className="uppercase font-black text-[10px]">Departamento</TableHead><TableHead className="text-right pr-10 uppercase font-black text-[10px]">Mando</TableHead></TableRow></TableHeader>
               <TableBody>
                 {veeduriasDept?.map(dept => (
                   <TableRow key={dept.id} className="h-16 hover:bg-emerald-50/20 transition-colors">
                     <TableCell className="pl-10"><div><p className="font-black text-emerald-900 uppercase text-sm">{dept.name}</p><p className="text-[8px] font-bold text-muted-foreground uppercase">NIT: {dept.nit || '-'}</p></div></TableCell>
                     <TableCell className="font-bold text-xs uppercase">{dept.departamento}</TableCell>
                     <TableCell className="text-right pr-10">
                       <div className="flex justify-end gap-3">
                         <Button variant="ghost" size="icon" className="text-emerald-700" onClick={() => { setEditingDept({...dept}); setEditDeptOpen(true); }}><Pencil className="w-5 h-5" /></Button>
                         {isMaster && <Button variant="ghost" size="icon" className="text-rose-600" onClick={() => setDeleteConfirm({ id: dept.id, path: 'veeduriasDept', name: dept.name, fullData: dept })}><UserX className="w-5 h-5" /></Button>}
                       </div>
                     </TableCell>
                   </TableRow>
                 ))}
               </TableBody>
             </Table>
           </Card>
        </TabsContent>
      </Tabs>

      {/* DIÁLOGO GOBERNADORES */}
      <Dialog open={addGovOpen || editGovOpen} onOpenChange={(open) => { setAddGovOpen(false); setEditGovOpen(false); }}>
        <DialogContent className="max-w-2xl rounded-[32px] border-none shadow-2xl">
          <DialogHeader className="bg-primary text-white p-6 -m-6 mb-6 rounded-t-[32px]">
            <DialogTitle className="text-xl font-black uppercase flex items-center gap-3"><UserPlus className="w-6 h-6" /> {editGovOpen ? 'Actualizar Mando Local' : 'Nuevo Gobernador'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => handleSaveGov(e, editGovOpen)} className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">Comunidad / Parcialidad</Label>
                <Input 
                  value={(editGovOpen ? editingGov?.community : newGov?.community) || ''} 
                  onChange={e => !editGovOpen && setNewGov({...newGov, community: e.target.value})} 
                  readOnly={editGovOpen}
                  required 
                  className={cn("uppercase font-bold h-12 rounded-xl", editGovOpen && "bg-muted/30 opacity-60")} 
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">Nombre del Gobernador</Label>
                <Input 
                  value={(editGovOpen ? editingGov?.governorName : newGov?.governorName) || ''} 
                  onChange={e => editGovOpen ? setEditingGov({...editingGov, governorName: e.target.value}) : setNewGov({...newGov, governorName: e.target.value})} 
                  required 
                  className="uppercase font-bold h-12 rounded-xl" 
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">Identificación (Cédula)</Label>
                <Input 
                  value={(editGovOpen ? editingGov?.documento : newGov?.documento) || ''} 
                  onChange={e => editGovOpen ? setEditingGov({...editingGov, documento: e.target.value}) : setNewGov({...newGov, documento: e.target.value})} 
                  required 
                  className="h-12 rounded-xl font-bold uppercase" 
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">Clave Institucional</Label>
                <Input 
                  type="password" 
                  value={(editGovOpen ? editingGov?.password : newGov?.password) || ''} 
                  onChange={e => editGovOpen ? setEditingGov({...editingGov, password: e.target.value}) : setNewGov({...newGov, password: e.target.value})} 
                  required 
                  className="h-12 rounded-xl" 
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">Departamento</Label>
                <Select 
                  value={(editGovOpen ? editingGov?.departamento : newGov?.departamento) || ''} 
                  onValueChange={v => editGovOpen ? setEditingGov({...editingGov, departamento: v, municipio: ''}) : setNewGov({...newGov, departamento: v, municipio: ''})}
                  disabled={editGovOpen}
                >
                  <SelectTrigger className={cn("h-12 rounded-xl uppercase font-bold", editGovOpen && "bg-muted/30 opacity-60")}><SelectValue placeholder="..." /></SelectTrigger>
                  <SelectContent className="bg-white">{DEPARTAMENTOS_LIST.map(d => <SelectItem key={d} value={d}>{d.toUpperCase()}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">Municipio</Label>
                <Select 
                  value={(editGovOpen ? editingGov?.municipio : newGov?.municipio) || ''} 
                  onValueChange={v => editGovOpen ? setEditingGov({...editingGov, municipio: v}) : setNewGov({...newGov, municipio: v})} 
                  disabled={editGovOpen || !(editGovOpen ? editingGov?.departamento : newGov?.departamento)}
                >
                  <SelectTrigger className={cn("h-12 rounded-xl uppercase font-bold", editGovOpen && "bg-muted/30 opacity-60")}><SelectValue placeholder="..." /></SelectTrigger>
                  <SelectContent className="bg-white">
                    {(COLOMBIA_GEO_DATA[(editGovOpen ? editingGov?.departamento : newGov?.departamento) || ''] || []).map(m => <SelectItem key={m} value={m}>{m.toUpperCase()}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button type="submit" className="w-full bg-primary font-black h-14 rounded-2xl shadow-xl uppercase mt-4">Guardar Cambios Oficiales</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO SECRETARIOS */}
      <Dialog open={addSecOpen || editSecOpen} onOpenChange={(open) => { setAddSecOpen(false); setEditSecOpen(false); }}>
        <DialogContent className="max-w-md rounded-[32px] border-none shadow-2xl">
          <DialogHeader className="bg-indigo-700 text-white p-6 -m-6 mb-6 rounded-t-[32px]">
            <DialogTitle className="text-xl font-black uppercase flex items-center gap-3"><UserCog className="w-6 h-6" /> {editSecOpen ? 'Editar Secretario Auxiliar' : 'Nuevo Secretario'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => handleSaveSec(e, editSecOpen)} className="space-y-4 py-4">
            <div className="space-y-1">
              <Label className="text-[10px] font-bold uppercase opacity-60">Nombre Completo</Label>
              <Input 
                value={(editSecOpen ? editingSec?.name : newSec?.name) || ''} 
                onChange={e => editSecOpen ? setEditingSec({...editingSec, name: e.target.value}) : setNewSec({...newSec, name: e.target.value})} 
                required 
                className="uppercase font-bold h-12 rounded-xl" 
                readOnly={editSecOpen && (editingSec?.name?.toUpperCase().includes("JUAN HUMBERTO VEGA SANCHEZ") || editingSec?.id === 'master')}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] font-bold uppercase opacity-60">Documento</Label>
              <Input 
                value={(editSecOpen ? editingSec?.documento : newSec?.documento) || ''} 
                onChange={e => editSecOpen ? setEditingSec({...editingSec, documento: e.target.value}) : setNewSec({...newSec, documento: e.target.value})} 
                required 
                className="h-12 rounded-xl" 
                readOnly={editSecOpen && (editingSec?.name?.toUpperCase().includes("JUAN HUMBERTO VEGA SANCHEZ") || editingSec?.id === 'master')}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] font-bold uppercase opacity-60">Clave</Label>
              <Input 
                type="password" 
                value={(editSecOpen ? editingSec?.password : newSec?.password) || ''} 
                onChange={e => editSecOpen ? setEditingSec({...editingSec, password: e.target.value}) : setNewSec({...newSec, password: e.target.value})} 
                required 
                className="h-12 rounded-xl" 
                readOnly={editSecOpen && (editingSec?.name?.toUpperCase().includes("JUAN HUMBERTO VEGA SANCHEZ") || editingSec?.id === 'master')}
              />
            </div>
            <Button type="submit" className="w-full bg-indigo-700 font-black h-14 rounded-2xl shadow-xl uppercase mt-4" disabled={editSecOpen && (editingSec?.name?.toUpperCase().includes("JUAN HUMBERTO VEGA SANCHEZ") || editingSec?.id === 'master')}>Guardar Secretario</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO ALCALDÍAS */}
      <Dialog open={addAlcOpen || editAlcOpen} onOpenChange={(open) => { setAddAlcOpen(false); setEditAlcOpen(false); }}>
        <DialogContent className="max-w-2xl rounded-[32px] border-none shadow-2xl">
          <DialogHeader className="bg-amber-600 text-white p-6 -m-6 mb-6 rounded-t-[32px]">
            <DialogTitle className="text-xl font-black uppercase flex items-center gap-3"><Building2 className="w-6 h-6" /> {editAlcOpen ? 'Editar Veeduría Municipal' : 'Nueva Alcaldía'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => handleSaveAlc(e, editAlcOpen)} className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">Departamento</Label>
                <Select 
                  value={(editAlcOpen ? editingAlc?.departamento : newAlc?.departamento) || ''} 
                  onValueChange={v => editAlcOpen ? setEditingAlc({...editingAlc, departamento: v, municipio: ''}) : setNewAlc({...newAlc, departamento: v, municipio: ''})}
                  disabled={editAlcOpen}
                >
                  <SelectTrigger className={cn("h-12 rounded-xl uppercase font-bold", editAlcOpen && "bg-muted/30 opacity-60")}><SelectValue placeholder="..." /></SelectTrigger>
                  <SelectContent className="bg-white">{DEPARTAMENTOS_LIST.map(d => <SelectItem key={d} value={d}>{d.toUpperCase()}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">Municipio</Label>
                <Select 
                  value={(editAlcOpen ? editingAlc?.municipio : newAlc?.municipio) || ''} 
                  onValueChange={v => updateMunicipalityData(v, !!editAlcOpen)}
                  disabled={editAlcOpen || !(editAlcOpen ? editingAlc?.departamento : newAlc?.departamento)}
                >
                  <SelectTrigger className={cn("h-12 rounded-xl uppercase font-bold", editAlcOpen && "bg-muted/30 opacity-60")}><SelectValue placeholder="..." /></SelectTrigger>
                  <SelectContent className="bg-white">{(COLOMBIA_GEO_DATA[(editAlcOpen ? editingAlc?.departamento : newAlc?.departamento) || ''] || []).map(m => <SelectItem key={m} value={m}>{m.toUpperCase()}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1 col-span-2">
                <Label className="text-[10px] font-bold uppercase opacity-60">Entidad (Automático)</Label>
                <Input 
                  value={(editAlcOpen ? editingAlc?.name : newAlc?.name) || ''} 
                  readOnly 
                  className="uppercase font-bold h-12 rounded-xl bg-muted/30" 
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">NIT (Automático)</Label>
                <Input 
                  value={(editAlcOpen ? editingAlc?.nit : newAlc?.nit) || ''} 
                  readOnly 
                  className="h-12 rounded-xl font-bold bg-muted/30" 
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">Enlace Étnico</Label>
                <Input 
                  value={(editAlcOpen ? editingAlc?.ethnicLiaison : newAlc?.ethnicLiaison) || ''} 
                  onChange={e => editAlcOpen ? setEditingAlc({...editingAlc, ethnicLiaison: e.target.value}) : setNewAlc({...newAlc, ethnicLiaison: e.target.value})} 
                  required 
                  className="uppercase font-bold h-12 rounded-xl" 
                />
              </div>
              <div className="space-y-1 col-span-2">
                <Label className="text-[10px] font-bold uppercase opacity-60">Clave de Acceso</Label>
                <Input 
                  type="password" 
                  value={(editAlcOpen ? editingAlc?.password : newAlc?.password) || ''} 
                  onChange={e => editAlcOpen ? setEditingAlc({...editingAlc, password: e.target.value}) : setNewAlc({...newAlc, password: e.target.value})} 
                  required 
                  className="h-12 rounded-xl" 
                />
              </div>
            </div>
            <Button type="submit" className="w-full bg-amber-600 font-black h-14 rounded-2xl shadow-xl uppercase mt-4">Guardar Alcaldía</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO VEEDURÍA DEPARTAMENTAL */}
      <Dialog open={addDeptOpen || editDeptOpen} onOpenChange={(open) => { setAddDeptOpen(false); setEditDeptOpen(false); }}>
        <DialogContent className="max-w-2xl rounded-[32px] border-none shadow-2xl">
          <DialogHeader className="bg-emerald-700 text-white p-6 -m-6 mb-6 rounded-t-[32px]">
            <DialogTitle className="text-xl font-black uppercase flex items-center gap-3"><Landmark className="w-6 h-6" /> {editDeptOpen ? 'Editar Veeduría Departamental' : 'Nueva Veeduría'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => handleSaveDept(e, editDeptOpen)} className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">Departamento</Label>
                <Select 
                  value={(editDeptOpen ? editingDept?.departamento : newDept?.departamento) || ''} 
                  onValueChange={v => updateDepartmentData(v, !!editDeptOpen)}
                  disabled={editDeptOpen}
                >
                  <SelectTrigger className={cn("h-12 rounded-xl uppercase font-bold", editDeptOpen && "bg-muted/30 opacity-60")}><SelectValue placeholder="..." /></SelectTrigger>
                  <SelectContent className="bg-white">{DEPARTAMENTOS_LIST.map(d => <SelectItem key={d} value={d}>{d.toUpperCase()}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1 col-span-2">
                <Label className="text-[10px] font-bold uppercase opacity-60">Entidad (Automático)</Label>
                <Input 
                  value={(editDeptOpen ? editingDept?.name : newDept?.name) || ''} 
                  readOnly 
                  className="uppercase font-bold h-12 rounded-xl bg-muted/30" 
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">NIT (Automático)</Label>
                <Input 
                  value={(editDeptOpen ? editingDept?.nit : newDept?.nit) || ''} 
                  readOnly 
                  className="h-12 rounded-xl font-bold bg-muted/30" 
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase opacity-60">Enlace Étnico (Automático)</Label>
                <Input 
                  value={(editDeptOpen ? editingDept?.ethnicLiaison : newDept?.ethnicLiaison) || ''} 
                  readOnly 
                  className="uppercase font-bold h-12 rounded-xl bg-muted/30" 
                />
              </div>
              <div className="space-y-1 col-span-2">
                <Label className="text-[10px] font-bold uppercase opacity-60">Clave de Acceso</Label>
                <Input 
                  type="password" 
                  value={(editDeptOpen ? editingDept?.password : newDept?.password) || ''} 
                  onChange={e => editDeptOpen ? setEditingDept({...editingDept, password: e.target.value}) : setNewDept({...newDept, password: e.target.value})} 
                  required 
                  className="h-12 rounded-xl" 
                />
              </div>
            </div>
            <Button type="submit" className="w-full bg-emerald-700 font-black h-14 rounded-2xl shadow-xl uppercase mt-4">Guardar Veeduría</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* RESGUARDO HISTÓRICO INTEGRAL */}
      <Dialog open={recoveryOpen} onOpenChange={setRecoveryOpen}>
        <DialogContent className="max-w-5xl rounded-[40px] border-none shadow-2xl p-0 overflow-hidden bg-white">
          <DialogHeader className="bg-amber-600 p-8 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <History className="w-8 h-8" />
                <div><DialogTitle className="text-2xl font-black uppercase">Resguardo Histórico Zenú</DialogTitle><p className="text-white/70 font-bold text-xs uppercase mt-1">Memoria de Gestión Territorial</p></div>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => setClearArchiveConfirmOpen(true)} variant="outline" className="bg-white/10 text-white border-white/20 font-black uppercase text-[9px] h-9"><Trash2 className="w-3.5 h-3.5 mr-1" /> Vaciar Memoria</Button>
                <Badge className="bg-white/20 text-white border-none">{archives?.length || 0} Registros</Badge>
              </div>
            </div>
          </DialogHeader>
          <div className="p-0">
            <Tabs defaultValue="census_archive">
              <TabsList className="bg-muted/30 w-full justify-start rounded-none h-14 px-8 border-b overflow-x-auto">
                <TabsTrigger value="census_archive" className="font-black uppercase text-[10px] gap-2">Comuneros</TabsTrigger>
                <TabsTrigger value="gov_archive" className="font-black uppercase text-[10px] gap-2">Gobernadores</TabsTrigger>
                <TabsTrigger value="sec_archive" className="font-black uppercase text-[10px] gap-2">Secretaría</TabsTrigger>
                <TabsTrigger value="alc_archive" className="font-black uppercase text-[10px] gap-2">Alcaldías</TabsTrigger>
                <TabsTrigger value="dept_archive" className="font-black uppercase text-[10px] gap-2">V. Departamental</TabsTrigger>
                <TabsTrigger value="doc_archive" className="font-black uppercase text-[10px] gap-2">Documentos</TabsTrigger>
              </TabsList>

              <TabsContent value="census_archive" className="p-6 m-0">
                <ScrollArea className="h-[400px]">
                  <Table>
                    <TableHeader><TableRow><TableHead className="text-[10px] font-black uppercase">Nombre</TableHead><TableHead className="text-[10px] font-black uppercase">Origen</TableHead><TableHead className="text-[10px] font-black uppercase text-right pr-8">Mando</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {archives?.filter(r => r.entityType === 'comunero' || !r.entityType).map(record => (
                        <TableRow key={record.id} className="h-14">
                          <TableCell className="font-black uppercase text-xs text-primary">{record.NOMBRES || ''} {record.APELLIDOS || ''}</TableCell>
                          <TableCell className="text-[10px] font-bold uppercase opacity-60">{record["COMUNIDAD INDIGENA"] || "DESCONOCIDO"}</TableCell>
                          <TableCell className="text-right pr-8">
                            <div className="flex justify-end gap-2">
                              <Button variant="ghost" size="sm" onClick={() => handleRestoreRecord(record)} className="text-emerald-600 font-black uppercase text-[9px] gap-1"><Undo2 className="w-3 h-3" /> Restaurar</Button>
                              <Button variant="ghost" size="sm" onClick={() => handlePermanentDeleteArchive(record.id)} className="text-rose-600 font-black uppercase text-[9px] gap-1"><Trash2 className="w-3 h-3" /> Borrar</Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </TabsContent>

              {['governor', 'secretario', 'alcaldia', 'veeduria_dept'].map(role => (
                <TabsContent key={role} value={`${role === 'veeduria_dept' ? 'dept' : role.slice(0,3)}_archive`} className="p-6 m-0">
                  <ScrollArea className="h-[400px]">
                    <Table>
                      <TableHeader><TableRow><TableHead className="text-[10px] font-black uppercase">Nombre</TableHead><TableHead className="text-[10px] font-black uppercase text-right pr-8">Mando</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {archives?.filter(r => r.entityType === role).map(record => (
                          <TableRow key={record.id} className="h-14">
                            <TableCell className="font-black uppercase text-xs text-primary">{record.name || record.governorName || record.community || ''}</TableCell>
                            <TableCell className="text-right pr-8">
                              <div className="flex justify-end gap-2">
                                <Button variant="ghost" size="sm" onClick={() => handleRestoreRecord(record)} className="text-emerald-600 font-black uppercase text-[9px] gap-1"><Undo2 className="w-3 h-3" /> Restaurar</Button>
                                <Button variant="ghost" size="sm" onClick={() => handlePermanentDeleteArchive(record.id)} className="text-rose-600 font-black uppercase text-[9px] gap-1"><Trash2 className="w-3 h-3" /> Borrar</Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                </TabsContent>
              ))}

              <TabsContent value="doc_archive" className="p-6 m-0">
                <ScrollArea className="h-[400px]">
                  <Table>
                    <TableHeader><TableRow><TableHead className="text-[10px] font-black uppercase">Tipo</TableHead><TableHead className="text-[10px] font-black uppercase">Asunto</TableHead><TableHead className="text-[10px] font-black uppercase text-right pr-8">Mando</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {archives?.filter(r => ['acta', 'asistencia'].includes(r.entityType)).map(record => (
                        <TableRow key={record.id} className="h-14">
                          <TableCell>{record.entityType === 'acta' ? <ScrollText className="w-4 h-4 text-amber-600" /> : <ClipboardCheck className="w-4 h-4 text-emerald-600" />}</TableCell>
                          <TableCell className="font-black uppercase text-xs text-primary">{record.label || record.subject || 'Documento Territorial'}</TableCell>
                          <TableCell className="text-right pr-8">
                            <div className="flex justify-end gap-2">
                              <Button variant="ghost" size="sm" onClick={() => handleRestoreRecord(record)} className="text-emerald-600 font-black uppercase text-[9px] gap-1"><Undo2 className="w-3 h-3" /> Restaurar</Button>
                              <Button variant="ghost" size="sm" onClick={() => handlePermanentDeleteArchive(record.id)} className="text-rose-600 font-black uppercase text-[9px] gap-1"><Trash2 className="w-3 h-3" /> Borrar</Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </div>
          <div className="p-6 bg-muted/10 border-t flex justify-end">
            <Button onClick={() => setRecoveryOpen(false)} className="bg-amber-600 font-black uppercase text-[10px] h-10 px-10 rounded-xl">Cerrar Memoria</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* CONFIRMACIÓN DE ARCHIVO INDIVIDUAL */}
      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent className="rounded-[40px] border-none shadow-2xl p-0 overflow-hidden">
          <div className="bg-rose-700 p-8 text-white">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-2xl font-black uppercase">Retirar del Mando Activo</AlertDialogTitle>
            </AlertDialogHeader>
          </div>
          <div className="p-10 text-center space-y-4">
            <p className="text-lg font-black uppercase">¿Mover al Histórico: <span className="text-rose-700">{deleteConfirm?.name}</span>?</p>
            <p className="text-xs font-bold text-muted-foreground">Esta acción retirará la autoridad del mando central. Podrá ser restaurada desde el Resguardo Histórico.</p>
          </div>
          <AlertDialogFooter className="p-8 bg-muted/10 gap-4">
            <AlertDialogCancel className="rounded-2xl h-14 font-black uppercase text-xs">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={executeArchive} className="bg-rose-700 text-white rounded-2xl h-14 font-black uppercase text-xs">Confirmar Archivo</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* VACIADO DE MEMORIA */}
      <AlertDialog open={clearArchiveConfirmOpen} onOpenChange={setClearArchiveConfirmOpen}>
        <AlertDialogContent className="rounded-3xl border-none shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-black text-rose-600 uppercase">¿Vaciar Resguardo Histórico?</AlertDialogTitle>
            <AlertDialogDescription className="text-sm font-bold opacity-70">Esta acción borrará permanentemente TODOS los registros eliminados. No hay marcha atrás.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl font-bold">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleClearArchive} className="bg-rose-600 text-white rounded-xl font-bold">Borrar Todo Permanentemente</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
