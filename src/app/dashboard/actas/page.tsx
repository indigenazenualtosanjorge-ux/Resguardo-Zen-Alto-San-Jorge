
"use client";

import { useState, useEffect, useMemo, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  FileText, 
  Plus, 
  Trash2, 
  Search, 
  UploadCloud, 
  Eye, 
  MapPin, 
  ArrowLeft, 
  Archive, 
  Loader2, 
  ClipboardCheck, 
  ScrollText, 
  Building2, 
  Download, 
  AlertTriangle,
  Save,
  Users,
  ChevronRight,
  Map as MapIcon,
  X,
  Image as ImageIcon,
  Video,
  FileSpreadsheet,
  Presentation,
  File as FileIcon
} from 'lucide-react';
import { MeetingActa, MeetingFile } from '@/types/census';
import { toast } from '@/hooks/use-toast';
import Link from 'next/link';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { useFirestore, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection, doc, query, where } from 'firebase/firestore';
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import Image from 'next/image';
import { calculateVigencia } from '@/lib/census-store';

/**
 * @fileOverview Archivo de Documentos Oficiales Territorial Zenú.
 * Soporta múltiples evidencias con previsualización.
 * Se ha eliminado la vista global para fortalecer el control por jurisdicción.
 */

export default function ActasPage() {
  const db = useFirestore();
  const { user } = useUser();
  const currentYear = calculateVigencia();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [communitySearch, setCommunitySearch] = useState('');
  const [selectedCommunity, setSelectedCommunity] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<{id: string, coll: 'meetings' | 'attendanceRecords'} | null>(null);
  const [viewingAttendance, setViewingAttendance] = useState<any>(null);
  const [viewingActa, setViewingActa] = useState<MeetingActa | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [attachedFiles, setAttachedFiles] = useState<MeetingFile[]>([]);
  
  const [formData, setFormData] = useState<Partial<MeetingActa>>({ date: '', subject: '', description: '' });

  useEffect(() => {
    setFormData(prev => ({ ...prev, date: new Date().toISOString().split('T')[0] }));
    const userData = localStorage.getItem('zenu_user');
    if (userData) {
      const parsed = JSON.parse(userData);
      setUserRole(parsed.role);
      if (parsed.role === 'gobernador' && parsed.community) setSelectedCommunity(parsed.community);
    }
  }, []);

  const accessQ = useMemoFirebase(() => (db && user) ? collection(db, 'communityAccess') : null, [db, user]);
  const { data: accessData } = useCollection(accessQ);

  const groupedCommunities = useMemo(() => {
    if (!accessData) return {};
    const filtered = accessData.filter(a => 
      (a.community || "").toLowerCase().includes(communitySearch.toLowerCase()) ||
      (a.municipio || "").toLowerCase().includes(communitySearch.toLowerCase())
    );
    
    const groups: Record<string, Record<string, any[]>> = {};
    filtered.forEach(acc => {
      const dep = (acc.departamento || 'CÓRDOBA').toUpperCase();
      const mun = (acc.municipio || 'SIN MUNICIPIO').toUpperCase();
      if (!groups[dep]) groups[dep] = {};
      if (!groups[dep][mun]) groups[dep][mun] = [];
      groups[dep][mun].push(acc);
    });
    return groups;
  }, [accessData, communitySearch]);

  const actasQuery = useMemoFirebase(() => {
    if (!db || !selectedCommunity || !user) return null;
    return query(collection(db, 'meetings'), where('comunidad', '==', selectedCommunity));
  }, [db, selectedCommunity, user]);
  const { data: actas, isLoading: loadingActas } = useCollection(actasQuery);

  const attendanceQuery = useMemoFirebase(() => {
    if (!db || !selectedCommunity || !user) return null;
    return query(collection(db, 'attendanceRecords'), where('community', '==', selectedCommunity.toUpperCase()));
  }, [db, selectedCommunity, user]);
  const { data: attendances, isLoading: loadingAttendance } = useCollection(attendanceQuery);

  const combinedDocuments = useMemo(() => {
    const docs: any[] = [];
    if (actas) actas.forEach(a => docs.push({ ...a, type: 'acta', sortDate: a.timestamp || 0 }));
    if (attendances) attendances.forEach(att => docs.push({ ...att, type: 'asistencia', subject: att.subject || 'Listado de Asistencia', sortDate: att.timestamp || 0 }));
    return docs.sort((a, b) => b.sortDate - a.sortDate);
  }, [actas, attendances]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const newFiles: MeetingFile[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const reader = new FileReader();
      const filePromise = new Promise<MeetingFile>((resolve) => {
        reader.onload = (event) => {
          resolve({
            name: file.name,
            data: event.target?.result as string,
            type: file.type
          });
        };
      });
      reader.readAsDataURL(file);
      newFiles.push(await filePromise);
    }

    setAttachedFiles(prev => [...prev, ...newFiles]);
    toast({ title: `${files.length} Archivos Preparados` });
  };

  const removeFile = (index: number) => {
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSaveActa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.subject || !formData.date || !selectedCommunity || !db) return;
    const newActaRef = doc(collection(db, 'meetings'));
    const actaPayload: MeetingActa = { 
      id: newActaRef.id, 
      date: formData.date!, 
      subject: formData.subject.toUpperCase().trim(), 
      comunidad: selectedCommunity, 
      description: (formData.description || '').toUpperCase().trim(), 
      files: attachedFiles,
      timestamp: Date.now() 
    };
    setDocumentNonBlocking(newActaRef, actaPayload, { merge: true });
    setIsOpen(false); 
    setFormData(prev => ({ ...prev, subject: '', description: '' })); 
    setAttachedFiles([]);
    toast({ title: "Acta Guardada con Evidencias" });
  };

  const handleDelete = () => {
    if (!db || !deleteId) return;
    deleteDocumentNonBlocking(doc(db, deleteId.coll, deleteId.id));
    setDeleteId(null);
    toast({ title: "Documento Retirado del Archivo" });
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) return <ImageIcon className="w-8 h-8 text-emerald-600" />;
    if (type.startsWith('video/')) return <Video className="w-8 h-8 text-primary" />;
    if (type === 'application/pdf') return <FileText className="w-8 h-8 text-rose-600" />;
    if (type.includes('word') || type.includes('msword')) return <FileText className="w-8 h-8 text-blue-600" />;
    if (type.includes('excel') || type.includes('spreadsheet')) return <FileSpreadsheet className="w-8 h-8 text-emerald-700" />;
    if (type.includes('powerpoint') || type.includes('presentation')) return <Presentation className="w-8 h-8 text-orange-600" />;
    return <FileIcon className="w-8 h-8 text-muted-foreground" />;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dashboard"><Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10"><ArrowLeft className="w-6 h-6 text-primary" /></Button></Link>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><Archive className="w-8 h-8" /> Archivo de Documentos</h1>
            <p className="text-muted-foreground font-medium uppercase text-[10px] tracking-widest">Vigencia {currentYear} Automática • Acuerdo N°336 de 2014</p>
          </div>
        </div>
        {selectedCommunity && <Button onClick={() => setIsOpen(true)} className="gap-2 bg-primary text-white shadow-md font-bold h-11 px-6 rounded-xl"><Plus className="w-4 h-4" /> Nueva Acta Manual</Button>}
      </div>

      {!selectedCommunity ? (
        <Card className="border-none shadow-md overflow-hidden bg-white rounded-[40px]">
          <div className="p-8 bg-primary text-white flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <Building2 className="w-8 h-8 text-accent" />
              <div>
                <h2 className="text-2xl font-black uppercase">Archivo Territorial</h2>
                <p className="text-white/60 text-xs font-bold uppercase tracking-widest">Organización por Jurisdicción • Vigencia {currentYear}</p>
              </div>
            </div>
            <Input placeholder="Buscar comunidad o municipio..." className="bg-white/10 border-white/20 text-white w-80 h-12 rounded-xl" value={communitySearch} onChange={e => setCommunitySearch(e.target.value)} />
          </div>
          <CardContent className="p-8">
            <ScrollArea className="h-[600px] pr-4">
              <div className="space-y-10">
                {Object.entries(groupedCommunities).map(([dep, muns]) => (
                  <div key={dep} className="space-y-6">
                    <div className="flex items-center gap-4">
                      <h3 className="text-sm font-black text-primary uppercase tracking-[0.3em] bg-primary/5 px-6 py-2 rounded-full border border-primary/10">{dep}</h3>
                      <div className="h-px bg-primary/10 flex-1" />
                    </div>
                    
                    {Object.entries(muns).map(([mun, comms]) => (
                      <div key={mun} className="space-y-4 pl-6">
                        <h4 className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-2 tracking-widest">
                          <MapIcon className="w-4 h-4 text-accent" /> {mun}
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          {comms.map((comm) => (
                            <Button 
                              key={comm.id} 
                              variant="outline" 
                              className="h-16 justify-start gap-3 bg-white border-muted-foreground/10 hover:border-primary rounded-xl px-4 group transition-all" 
                              onClick={() => setSelectedCommunity(comm.community)}
                            >
                              <div className="p-2 bg-muted rounded-lg group-hover:bg-primary/5 transition-colors"><MapPin className="w-5 h-5 text-accent shrink-0" /></div>
                              <span className="font-bold text-primary text-xs uppercase truncate text-left">{comm.community}</span>
                            </Button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-primary p-4 rounded-xl text-white shadow-lg">
            <h2 className="text-xl font-bold uppercase">{selectedCommunity}</h2>
            <div className="flex items-center gap-4">
              <Input placeholder="Buscar..." className="bg-white/10 border-white/20 text-white w-64" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              {userRole === 'secretario' && <Button variant="outline" size="sm" className="bg-white/10 text-white border-white/20 h-9 text-[10px] uppercase font-black" onClick={() => setSelectedCommunity(null)}>Cambiar Territorio</Button>}
            </div>
          </div>
          <Card className="border-none shadow-sm overflow-hidden bg-white min-h-[400px] rounded-3xl">
            {loadingActas || loadingAttendance ? <div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-primary w-10 h-10" /></div> : (
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="font-bold uppercase text-[10px]">Tipo</TableHead>
                    <TableHead className="font-bold uppercase text-[10px]">Fecha</TableHead>
                    <TableHead className="font-bold uppercase text-[10px]">Asunto / Descripción</TableHead>
                    <TableHead className="font-bold uppercase text-[10px]">Acciones</TableHead>
                    <TableHead className="text-right font-bold uppercase text-[10px] pr-8">Mando</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {combinedDocuments.filter(d => (d.subject || "").toLowerCase().includes(searchTerm.toLowerCase())).map(docItem => (
                    <TableRow key={docItem.id} className="hover:bg-muted/5 h-20">
                      <TableCell>{docItem.type === 'acta' ? <ScrollText className="w-4 h-4 text-primary" /> : <ClipboardCheck className="w-4 h-4 text-emerald-600" />}</TableCell>
                      <TableCell className="text-xs font-bold">{docItem.date}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-black text-primary text-xs uppercase">{docItem.subject}</span>
                          {docItem.description && <span className="text-[9px] text-muted-foreground uppercase italic truncate max-w-xs">{docItem.description}</span>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          {(docItem.fileData || (docItem.files && docItem.files.length > 0)) && (
                            <Button variant="outline" size="sm" onClick={() => docItem.type === 'acta' ? setViewingActa(docItem) : null} className="h-8 text-[9px] uppercase">
                              <Eye className="w-3 h-3 mr-1" /> Ver Evidencias ({docItem.files?.length || 1})
                            </Button>
                          )}
                          {docItem.type === 'asistencia' && <Button variant="outline" size="sm" onClick={() => setViewingAttendance(docItem)} className="h-8 text-[9px] uppercase"><Eye className="w-3 h-3" /> Ver</Button>}
                        </div>
                      </TableCell>
                      <TableCell className="text-right pr-8"><Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteId({ id: docItem.id, coll: docItem.type === 'acta' ? 'meetings' : 'attendanceRecords' })}><Trash2 className="w-4 h-4" /></Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </div>
      )}

      {/* Dialogo Nueva Acta */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-4xl rounded-3xl border-none shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="bg-primary p-6 text-white">
            <DialogTitle className="text-2xl font-black uppercase flex items-center gap-3"><Plus className="w-6 h-6" /> Nueva Acta Territorial</DialogTitle>
            <DialogDescription className="text-white/70 font-bold uppercase text-[10px] mt-1">Acuerdo N°336 de 2014 • Evidencia Multimedial y Documental</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveActa} className="p-8 space-y-6 bg-white">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label className="font-bold text-[10px] uppercase text-primary/70">Fecha de la Asamblea</Label>
                <Input type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} required className="h-12 rounded-xl" />
              </div>
              <div className="space-y-2">
                <Label className="font-bold text-[10px] uppercase text-primary/70">Asunto / Título del Acta</Label>
                <Input placeholder="EJ: ELECCIÓN DE CABILDO" value={formData.subject} onChange={e => setFormData({ ...formData, subject: e.target.value })} required className="h-12 rounded-xl uppercase font-bold" />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="font-bold text-[10px] uppercase text-primary/70">Descripción de los Hechos</Label>
              <Textarea placeholder="DETALLE LAS DECISIONES TOMADAS..." value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} className="min-h-[120px] rounded-xl uppercase font-medium" />
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="font-bold text-[10px] uppercase text-primary/70">Anexos y Evidencias</Label>
                <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} className="gap-2 border-primary text-primary font-black rounded-xl h-10 px-4">
                  <UploadCloud className="w-4 h-4" /> Cargar Archivos
                </Button>
                <input 
                  ref={fileInputRef} 
                  type="file" 
                  multiple 
                  accept="image/*,video/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" 
                  className="hidden" 
                  onChange={handleFileChange} 
                />
              </div>

              {attachedFiles.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 p-4 bg-muted/20 rounded-2xl border-2 border-dashed border-muted">
                  {attachedFiles.map((file, idx) => (
                    <div key={idx} className="relative group aspect-square rounded-xl overflow-hidden bg-black/5 flex items-center justify-center border border-muted shadow-sm">
                      {file.type.startsWith('image/') ? (
                        <Image src={file.data} alt="Evidencia" fill className="object-cover" unoptimized />
                      ) : (
                        <div className="flex flex-col items-center gap-2 p-2">
                          {getFileIcon(file.type)}
                          <span className="text-[8px] font-black uppercase text-center break-all line-clamp-2">{file.name}</span>
                        </div>
                      )}
                      <button type="button" onClick={() => removeFile(idx)} className="absolute top-1 right-1 bg-destructive text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Button type="submit" className="w-full bg-primary font-black h-16 rounded-2xl shadow-xl uppercase tracking-widest text-sm mt-4">Guardar en Archivo Territorial</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Visor de Evidencias */}
      <Dialog open={!!viewingActa} onOpenChange={() => setViewingActa(null)}>
        <DialogContent className="max-w-5xl rounded-3xl border-none shadow-2xl p-0 overflow-hidden bg-white">
          <DialogHeader className="bg-primary p-6 text-white">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-xl font-black uppercase">{viewingActa?.subject}</DialogTitle>
                <DialogDescription className="text-white/70 font-bold text-[10px]">{viewingActa?.date} • {viewingActa?.comunidad}</DialogDescription>
              </div>
              <Badge className="bg-white/20 text-white border-none">{viewingActa?.files?.length || 1} Anexos</Badge>
            </div>
          </DialogHeader>
          <div className="p-8">
            <ScrollArea className="h-[60vh]">
              <div className="space-y-8">
                {viewingActa?.description && (
                  <div className="bg-muted/30 p-6 rounded-2xl italic text-sm font-medium border-l-4 border-l-primary">
                    {viewingActa.description}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {viewingActa?.files ? viewingActa.files.map((file, idx) => (
                    <Card key={idx} className="overflow-hidden border-none shadow-md bg-muted/10 rounded-2xl">
                      <div className="relative aspect-video w-full flex items-center justify-center bg-black/5">
                        {file.type.startsWith('image/') ? (
                          <Image src={file.data} alt={file.name} fill className="object-contain" unoptimized />
                        ) : file.type.startsWith('video/') ? (
                          <video src={file.data} controls className="w-full h-full object-contain bg-black" />
                        ) : (
                          <div className="flex flex-col items-center gap-4">
                            {getFileIcon(file.type)}
                            <Badge variant="outline" className="font-bold uppercase text-[9px]">{file.type.split('/')[1]}</Badge>
                          </div>
                        )}
                      </div>
                      <div className="p-4 flex items-center justify-between bg-white border-t">
                        <span className="text-[10px] font-bold uppercase truncate">{file.name}</span>
                        <Button variant="ghost" size="sm" onClick={() => { const l = document.createElement('a'); l.href = file.data; l.download = file.name; l.click(); }} className="h-8 w-8 p-0 rounded-full"><Download className="w-4 h-4" /></Button>
                      </div>
                    </Card>
                  )) : null}
                </div>
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className="rounded-3xl border-none shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-black text-primary uppercase">¿Retirar del Archivo?</AlertDialogTitle>
            <AlertDialogDescription className="text-sm font-bold opacity-70">Esta acción eliminará el documento del mando central.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl font-bold">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-white rounded-xl font-bold">Confirmar Eliminación</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
