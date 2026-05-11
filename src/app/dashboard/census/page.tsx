
"use client";

import { useState, useEffect, Suspense, useMemo, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { toast } from '@/hooks/use-toast';
import { 
  Save, 
  ArrowLeft, 
  Loader2, 
  UserPlus, 
  RefreshCw,
  LayoutList,
  ShieldCheck,
  Droplets,
  Home as HomeIcon,
  Zap,
  Flame,
  Upload,
  Download,
  DatabaseZap
} from 'lucide-react';
import Link from 'next/link';
import { useFirestore, useDoc, useMemoFirebase, useCollection } from '@/firebase';
import { collection, doc, setDoc, getDocs, query, where } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { 
  calculateAge, 
  calculateVigencia,
  getIdentificationType, 
  DEFAULT_FIELDS,
  PARENTESCO_OPTIONS,
  SEXO_OPTIONS,
  ESTADO_CIVIL_OPTIONS,
  ESCOLARIDAD_OPTIONS,
  EPS_OPTIONS,
  RIESGO_OPTIONS,
  VICTIMA_OPTIONS,
  AGUA_OPTIONS,
  EXCRETAS_OPTIONS,
  BASURAS_OPTIONS,
  TIPO_VIVIENDA_OPTIONS,
  MATERIAL_PAREDES_OPTIONS,
  MATERIAL_PISO_OPTIONS,
  MATERIAL_TECHO_OPTIONS,
  ENERGIA_ELECTRICA_OPTIONS,
  COMBUSTIBLE_COCINA_OPTIONS
} from '@/lib/census-store';
import { cn } from '@/lib/utils';
import { Progress } from "@/components/ui/progress";

/**
 * @fileOverview Gestión de Comuneros con Cargue Masivo e INTELIGENCIA DE UNIFICACIÓN.
 * Implementa 21 columnas oficiales con depuración automática de duplicados.
 * Blindaje: Vigencia Automática según año en curso.
 */

const TEMPLATE_HEADERS = [
  "VIGENCIA", 
  "RESGUARDO INDIGENA", 
  "COMUNIDAD INDIGENA", 
  "FAMILIA", 
  "TIPO IDENTIFICACION", 
  "NUMERO DOCUMENTO", 
  "NOMBRES", 
  "APELLIDOS", 
  "FECHA NACIMIENTO", 
  "PARENTESCO", 
  "SEXO", 
  "ESTADO CIVIL", 
  "PROFESION", 
  "ESCOLARIDAD", 
  "INTEGRANTES", 
  "EPS", 
  "VICTIMA DEL CONFLICTO", 
  "ZONA DE RIESGO", 
  "DIRECCION", 
  "TELEFONO", 
  "USUARIO"
];

function CensusFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('id');
  const db = useFirestore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [isReady, setIsReady] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userCommunity, setUserCommunity] = useState<string | null>(null);
  const [currentUserName, setCurrentUserName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [currentMemberIndex, setCurrentMemberIndex] = useState(1);
  const [totalMembersToRegister, setTotalMembersToRegister] = useState(1);

  const configRef = useMemoFirebase(() => db ? doc(db, 'settings', 'global_config') : null, [db]);
  const { data: config, isLoading: isConfigLoading } = useDoc(configRef);
  
  const editDocRef = useMemoFirebase(() => (db && editId) ? doc(db, 'censusRecords', editId) : null, [db, editId]);
  const { data: editData, isLoading: isEditLoading } = useDoc(editDocRef);

  const formFields = useMemo(() => config?.formFields || DEFAULT_FIELDS, [config]);

  const accessQ = useMemoFirebase(() => db ? collection(db, 'communityAccess') : null, [db]);
  const { data: accessData } = useCollection(accessQ);

  const communitiesList = useMemo(() => {
    if (!accessData) return [];
    return accessData.map(a => a.community).sort((a, b) => a.localeCompare(b));
  }, [accessData]);

  useEffect(() => {
    const userDataStr = typeof window !== 'undefined' ? localStorage.getItem('zenu_user') : null;
    if (userDataStr) {
      try {
        const userData = JSON.parse(userDataStr);
        setUserRole(userData.role);
        setUserCommunity(userData.community);
        setCurrentUserName(userData.name);
      } catch (e) { console.error("Error sesión"); }
    }
  }, []);

  useEffect(() => {
    if (isConfigLoading) return;
    if (editId && (isEditLoading || !editData)) return;

    const initial: Record<string, string> = {};
    formFields.forEach(f => initial[f.toUpperCase()] = "");
    
    const currentVigencia = calculateVigencia();
    initial["VIGENCIA"] = currentVigencia;
    initial["RESGUARDO INDIGENA"] = "RESGUARDO INDÍGENA ZENÚ ALTO SAN JORGE";

    if (editId && editData) {
      formFields.forEach(field => {
        const fu = field.toUpperCase();
        initial[fu] = (editData[fu] || "").toString().trim().toUpperCase();
      });
      initial["VIGENCIA"] = currentVigencia;
    } else {
      initial["PARENTESCO"] = 'JEFE DE FAMILIA';
      initial["INTEGRANTES"] = "1";
      initial["ZONA DE RIESGO"] = "NO";
      initial["VICTIMA CONFLICTO"] = "NO";
      if (userRole === 'gobernador' && userCommunity) {
        initial["COMUNIDAD INDIGENA"] = userCommunity.toUpperCase();
        if (currentUserName) initial["USUARIO"] = currentUserName.toUpperCase();
      }
    }
    setFormData(initial);
    setIsReady(true);
  }, [editId, editData, isEditLoading, isConfigLoading, formFields, userCommunity, userRole, currentUserName]);

  const handleChange = (field: string, value: string) => {
    const upperField = field.toUpperCase();
    if (upperField === 'VIGENCIA') return; // Bloqueado, siempre automático

    const upperValue = value.toUpperCase();
    setFormData(prev => {
      let updated = { ...prev, [upperField]: upperValue };
      if (upperField === 'FECHA NACIMIENTO') {
        const age = calculateAge(value);
        updated["EDAD"] = age.toString();
        updated["TIPO IDENTIFICACION"] = getIdentificationType(age);
      }
      if (upperField === 'INTEGRANTES' && !editId) {
        const num = parseInt(value) || 1;
        setTotalMembersToRegister(num);
      }
      return updated;
    });
  };

  const handleDownloadTemplate = async () => {
    try {
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Plantilla Cargue Zenú');

      const headerRow = worksheet.addRow(TEMPLATE_HEADERS);
      headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '228B22' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      });

      worksheet.addRow([
        calculateVigencia(),
        "RESGUARDO INDÍGENA ZENÚ ALTO SAN JORGE",
        userCommunity || "NOMBRE DE LA COMUNIDAD",
        "1",
        "CC",
        "123456789",
        "JUAN PEDRO",
        "ZENU SUAREZ",
        "1990-05-15",
        "JEFE DE FAMILIA",
        "MASCULINO",
        "CASADO/A",
        "AGRICULTOR",
        "BACHILLER",
        "4",
        "MUTUAL SER",
        "NO",
        "NO",
        "VEREDA EL CORAZON",
        "3001234567",
        currentUserName || "REGISTRADOR"
      ]);

      worksheet.columns.forEach(column => { column.width = 25; });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Plantilla_Cargue_Masivo_Zenu_ASJ.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
      toast({ title: "Plantilla Descargada" });
    } catch (error) {
      toast({ variant: "destructive", title: "Error al generar plantilla" });
    }
  };

  const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !db) return;
    setIsUploading(true);
    setUploadProgress(0);

    try {
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const arrayBuffer = await file.arrayBuffer();
      await workbook.xlsx.load(arrayBuffer);
      const worksheet = workbook.getWorksheet(1);
      
      if (!worksheet) throw new Error("Archivo no legible");

      const uniqueRecordsInFile = new Map<string, any>();
      const currentYear = calculateVigencia();

      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber > 1) {
          const getValue = (col: number) => {
            const val = row.getCell(col).value;
            if (val === null || val === undefined) return "";
            if (val instanceof Date) return val.toISOString().split('T')[0];
            return val.toString().trim().toUpperCase();
          };

          const docNum = getValue(6);
          const names = `${getValue(7)} ${getValue(8)}`.trim();
          const birth = getValue(9);
          
          const personKey = docNum ? `DOC_${docNum}` : `NOM_${names}_${birth}`;
          
          if (docNum || names) {
            const record = {
              rowNumber,
              personKey,
              "VIGENCIA": currentYear, // FORZADO AUTOMÁTICO
              "RESGUARDO INDIGENA": "RESGUARDO INDÍGENA ZENÚ ALTO SAN JORGE",
              "COMUNIDAD INDIGENA": (userRole === 'gobernador' && userCommunity) ? userCommunity.toUpperCase().trim() : getValue(3),
              "FAMILIA": getValue(4),
              "TIPO IDENTIFICACION": getValue(5),
              "NUMERO DOCUMENTO": docNum,
              "NOMBRES": getValue(7),
              "APELLIDOS": getValue(8),
              "FECHA NACIMIENTO": birth,
              "PARENTESCO": getValue(10) || 'OTRO',
              "SEXO": getValue(11) || 'OTRO',
              "ESTADO CIVIL": getValue(12) || 'SOLTERO/A',
              "PROFESION": getValue(13),
              "ESCOLARIDAD": getValue(14) || 'NINGUNA',
              "INTEGRANTES": getValue(15) || "1",
              "EPS": getValue(16),
              "VICTIMA CONFLICTO": getValue(17) || "NO",
              "ZONA DE RIESGO": getValue(18) || "NO",
              "DIRECCION": getValue(19),
              "TELEFONO": getValue(20),
              "USUARIO": getValue(21) || currentUserName || "SISTEMA"
            };
            uniqueRecordsInFile.set(personKey, record);
          }
        }
      });

      const recordsToProcess = Array.from(uniqueRecordsInFile.values());
      if (recordsToProcess.length === 0) {
        toast({ variant: "destructive", title: "Archivo Vacío", description: "No se detectaron registros válidos." });
        setIsUploading(false);
        return;
      }

      const existingRecordsMap = new Map<string, string>();
      const targetComm = (userRole === 'gobernador' && userCommunity) ? userCommunity.toUpperCase().trim() : null;
      let existingQuery = query(collection(db, 'censusRecords'));
      if (targetComm) {
        existingQuery = query(collection(db, 'censusRecords'), where('COMUNIDAD INDIGENA', '==', targetComm));
      }
      
      const existingSnap = await getDocs(existingQuery);
      existingSnap.forEach(docSnap => {
        const d = docSnap.data();
        const docNum = (d["NUMERO DOCUMENTO"] || "").toString().trim().toUpperCase();
        const names = `${(d["NOMBRES"] || "").toString().trim()} ${(d["APELLIDOS"] || "").toString().trim()}`.toUpperCase();
        const birth = (d["FECHA NACIMIENTO"] || "").toString().trim();
        if (docNum) existingRecordsMap.set(`DOC_${docNum}`, docSnap.id);
        else if (names) existingRecordsMap.set(`NOM_${names}_${birth}`, docSnap.id);
      });

      let processedCount = 0;
      const familyCounters: Record<string, number> = {};
      const writePromises: Promise<void>[] = [];

      for (const rawRecord of recordsToProcess) {
        const familyKey = `${rawRecord["COMUNIDAD INDIGENA"]}|${rawRecord["FAMILIA"]}`;
        familyCounters[familyKey] = (familyCounters[familyKey] || 0) + 1;
        
        const age = calculateAge(rawRecord["FECHA NACIMIENTO"]);
        const idType = rawRecord["TIPO IDENTIFICACION"] || getIdentificationType(age);
        const existingId = existingRecordsMap.get(rawRecord.personKey);
        const recordId = existingId || doc(collection(db, 'censusRecords')).id;

        const finalRecord = {
          ...rawRecord,
          id: recordId,
          "TIPO IDENTIFICACION": idType.toUpperCase(),
          "EDAD": age.toString(),
          "ORDEN EN FAMILIA": familyCounters[familyKey],
          updatedAt: Date.now()
        };

        delete (finalRecord as any).rowNumber;
        delete (finalRecord as any).personKey;

        writePromises.push(setDoc(doc(db, 'censusRecords', recordId), finalRecord, { merge: true }));
        processedCount++;
        setUploadProgress(Math.round((processedCount / recordsToProcess.length) * 100));
      }

      await Promise.all(writePromises);
      toast({ title: "Unificación Nacional Completada", description: `Se han integrado ${processedCount} registros exitosamente.` });
      setTimeout(() => {
        const targetView = userRole === 'secretario' ? '/dashboard/list?view=all' : '/dashboard/list';
        router.push(targetView);
      }, 1500);

    } catch (e) {
      toast({ variant: "destructive", title: "Fallo en el Cargue" });
    } finally {
      setIsUploading(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleSubmitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || !isReady) return;
    
    const finalId = editId || doc(collection(db, 'censusRecords')).id;
    const currentVigencia = calculateVigencia();
    const normalizedData: any = { 
      id: finalId, 
      updatedAt: Date.now(),
      "ORDEN EN FAMILIA": editId ? (editData?.["ORDEN EN FAMILIA"] || 1) : currentMemberIndex,
      "VIGENCIA": currentVigencia // FORZADO AUTOMÁTICO
    };

    Object.entries(formData).forEach(([k, v]) => {
      if (k.toUpperCase() !== 'VIGENCIA') {
        normalizedData[k.toUpperCase()] = v.toString().trim().toUpperCase();
      }
    });
    
    setDocumentNonBlocking(doc(db, 'censusRecords', finalId), normalizedData, { merge: true });
    
    if (editId) {
      toast({ title: "Ficha Actualizada" });
      router.push('/dashboard/list');
    } else {
      toast({ title: `Integrante ${currentMemberIndex} Guardado` });
      if (currentMemberIndex < totalMembersToRegister) {
        setCurrentMemberIndex(prev => prev + 1);
        setFormData(prev => {
          const res: any = { ...prev };
          const clear = ['TIPO IDENTIFICACION', 'NUMERO DOCUMENTO', 'NOMBRES', 'APELLIDOS', 'FECHA NACIMIENTO', 'EDAD', 'PARENTESCO', 'SEXO', 'ESTADO CIVIL', 'PROFESION', 'ESCOLARIDAD', 'EPS'];
          clear.forEach(f => res[f] = "");
          res["VIGENCIA"] = currentVigencia;
          return res;
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setCurrentMemberIndex(1);
        setTotalMembersToRegister(1);
        setFormData(prev => {
          const res: any = { ...prev };
          formFields.forEach(f => { 
            const fu = f.toUpperCase();
            if (!["VIGENCIA", "RESGUARDO INDIGENA", "COMUNIDAD INDIGENA", "USUARIO", "DIRECCION", "TELEFONO", "ZONA DE RIESGO", "VICTIMA CONFLICTO", "FUENTE ABASTECIMIENTO AGUA", "SISTEMA DISPOSICION EXCRETAS", "DISPOSICION RESIDUOS SOLIDOS", "TIPO VIVIENDA", "MATERIAL PAREDES", "MATERIAL PISO", "MATERIAL TECHO", "ENERGIA ELECTRICA", "COMBUSTIBLE COCINA"].includes(fu)) {
              res[fu] = ""; 
            }
          });
          const currentFam = parseInt(prev["FAMILIA"]) || 0;
          if (currentFam > 0) res["FAMILIA"] = (currentFam + 1).toString();
          res["PARENTESCO"] = "JEFE DE FAMILIA";
          res["VIGENCIA"] = currentVigencia;
          return res;
        });
      }
    }
  };

  if (isConfigLoading || !isReady) return <div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      {isUploading && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <Card className="w-full max-w-md bg-white rounded-[40px] shadow-2xl overflow-hidden border-none animate-in zoom-in duration-300">
            <CardHeader className="bg-primary text-white text-center pb-8 pt-10">
              <div className="mx-auto bg-white/20 w-20 h-20 rounded-3xl flex items-center justify-center mb-4 border-2 border-white/30 animate-pulse">
                <DatabaseZap className="w-10 h-10 animate-bounce" />
              </div>
              <CardTitle className="text-2xl font-black uppercase">Sincronizando Nación</CardTitle>
              <CardDescription className="text-white/70 font-bold uppercase text-[10px] mt-2">Unificando Familias e Integrando Comuneros...</CardDescription>
            </CardHeader>
            <CardContent className="p-10 space-y-6">
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-black uppercase text-primary tracking-widest">
                  <span>Progreso de Unificación</span>
                  <span>{uploadProgress}%</span>
                </div>
                <Progress value={uploadProgress} className="h-4 bg-muted rounded-full" />
              </div>
              <p className="text-center text-[10px] font-bold text-muted-foreground uppercase leading-relaxed">
                Vigencia {calculateVigencia()} Automática • Acuerdo N°336 de 2014
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" className="rounded-full h-11 w-11 p-0 hover:bg-primary/10" onClick={() => router.back()}><ArrowLeft className="w-6 h-6 text-primary" /></Button>
          <div>
            <h1 className="text-3xl font-bold font-headline text-primary flex items-center gap-3"><UserPlus className="w-8 h-8" /> Gestión de Comuneros</h1>
            <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-1">Vigencia {calculateVigencia()} Automática • Unificación Activa</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!editId && (
            <>
              <Button onClick={handleDownloadTemplate} variant="outline" className="gap-2 border-emerald-600 text-emerald-700 font-black rounded-xl h-11 px-6 shadow-sm"><Download className="w-4 h-4" /> Descargar Plantilla</Button>
              <input ref={fileInputRef} type="file" accept=".xlsx" className="hidden" onChange={handleBulkUpload} />
              <Button onClick={() => fileInputRef.current?.click()} disabled={isUploading} variant="secondary" className="gap-2 text-primary font-black rounded-xl h-11 px-6 shadow-sm border border-primary/20"><Upload className="w-4 h-4" /> Cargue Masivo (Unificado)</Button>
            </>
          )}
          <Link href="/dashboard/list"><Button variant="outline" className="gap-2 border-primary text-primary font-black rounded-xl h-11 px-6 shadow-sm"><LayoutList className="w-4 h-4" /> Ver Base de Datos</Button></Link>
        </div>
      </div>

      <Card className="border-none shadow-2xl rounded-[40px] overflow-hidden bg-white">
        <CardHeader className="bg-primary text-white p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl font-black uppercase flex items-center gap-3">{editId ? 'Corrigiendo Ficha' : 'Ficha Oficial del Comunero'} <ShieldCheck className="w-6 h-6 text-accent" /></CardTitle>
              <CardDescription className="text-white/70 font-bold uppercase text-[10px] mt-1">Vigencia {calculateVigencia()} • Registro Territorial Automático</CardDescription>
            </div>
            {!editId && totalMembersToRegister > 1 && (
              <div className="bg-white/10 p-4 rounded-2xl border border-white/20 flex flex-col items-center min-w-[1800px]">
                <div className="flex items-center gap-3">
                  <span className="text-2xl font-black">{currentMemberIndex} <span className="text-white/40 text-sm">de</span> {totalMembersToRegister}</span>
                  <Progress value={(currentMemberIndex / totalMembersToRegister) * 100} className="w-24 h-2 bg-white/20" />
                </div>
                <span className="text-[9px] font-black uppercase mt-2 opacity-60">Orden de Registro Preservado</span>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-10 px-8 pb-12">
          <form onSubmit={handleSubmitManual} className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {formFields.map(field => {
                const fu = field.toUpperCase();
                const isJefe = formData["PARENTESCO"] === 'JEFE DE FAMILIA';
                const isSanitationField = ["FUENTE ABASTECIMIENTO AGUA", "SISTEMA DISPOSICION EXCRETAS", "DISPOSICION RESIDUOS SOLIDOS"].includes(fu);
                const isHousingField = ["TIPO VIVIENDA", "MATERIAL PAREDES", "MATERIAL PISO", "MATERIAL TECHO", "ENERGIA ELECTRICA", "COMBUSTIBLE COCINA"].includes(fu);
                
                if ((isSanitationField || isHousingField) && !isJefe) return null;

                const isReadOnly = ["VIGENCIA", "RESGUARDO INDIGENA", "EDAD", "TIPO IDENTIFICACION", "USUARIO"].includes(fu) || (fu === "COMUNIDAD INDIGENA" && userRole === 'gobernador');
                const isLockedByFlow = !editId && currentMemberIndex > 1 && (fu === 'INTEGRANTES' || fu === 'FAMILIA' || fu === 'DIRECCION' || fu === 'TELEFONO' || fu === 'ZONA DE RIESGO' || fu === 'VICTIMA CONFLICTO' || isSanitationField || isHousingField);
                
                const selectOptions: Record<string, string[]> = {
                  'PARENTESCO': PARENTESCO_OPTIONS, 'SEXO': SEXO_OPTIONS, 'ESTADO CIVIL': ESTADO_CIVIL_OPTIONS, 'ESCOLARIDAD': ESCOLARIDAD_OPTIONS, 'EPS': EPS_OPTIONS, 'ZONA DE RIESGO': RIESGO_OPTIONS, 'VICTIMA CONFLICTO': VICTIMA_OPTIONS,
                  'FUENTE ABASTECIMIENTO AGUA': AGUA_OPTIONS, 'SISTEMA DISPOSICION EXCRETAS': EXCRETAS_OPTIONS, 'DISPOSICION RESIDUOS SOLIDOS': BASURAS_OPTIONS,
                  'TIPO VIVIENDA': TIPO_VIVIENDA_OPTIONS, 'MATERIAL PAREDES': MATERIAL_PAREDES_OPTIONS, 'MATERIAL PISO': MATERIAL_PISO_OPTIONS, 'MATERIAL TECHO': MATERIAL_TECHO_OPTIONS, 'ENERGIA ELECTRICA': ENERGIA_ELECTRICA_OPTIONS, 'COMBUSTIBLE COCINA': COMBUSTIBLE_COCINA_OPTIONS
                };

                const isSelect = selectOptions[fu] || (fu === 'COMUNIDAD INDIGENA' && userRole === 'secretario');

                return (
                  <div key={fu} className={cn("space-y-2", isSanitationField && "bg-emerald-50/30 p-3 rounded-2xl border border-emerald-100/50", isHousingField && "bg-amber-50/30 p-3 rounded-2xl border border-amber-100/50")}>
                    <Label className={cn("text-[10px] font-black uppercase opacity-70 tracking-tighter flex items-center gap-1", isSanitationField && "text-emerald-700", isHousingField && "text-amber-700")}>
                      {isSanitationField && <Droplets className="w-3 h-3" />} 
                      {isHousingField && (fu === 'ENERGIA ELECTRICA' ? <Zap className="w-3 h-3" /> : fu === 'COMBUSTIBLE COCINA' ? <Flame className="w-3 h-3" /> : <HomeIcon className="w-3 h-3" />)}
                      {fu}
                    </Label>
                    {isSelect ? (
                      <Select value={formData[fu] || ''} onValueChange={v => handleChange(fu, v)} disabled={isLockedByFlow}>
                        <SelectTrigger className={cn("h-12 rounded-xl bg-white border-muted font-bold text-sm uppercase", isLockedByFlow && "bg-muted/20")}>
                          <SelectValue placeholder="..." />
                        </SelectTrigger>
                        <SelectContent className="bg-white">
                          {fu === 'COMUNIDAD INDIGENA' ? communitiesList.map(c => <SelectItem key={c} value={c.toUpperCase()}>{c.toUpperCase()}</SelectItem>) : selectOptions[fu]?.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input type={fu === 'FECHA NACIMIENTO' ? 'date' : fu === 'INTEGRANTES' ? 'number' : 'text'} value={formData[fu] || ''} onChange={e => handleChange(fu, e.target.value)} readOnly={isReadOnly || isLockedByFlow} className={cn("h-12 rounded-xl uppercase border-muted font-bold text-sm", (isReadOnly || isLockedByFlow) && "bg-muted/20")} />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="pt-8 border-t flex flex-col md:flex-row items-center justify-between gap-6">
              <p className="text-muted-foreground italic text-xs font-medium">* La Vigencia se ajusta automáticamente al año {calculateVigencia()} para garantizar la soberanía temporal.</p>
              <div className="flex gap-4 w-full md:w-auto">
                <Button type="submit" className="w-full md:w-80 bg-primary h-16 text-lg font-black rounded-2xl shadow-xl uppercase tracking-widest">
                  {editId ? <RefreshCw className="mr-3 w-6 h-6" /> : <Save className="mr-3 w-6 h-6" />}
                  {editId ? 'Actualizar Ficha' : currentMemberIndex < totalMembersToRegister ? 'Siguiente Integrante' : 'Guardar y Finalizar'}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function CensusPage() {
  return (<Suspense fallback={<div className="h-screen flex items-center justify-center bg-[#F5F5DC]"><Loader2 className="animate-spin text-primary w-12 h-12" /></div>}><CensusFormContent /></Suspense>);
}
